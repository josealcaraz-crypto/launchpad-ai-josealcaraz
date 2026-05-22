import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { writeAuditLog } from "@/lib/audit";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { fixId } = await req.json();

    await supabase.from("suggested_fixes").update({ approved: false }).eq("id", fixId);
    await supabase.from("reconciliation_issues").update({ status: "rejected" }).eq("id", id);

    await writeAuditLog({
      actor_type: "user",
      actor_name: "participant",
      action: "FIX_REJECTED",
      entity_type: "reconciliation_issue",
      entity_id: id,
      reason: "User rejected suggested fix",
      status: "rejected",
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : "Rejection failed" },
      { status: 500 }
    );
  }
}
