import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { supabase } from "@/lib/supabase";
import { writeAuditLog } from "@/lib/audit";

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

export async function POST(req: NextRequest) {
  try {
    const { runId } = await req.json();
    if (!runId) return NextResponse.json({ success: false, error: "runId required" }, { status: 400 });

    const [{ data: run }, { data: records }, { data: plan }, { data: participants }, { data: priorRuns }] =
      await Promise.all([
        supabase.from("payroll_runs").select("*").eq("id", runId).single(),
        supabase.from("payroll_records").select("*").eq("payroll_run_id", runId),
        supabase.from("plans").select("employer_match, max_match_pct, pay_frequency, eligibility_service").order("created_at", { ascending: false }).limit(1).maybeSingle(),
        supabase.from("participants").select("employee_id, first_name, last_name, email, deferral_pct, employment_status, eligible, hire_date"),
        supabase.from("payroll_runs").select("id, run_number, pay_date: created_at").neq("id", runId).order("run_number"),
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
    const censusIds = new Set((participants ?? []).map((p) => p.employee_id));
    const payrollIds = records.map((r) => r.employee_id).filter(Boolean);
    const duplicateIds = payrollIds.filter((id, i) => payrollIds.indexOf(id) !== i);

    const message = await anthropic.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 8192,
      system: "You are a 401(k) payroll reconciliation engine. Output ONLY a raw JSON array. No markdown, no explanation. Every character of your response must be part of valid JSON.",
      messages: [
        {
          role: "user",
          content: `Reconcile this payroll run. Output a JSON array of issues ([] if none). Be concise — max 2 sentences per explanation.

PLAN: ${JSON.stringify(plan)}
CENSUS: ${JSON.stringify(participants)}
PRIOR RUNS: ${JSON.stringify(priorRuns)}
THIS RUN (Run ${run.run_number}): ${JSON.stringify(records)}
Duplicates: ${JSON.stringify(duplicateIds)}
Active census missing from run: ${JSON.stringify([...censusIds].filter(id => !payrollIds.includes(id) && participantMap[id]?.employment_status?.toLowerCase() === "active"))}
In run NOT in census: ${JSON.stringify([...new Set(payrollIds)].filter(id => !censusIds.has(id)))}

CHECK: blank employee_id, duplicates, missing gross_compensation, blank employment_status, contribution % vs deferral_pct (±0.5%), contribution > gross, negative amounts, employer match formula errors, terminated employee contributing, employee not in census, duplicate pay period vs prior runs.

Schema per issue: {"employee_id":"","issue_type":"data_quality|contribution_mismatch|match_error|missing_contribution|ineligible_contribution|unknown_employee","severity":"error|warning","field_name":"","detected_value":"","expected_value":"","explanation":"","fix_description":"","proposed_value":""}`,
        },
      ],
    });

    const raw = message.content[0].type === "text" ? message.content[0].text.trim() : "[]";
    const jsonMatch = raw.match(/\[[\s\S]*\]/);
    const issues: Record<string, unknown>[] = JSON.parse(jsonMatch ? jsonMatch[0] : "[]");

    // Normalize Claude's response to DB field names (Claude may use different keys)
    function norm(issue: Record<string, unknown>) {
      return {
        employee_id: String(issue.employee_id ?? issue.emp_id ?? ""),
        issue_type: String(issue.issue_type ?? issue.check ?? issue.type ?? "data_error").toLowerCase().replace(/[^a-z_]/g, "_"),
        severity: String(issue.severity ?? "error").toLowerCase() === "critical" ? "error" : String(issue.severity ?? "error").toLowerCase(),
        field_name: String(issue.field_name ?? issue.field ?? ""),
        detected_value: String(issue.detected_value ?? issue.actual ?? ""),
        expected_value: String(issue.expected_value ?? issue.expected ?? ""),
        explanation: String(issue.explanation ?? issue.description ?? ""),
        fix_description: String(issue.fix_description ?? issue.recommendation ?? ""),
        proposed_value: String(issue.proposed_value ?? issue.expected ?? ""),
      };
    }

    // Skip "no error" entries Claude may include for audit trail notes
    const realIssues = issues.filter(i => {
      const exp = String(i.expected ?? i.expected_value ?? "");
      const act = String(i.actual ?? i.detected_value ?? "");
      const note = String(i.note ?? "").toLowerCase();
      return !(note.includes("no error") || (exp === act && !String(i.explanation ?? i.description ?? "").toLowerCase().includes("issue")));
    });

    let issueCount = 0;
    for (const rawIssue of realIssues) {
      const issue = norm(rawIssue);
      const { data: issueRow, error: issueErr } = await supabase
        .from("reconciliation_issues")
        .insert({
          payroll_run_id: runId,
          employee_id: issue.employee_id || null,
          issue_type: issue.issue_type.slice(0, 64),
          severity: issue.severity.includes("error") || issue.severity === "critical" ? "error" : "warning",
          field_name: issue.field_name,
          detected_value: issue.detected_value.slice(0, 500),
          expected_value: issue.expected_value.slice(0, 500),
          explanation: issue.explanation.slice(0, 1000),
          status: "open",
        })
        .select()
        .single();

      if (issueErr || !issueRow) continue;
      issueCount++;

      await supabase.from("suggested_fixes").insert({
        issue_id: issueRow.id,
        fix_description: issue.fix_description.slice(0, 1000),
        field_name: issue.field_name,
        current_value: issue.detected_value.slice(0, 500),
        proposed_value: issue.proposed_value.slice(0, 500),
        requires_approval: true,
      });

      await writeAuditLog({
        actor_type: "agent",
        actor_name: "PayrollReconciliationAgent",
        action: "ISSUE_CREATED",
        entity_type: "reconciliation_issue",
        entity_id: issueRow.id,
        payroll_run_id: runId,
        employee_id: issue.employee_id || undefined,
        field_name: issue.field_name,
        before_value: issue.detected_value.slice(0, 500),
        after_value: issue.expected_value.slice(0, 500),
        reason: issue.explanation.slice(0, 1000),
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
