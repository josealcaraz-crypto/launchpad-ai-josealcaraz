# Skill: Supabase Query Conventions

## Two clients — use the right one

```typescript
import { createClient } from "@supabase/supabase-js";

// Server-side only (API routes, agents) — can read and write anything
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

// Browser-safe — anon key, respects Row Level Security
const supabasePublic = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);
```

Use `lib/supabase.ts` to export these — don't recreate them inline.

## Always handle errors

```typescript
const { data, error } = await supabase.from("plans").select("*").single();
if (error) throw new Error(`Failed to fetch plan: ${error.message}`);
```

Never ignore the `error` return. Always throw or handle it explicitly.

## Prefer explicit column selects

```typescript
// Good — only fetch what you need
const { data } = await supabase
  .from("participants")
  .select("id, employee_id, first_name, last_name, employment_status");

// Avoid for large tables
const { data } = await supabase.from("participants").select("*");
```

## Upsert for idempotent saves

```typescript
const { error } = await supabase
  .from("participants")
  .upsert(records, { onConflict: "employee_id" });
```

## Filtering

```typescript
// Equality
.eq("status", "open")

// Multiple values
.in("action", ["FIX_SUGGESTED", "FIX_APPROVED"])

// Date range
.gte("created_at", startDate).lte("created_at", endDate)

// Order + limit
.order("created_at", { ascending: false }).limit(50)
```

## Never call Supabase from a client component

All database access goes through `app/api/` routes. Client components call `fetch("/api/...")`.
