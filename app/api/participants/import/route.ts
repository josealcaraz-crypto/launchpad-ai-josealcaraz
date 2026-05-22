import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { writeAuditLog } from "@/lib/audit";

function parseCSV(text: string): Record<string, string>[] {
  const lines = text.trim().split("\n");
  if (lines.length < 2) return [];
  const headers = lines[0].split(",").map((h) => h.trim().replace(/^"|"$/g, "").toLowerCase());
  return lines.slice(1).map((line) => {
    const values = line.split(",").map((v) => v.trim().replace(/^"|"$/g, ""));
    return Object.fromEntries(headers.map((h, i) => [h, values[i] ?? ""]));
  });
}

function pick(row: Record<string, string>, ...keys: string[]): string {
  for (const k of keys) if (row[k]) return row[k];
  return "";
}

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    if (!file) return NextResponse.json({ success: false, error: "No file provided" }, { status: 400 });

    await writeAuditLog({
      actor_type: "user",
      actor_name: "participant",
      action: "FILE_UPLOADED",
      entity_type: "participants",
      reason: `Uploaded ${file.name}`,
      status: "processing",
    });

    const text = await file.text();
    const rows = parseCSV(text);

    function parsePct(val: string): number | null {
      const n = parseFloat(val.replace("%", "").trim());
      return isNaN(n) ? null : n;
    }
    function parseEligible(row: Record<string, string>): boolean {
      const val = pick(row, "eligible", "eligibility_status", "eligibility").toLowerCase();
      return val === "true" || val === "yes" || val === "eligible" || val === "1";
    }

    const records = rows.map((row) => ({
      employee_id: pick(row, "employee_id", "employeeid", "id", "emp_id"),
      first_name: pick(row, "first_name", "firstname", "first"),
      last_name: pick(row, "last_name", "lastname", "last"),
      email: pick(row, "email", "email_address"),
      date_of_birth: pick(row, "date_of_birth", "dob", "birth_date") || null,
      hire_date: pick(row, "hire_date", "hiredate", "start_date") || null,
      termination_date: pick(row, "termination_date", "termdate") || null,
      employment_status: pick(row, "employment_status", "status", "emp_status") || "active",
      eligible: parseEligible(row),
      enrollment_status: pick(row, "enrollment_status", "enrolled") || "enrolled",
      deferral_pct: parsePct(pick(row, "deferral_pct", "current_deferral_rate", "deferral_rate", "deferral", "contribution_pct")),
      deferral_type: pick(row, "deferral_type") || "pre_tax",
      ytd_contributions: Number(pick(row, "ytd_contributions", "ytd_contrib")) || null,
    })).filter((r) => r.employee_id);

    const { error } = await supabase.from("participants").upsert(records, { onConflict: "employee_id" });
    if (error) throw error;

    await writeAuditLog({
      actor_type: "agent",
      actor_name: "ParticipantImportAgent",
      action: "PARTICIPANTS_IMPORTED",
      entity_type: "participants",
      reason: `Imported ${records.length} participants from ${file.name}`,
      status: "complete",
    });

    return NextResponse.json({ success: true, count: records.length });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : "Import failed" },
      { status: 500 }
    );
  }
}

export async function GET() {
  const { data, error } = await supabase
    .from("participants")
    .select("*")
    .order("last_name", { ascending: true });
  if (error) return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  return NextResponse.json({ success: true, data });
}
