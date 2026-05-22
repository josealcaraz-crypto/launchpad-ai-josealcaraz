import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { writeAuditLog } from "@/lib/audit";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { fields, fileName, rawExtracted } = body;

    const { data, error } = await supabase
      .from("plans")
      .insert({
        company_name: fields.company_name || null,
        ein: fields.ein || null,
        plan_name: fields.plan_name || null,
        plan_effective_date: fields.plan_effective_date || null,
        eligibility_age: fields.eligibility_age ? Number(fields.eligibility_age) : null,
        eligibility_service: fields.eligibility_service || null,
        entry_dates: fields.entry_dates || null,
        auto_enrollment: fields.auto_enrollment === "true" || fields.auto_enrollment === true,
        auto_enrollment_rate: fields.auto_enrollment_rate ? Number(fields.auto_enrollment_rate) : null,
        auto_escalation: fields.auto_escalation === "true" || fields.auto_escalation === true,
        auto_escalation_cap: fields.auto_escalation_cap ? Number(fields.auto_escalation_cap) : null,
        employer_match: fields.employer_match || null,
        max_match_pct: fields.max_match_pct ? Number(fields.max_match_pct) : null,
        vesting_schedule: fields.vesting_schedule || null,
        safe_harbor: fields.safe_harbor === "true" || fields.safe_harbor === true,
        roth_available: fields.roth_available === "true" || fields.roth_available === true,
        loans_allowed: fields.loans_allowed === "true" || fields.loans_allowed === true,
        payroll_provider: fields.payroll_provider || null,
        pay_frequency: fields.pay_frequency || null,
        raw_extracted: rawExtracted || null,
      })
      .select()
      .single();

    if (error) throw error;

    await writeAuditLog({
      actor_type: "user",
      actor_name: "participant",
      action: "FIELD_UPDATED",
      entity_type: "plan",
      entity_id: data.id,
      reason: "User approved and saved extracted plan fields",
      status: "approved",
    });

    return NextResponse.json({ success: true, data });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : "Save failed" },
      { status: 500 }
    );
  }
}

export async function GET() {
  const { data, error } = await supabase
    .from("plans")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  return NextResponse.json({ success: true, data });
}
