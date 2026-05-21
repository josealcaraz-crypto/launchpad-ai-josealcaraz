# Skill: API Endpoint Pattern

Every Next.js API route in this project follows this exact structure.

## Standard shape

```typescript
import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/audit";

export async function POST(req: NextRequest) {
  // 1. Parse + validate input
  const body = await req.json();
  if (!body.requiredField) {
    return NextResponse.json({ success: false, error: "requiredField is required" }, { status: 400 });
  }

  try {
    // 2. Do the work (call agent, query DB, etc.)
    const result = await doSomething(body);

    // 3. Write audit log before returning
    await writeAuditLog({
      actor_type: "user",
      actor_name: "system",
      action: "ACTION_NAME",
      entity_type: "entity",
      entity_id: result.id,
    });

    // 4. Return success
    return NextResponse.json({ success: true, data: result });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
```

## Rules
- Always return `{ success: true, data: ... }` on success.
- Always return `{ success: false, error: "..." }` on failure.
- Always include the audit log write before the success return.
- Validate required fields at the top — return 400 immediately if missing.
- Never let unhandled errors escape — always wrap in try/catch.
- Use `NextRequest` / `NextResponse` — not the old `req, res` pattern.
