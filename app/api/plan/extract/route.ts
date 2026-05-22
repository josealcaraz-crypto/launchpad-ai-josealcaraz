import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { writeAuditLog } from "@/lib/audit";

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    if (!file) return NextResponse.json({ success: false, error: "No file provided" }, { status: 400 });

    await writeAuditLog({
      actor_type: "user",
      actor_name: "participant",
      action: "FILE_UPLOADED",
      entity_type: "plan",
      reason: `Uploaded ${file.name}`,
      status: "processing",
    });

    const buffer = await file.arrayBuffer();
    const base64 = Buffer.from(buffer).toString("base64");

    const message = await anthropic.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 4096,
      messages: [
        {
          role: "user",
          content: [
            {
              type: "document",
              source: { type: "base64", media_type: "application/pdf", data: base64 },
            },
            {
              type: "text",
              text: `Extract key 401(k) plan fields from this document. Return ONLY valid JSON matching this exact structure — no markdown, no explanation:
{
  "company_name": { "value": "", "confidence": 0 },
  "ein": { "value": "", "confidence": 0 },
  "plan_name": { "value": "", "confidence": 0 },
  "plan_effective_date": { "value": "", "confidence": 0 },
  "eligibility_age": { "value": "", "confidence": 0 },
  "eligibility_service": { "value": "", "confidence": 0 },
  "entry_dates": { "value": "", "confidence": 0 },
  "auto_enrollment": { "value": "", "confidence": 0 },
  "auto_enrollment_rate": { "value": "", "confidence": 0 },
  "auto_escalation": { "value": "", "confidence": 0 },
  "auto_escalation_cap": { "value": "", "confidence": 0 },
  "employer_match": { "value": "", "confidence": 0 },
  "max_match_pct": { "value": "", "confidence": 0 },
  "vesting_schedule": { "value": "", "confidence": 0 },
  "safe_harbor": { "value": "", "confidence": 0 },
  "roth_available": { "value": "", "confidence": 0 },
  "loans_allowed": { "value": "", "confidence": 0 },
  "payroll_provider": { "value": "", "confidence": 0 },
  "pay_frequency": { "value": "", "confidence": 0 }
}
confidence is 0-100. Use empty string for fields not found (confidence 0).`,
            },
          ],
        },
      ],
    });

    const raw = message.content[0].type === "text" ? message.content[0].text.trim() : "{}";
    const extracted = JSON.parse(raw);

    await writeAuditLog({
      actor_type: "agent",
      actor_name: "PlanExtractionAgent",
      action: "PLAN_EXTRACTED",
      entity_type: "plan",
      reason: "Extracted plan fields from PDF — awaiting user review",
      status: "pending_review",
    });

    return NextResponse.json({ success: true, data: extracted, fileName: file.name });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : "Extraction failed" },
      { status: 500 }
    );
  }
}
