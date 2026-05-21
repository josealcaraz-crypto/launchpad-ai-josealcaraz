# Skill: Audit Logging

The audit log is the spine of this app. Every agent action and every user approval/rejection writes here. Never skip it.

## The helper

Always use `writeAuditLog` from `@/lib/audit` — never write to `audit_logs` directly.

```typescript
import { writeAuditLog } from "@/lib/audit";

await writeAuditLog({
  actor_type: "agent",          // "agent" | "user" | "system"
  actor_name: "Plan Extraction Agent",
  action: "PLAN_EXTRACTED",
  entity_type: "plan",
  entity_id: plan.id,
  reason: "PDF uploaded by user",
});
```

## Required fields on every call
- `actor_type` — who did it: `"agent"`, `"user"`, or `"system"`
- `actor_name` — human-readable name (agent name or user identifier)
- `action` — one of the standard values below

## Optional but important fields
- `entity_type` / `entity_id` — what the action affected
- `payroll_run_id` — set this on every payroll-related action
- `employee_id` — set this when the action is about a specific participant
- `field_name` / `before_value` / `after_value` — required when a field changes
- `reason` — agent's explanation for why this action was taken
- `status` — `"pending"` for suggestions, `"applied"` after fixes are applied

## The fix approval flow — three entries, always

```typescript
// 1. Agent suggests a fix
await writeAuditLog({ action: "FIX_SUGGESTED", status: "pending", ... });

// 2. User approves or rejects
await writeAuditLog({ action: "FIX_APPROVED", status: "approved", ... });
// OR
await writeAuditLog({ action: "FIX_REJECTED", status: "rejected", ... });

// 3. System applies the fix (only after approval)
await writeAuditLog({ action: "FIX_APPLIED", status: "applied",
  before_value: oldValue, after_value: newValue, ... });
```

## Standard action values
```
FILE_UPLOADED        PLAN_EXTRACTED       FIELD_UPDATED
MAPPING_SUGGESTED    MAPPING_APPROVED
PAYROLL_VALIDATED    ISSUE_CREATED
FIX_SUGGESTED        FIX_APPROVED         FIX_REJECTED        FIX_APPLIED
CHAT_QUESTION_ASKED  MCP_TOOL_CALLED
```
