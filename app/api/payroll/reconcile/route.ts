import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { supabase } from "@/lib/supabase";
import { writeAuditLog } from "@/lib/audit";

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

export async function POST(req: NextRequest) {
  try {
    const { runId } = await req.json();
    if (!runId) return NextResponse.json({ success: false, error: "runId required" }, { status: 400 });

    const [{ data: run }, { data: records }, { data: plan }, { data: participants }] = await Promise.all([
      supabase.from("payroll_runs").select("*").eq("id", runId).single(),
      supabase.from("payroll_records").select("*").eq("payroll_run_id", runId),
      supabase.from("plans").select("employer_match, max_match_pct, pay_frequency").order("created_at", { ascending: false }).limit(1).maybeSingle(),
      supabase.from("participants").select("employee_id, deferral_pct, employment_status, eligible"),
    ]);

    if (!run || !records) return NextResponse.json({ success: false, error: "Run not found" }, { status: 404 });

    await writeAuditLog({
      actor_type: "agent",
      actor_name: "PayrollReconciliationAgent",
      action: "PAYROLL_VALIDATED",
      entity_type: "payroll_run",
      entity_id: runId,
      payroll_run_id: runId,
      reason: `Starting reconciliation of run ${run.run_number}`,
      status: "processing",
    });

    const participantMap = Object.fromEntries((participants ?? []).map((p) => [p.employee_id, p]));
    const sampleRecords = records.slice(0, 30);

    const message = await anthropic.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 4096,
      messages: [
        {
          role: "user",
          content: `You are a 401(k) payroll reconciliation agent. Analyze these payroll records and detect issues.

Plan config: ${JSON.stringify(plan)}
Participant deferral rates: ${JSON.stringify(participantMap)}
Payroll records (sample): ${JSON.stringify(sampleRecords, null, 2)}

Detect issues such as:
- Employee contribution doesn't match their elected deferral %
- Employer match doesn't match the plan formula
- Missing contributions for eligible employees
- Zero gross compensation with contributions
- Terminated employees receiving contributions
- Suspicious values (negative, extremely high)

Return ONLY a JSON array of issues. Empty array if none. No markdown.
[
  {
    "employee_id": "...",
    "issue_type": "contribution_mismatch|match_error|missing_contribution|ineligible_contribution|data_error",
    "severity": "error|warning",
    "field_name": "...",
    "detected_value": "...",
    "expected_value": "...",
    "explanation": "...",
    "fix_description": "...",
    "proposed_value": "..."
  }
]`,
        },
      ],
    });

    const raw = message.content[0].type === "text" ? message.content[0].text.trim() : "[]";
    const issues = JSON.parse(raw);

    let issueCount = 0;
    for (const issue of issues) {
      const { data: issueRow, error: issueErr } = await supabase
        .from("reconciliation_issues")
        .insert({
          payroll_run_id: runId,
          employee_id: issue.employee_id,
          issue_type: issue.issue_type,
          severity: issue.severity,
          field_name: issue.field_name,
          detected_value: String(issue.detected_value),
          expected_value: String(issue.expected_value),
          explanation: issue.explanation,
          status: "open",
        })
        .select()
        .single();

      if (issueErr || !issueRow) continue;
      issueCount++;

      await supabase.from("suggested_fixes").insert({
        issue_id: issueRow.id,
        fix_description: issue.fix_description,
        field_name: issue.field_name,
        current_value: String(issue.detected_value),
        proposed_value: String(issue.proposed_value),
        requires_approval: true,
      });

      await writeAuditLog({
        actor_type: "agent",
        actor_name: "PayrollReconciliationAgent",
        action: "ISSUE_CREATED",
        entity_type: "reconciliation_issue",
        entity_id: issueRow.id,
        payroll_run_id: runId,
        employee_id: issue.employee_id,
        field_name: issue.field_name,
        before_value: String(issue.detected_value),
        after_value: String(issue.expected_value),
        reason: issue.explanation,
        status: "open",
      });
    }

    await supabase.from("payroll_runs").update({ status: "reconciled", error_count: issueCount }).eq("id", runId);

    return NextResponse.json({ success: true, issueCount });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : "Reconciliation failed" },
      { status: 500 }
    );
  }
}
