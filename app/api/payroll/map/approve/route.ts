import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { writeAuditLog } from "@/lib/audit";

export async function POST(req: NextRequest) {
  try {
    const { mapping } = await req.json();

    await supabase.from("payroll_mappings").delete().neq("id", "00000000-0000-0000-0000-000000000000");

    const rows = mapping.map((m: { source: string; mapped_to: string | null; confidence: string }) => ({
      source_column: m.source,
      mapped_to: m.mapped_to ?? "ignored",
      confidence: m.confidence,
      approved: true,
      approved_by: "participant",
      approved_at: new Date().toISOString(),
    }));

    const { error } = await supabase.from("payroll_mappings").insert(rows);
    if (error) throw error;

    await writeAuditLog({
      actor_type: "user",
      actor_name: "participant",
      action: "MAPPING_APPROVED",
      entity_type: "payroll_mapping",
      reason: `Approved column mapping for ${rows.length} columns`,
      status: "approved",
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : "Approval failed" },
      { status: 500 }
    );
  }
}

export async function GET() {
  const { data, error } = await supabase
    .from("payroll_mappings")
    .select("*")
    .eq("approved", true)
    .order("created_at", { ascending: true });
  if (error) return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  return NextResponse.json({ success: true, data });
}
