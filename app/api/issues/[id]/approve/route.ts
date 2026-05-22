import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { writeAuditLog } from "@/lib/audit";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { fixId } = await req.json();

    const { data: fix, error: fixErr } = await supabase
      .from("suggested_fixes")
      .update({ approved: true, approved_by: "participant", approved_at: new Date().toISOString(), applied_at: new Date().toISOString() })
      .eq("id", fixId)
      .select()
      .single();
    if (fixErr) throw fixErr;

    await supabase.from("reconciliation_issues").update({ status: "resolved" }).eq("id", id);

    await writeAuditLog({
      actor_type: "user",
      actor_name: "participant",
      action: "FIX_APPROVED",
      entity_type: "reconciliation_issue",
      entity_id: id,
      field_name: fix.field_name ?? undefined,
      before_value: fix.current_value ?? undefined,
      after_value: fix.proposed_value ?? undefined,
      reason: fix.fix_description ?? undefined,
      status: "approved",
    });

    await writeAuditLog({
      actor_type: "system",
      actor_name: "system",
      action: "FIX_APPLIED",
      entity_type: "reconciliation_issue",
      entity_id: id,
      field_name: fix.field_name ?? undefined,
      before_value: fix.current_value ?? undefined,
      after_value: fix.proposed_value ?? undefined,
      reason: "Fix applied after user approval",
      status: "applied",
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : "Approval failed" },
      { status: 500 }
    );
  }
}
