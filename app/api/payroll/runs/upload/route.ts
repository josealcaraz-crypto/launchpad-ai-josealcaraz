import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { writeAuditLog } from "@/lib/audit";

function parseCSV(text: string): { headers: string[]; rows: Record<string, string>[] } {
  const lines = text.trim().split("\n");
  if (lines.length < 2) return { headers: [], rows: [] };
  const headers = lines[0].split(",").map((h) => h.trim().replace(/^"|"$/g, ""));
  const rows = lines.slice(1).map((line) => {
    const values = line.split(",").map((v) => v.trim().replace(/^"|"$/g, ""));
    return Object.fromEntries(headers.map((h, i) => [h, values[i] ?? ""]));
  });
  return { headers, rows };
}

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const runNumber = Number(formData.get("runNumber") ?? 2);
    if (!file) return NextResponse.json({ success: false, error: "No file provided" }, { status: 400 });

    const { data: mappingRows } = await supabase
      .from("payroll_mappings")
      .select("source_column, mapped_to")
      .eq("approved", true);
    if (!mappingRows?.length) {
      return NextResponse.json({ success: false, error: "No approved mapping found. Complete Payroll Mapping first." }, { status: 400 });
    }

    const mappingLookup: Record<string, string> = {};
    for (const m of mappingRows) mappingLookup[m.source_column] = m.mapped_to;

    const text = await file.text();
    const { rows } = parseCSV(text);

    const { data: run, error: runErr } = await supabase
      .from("payroll_runs")
      .insert({ run_number: runNumber, file_name: file.name, status: "uploaded", record_count: rows.length })
      .select()
      .single();
    if (runErr) throw runErr;

    function mapped(row: Record<string, string>, canonical: string): string {
      const src = Object.entries(mappingLookup).find(([, v]) => v === canonical)?.[0];
      return src ? (row[src] ?? "") : "";
    }

    const records = rows.map((row) => ({
      payroll_run_id: run.id,
      employee_id: mapped(row, "employee_id"),
      employee_name: mapped(row, "employee_name"),
      gross_compensation: Number(mapped(row, "gross_compensation")) || null,
      pre_tax_contrib: Number(mapped(row, "pre_tax_contrib")) || null,
      roth_contrib: Number(mapped(row, "roth_contrib")) || null,
      employer_match: Number(mapped(row, "employer_match")) || null,
      loan_repayment: Number(mapped(row, "loan_repayment")) || null,
      pay_date: mapped(row, "pay_date") || null,
      employment_status: mapped(row, "employment_status") || "active",
      raw_row: row,
    }));

    const { error: recErr } = await supabase.from("payroll_records").insert(records);
    if (recErr) throw recErr;

    await writeAuditLog({
      actor_type: "user",
      actor_name: "participant",
      action: "FILE_UPLOADED",
      entity_type: "payroll_run",
      entity_id: run.id,
      payroll_run_id: run.id,
      reason: `Uploaded payroll run ${runNumber}: ${file.name} (${rows.length} records)`,
      status: "uploaded",
    });

    return NextResponse.json({ success: true, runId: run.id, recordCount: records.length });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : "Upload failed" },
      { status: 500 }
    );
  }
}

export async function GET() {
  const { data, error } = await supabase
    .from("payroll_runs")
    .select("*")
    .order("run_number", { ascending: true });
  if (error) return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  return NextResponse.json({ success: true, data });
}
