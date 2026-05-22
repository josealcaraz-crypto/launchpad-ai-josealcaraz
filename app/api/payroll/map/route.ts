import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { writeAuditLog } from "@/lib/audit";

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

function parseCSVHeaders(text: string): string[] {
  const firstLine = text.split("\n")[0];
  return firstLine.split(",").map((h) => h.trim().replace(/^"|"$/g, ""));
}

const CANONICAL_COLUMNS = [
  "employee_id", "employee_name", "gross_compensation",
  "pre_tax_contrib", "roth_contrib", "employer_match",
  "loan_repayment", "pay_date", "employment_status",
];

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    if (!file) return NextResponse.json({ success: false, error: "No file provided" }, { status: 400 });

    const text = await file.text();
    const headers = parseCSVHeaders(text);

    await writeAuditLog({
      actor_type: "user",
      actor_name: "participant",
      action: "FILE_UPLOADED",
      entity_type: "payroll_mapping",
      reason: `Uploaded ${file.name} for column mapping`,
      status: "processing",
    });

    const message = await anthropic.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 2048,
      messages: [
        {
          role: "user",
          content: `You are mapping CSV columns from a payroll file to canonical 401(k) fields.

CSV headers found: ${JSON.stringify(headers)}

Canonical target fields: ${JSON.stringify(CANONICAL_COLUMNS)}

Return ONLY a JSON array, no markdown, no explanation:
[
  { "source": "<csv_header>", "mapped_to": "<canonical_field_or_null>", "confidence": "high|medium|low" }
]

Rules:
- Map every CSV header. If no good match, set mapped_to to null.
- "high" = obvious exact/near-exact match
- "medium" = plausible but ambiguous
- "low" = unclear match`,
        },
      ],
    });

    const raw = message.content[0].type === "text" ? message.content[0].text.trim() : "[]";
    const mapping = JSON.parse(raw);

    await writeAuditLog({
      actor_type: "agent",
      actor_name: "PayrollMappingAgent",
      action: "MAPPING_SUGGESTED",
      entity_type: "payroll_mapping",
      reason: `Suggested mapping for ${headers.length} columns — awaiting user approval`,
      status: "pending_review",
    });

    return NextResponse.json({ success: true, data: mapping, fileName: file.name, headers });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : "Mapping failed" },
      { status: 500 }
    );
  }
}
