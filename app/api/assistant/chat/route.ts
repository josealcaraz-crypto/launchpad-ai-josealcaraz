import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { supabase } from "@/lib/supabase";
import { writeAuditLog } from "@/lib/audit";

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const tools: Anthropic.Tool[] = [
  {
    name: "get_plan_details",
    description: "Get the saved plan document details",
    input_schema: { type: "object" as const, properties: {}, required: [] },
  },
  {
    name: "get_participants",
    description: "Get all participants",
    input_schema: { type: "object" as const, properties: {}, required: [] },
  },
  {
    name: "get_payroll_runs",
    description: "Get all payroll runs and their status",
    input_schema: { type: "object" as const, properties: {}, required: [] },
  },
  {
    name: "get_open_issues",
    description: "Get all open reconciliation issues",
    input_schema: { type: "object" as const, properties: {}, required: [] },
  },
  {
    name: "get_audit_log",
    description: "Get recent audit log entries",
    input_schema: {
      type: "object" as const,
      properties: { limit: { type: "number", description: "Max entries to return" } },
      required: [],
    },
  },
];

async function runTool(name: string, input: Record<string, unknown>) {
  if (name === "get_plan_details") {
    const { data } = await supabase.from("plans").select("*").order("created_at", { ascending: false }).limit(1).maybeSingle();
    return data;
  }
  if (name === "get_participants") {
    const { data } = await supabase.from("participants").select("*");
    return data;
  }
  if (name === "get_payroll_runs") {
    const { data } = await supabase.from("payroll_runs").select("*").order("run_number");
    return data;
  }
  if (name === "get_open_issues") {
    const { data } = await supabase.from("reconciliation_issues").select("*, suggested_fixes(*)").eq("status", "open");
    return data;
  }
  if (name === "get_audit_log") {
    const limit = (input.limit as number) || 20;
    const { data } = await supabase.from("audit_logs").select("*").order("timestamp", { ascending: false }).limit(limit);
    return data;
  }
  return null;
}

export async function POST(req: NextRequest) {
  try {
    const { message, history } = await req.json();

    await supabase.from("chat_messages").insert({ role: "user", content: message });
    await writeAuditLog({
      actor_type: "user",
      actor_name: "participant",
      action: "CHAT_QUESTION_ASKED",
      entity_type: "assistant",
      reason: message.slice(0, 100),
      status: "processing",
    });

    const messages: Anthropic.MessageParam[] = [
      ...(history ?? []),
      { role: "user", content: message },
    ];

    let response = await anthropic.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 2048,
      system: "You are an AI assistant for the LaunchPad AI 401(k) onboarding dashboard. You help users understand their plan data, participant status, payroll runs, and reconciliation issues. Use the tools to look up live data before answering. Be concise and helpful.",
      tools,
      messages,
    });

    const toolsUsed: string[] = [];
    while (response.stop_reason === "tool_use") {
      const toolUseBlocks = response.content.filter((b): b is Anthropic.ToolUseBlock => b.type === "tool_use");
      const toolResults: Anthropic.ToolResultBlockParam[] = await Promise.all(
        toolUseBlocks.map(async (block) => {
          toolsUsed.push(block.name);
          const result = await runTool(block.name, block.input as Record<string, unknown>);
          return { type: "tool_result" as const, tool_use_id: block.id, content: JSON.stringify(result) };
        })
      );
      messages.push({ role: "assistant", content: response.content });
      messages.push({ role: "user", content: toolResults });
      response = await anthropic.messages.create({ model: "claude-sonnet-4-6", max_tokens: 2048, system: "You are an AI assistant for the LaunchPad AI 401(k) onboarding dashboard. Use the tools to look up live data. Be concise.", tools, messages });
    }

    const text = response.content.find((b) => b.type === "text")?.type === "text"
      ? (response.content.find((b) => b.type === "text") as Anthropic.TextBlock).text
      : "";

    await supabase.from("chat_messages").insert({ role: "assistant", content: text, tools_used: toolsUsed.length ? toolsUsed : null });

    return NextResponse.json({ success: true, reply: text, toolsUsed });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : "Chat failed" },
      { status: 500 }
    );
  }
}

export async function GET() {
  const { data, error } = await supabase
    .from("chat_messages")
    .select("*")
    .order("created_at", { ascending: true });
  if (error) return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  return NextResponse.json({ success: true, data });
}
