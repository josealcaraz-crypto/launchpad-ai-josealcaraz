# Skill: Clean Code

## Naming
- Files and folders: `kebab-case` (e.g., `audit-log.ts`, `payroll-runs/`)
- React components: `PascalCase` (e.g., `ReconciliationIssueCard`)
- Functions and variables: `camelCase` (e.g., `fetchPayrollRun`)
- Constants: `SCREAMING_SNAKE_CASE` only for true module-level constants (e.g., `MAX_LOAN_AMOUNT`)
- Database columns and JSON keys: `snake_case` to match Supabase conventions

## File structure
- One component or one concern per file
- API routes live in `app/api/{domain}/route.ts`
- Shared utilities live in `lib/`
- Database helpers live in `lib/supabase.ts`
- Agent logic lives alongside its API route or in `app/mcp/`

## Code quality
- No `console.log` left in committed code — use `console.error` only for real errors
- No commented-out code blocks
- No dead exports (if nothing imports it, delete it)
- Extract any logic used in more than two places into a named helper in `lib/`
- Prefer early returns over nested `if` blocks

## TypeScript
- Prefer `interface` for object shapes passed between functions
- Avoid `any` — use `unknown` + type guard if the shape is truly unknown
- Always type function return values explicitly on public/exported functions

## React / Next.js
- Keep page components thin — data fetching and logic go in API routes or hooks
- Prefer server components for read-only display; client components only when interactivity requires it
- Never call Supabase directly from a client component — always go through an API route
