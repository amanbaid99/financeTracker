# Setup

## Card benefits

Lounge visits were removed on 12 Dec 2026 (`20261212100000_remove_lounges.sql` drops the table
and columns below).

Apply 20261125115736_card_benefits_lounges before deploying the reviewed-benefits UI. Installed on sbkpirchaaljlwzgntrf. Adds nullable credit_cards.feature_details and private card_lounge_visits with owner and parent checks. No financial records are migrated or seeded, and no new environment variables are needed. The CLI migration generator cannot write telemetry in this cloud filesystem; the migration was created manually, tested in PGlite and aligned with the hosted version.

## Monthly planning reset

Apply 20261124162721_reset_monthly_planning before deploying the new reset actions. Installed on sbkpirchaaljlwzgntrf. The authenticated invoker RPC clears monthly preferences and appends a reset marker, optionally deleting Budget in the same transaction. Existing data tables, RLS and goal ownership are unchanged. No new environment variables.

Accounts, secret names (never values) and CI. For running the app locally, see AGENTS.md.

## Hybrid plan history

Apply 20261122161904_hybrid_goal_allocation and 20261122163637_hybrid_risk_revision before deploying hybrid planner code. Both are applied to sbkpirchaaljlwzgntrf. No new environment variables are needed. Profiles retain existing plan preferences; new confirmations append allocation_plans and replace only the owner’s goal ownership shares in one invoker-rights RPC. Do not bypass RLS or seed hosted finance records for tests.

## SIP minimum preferences

Applied 20261121142356_sip_monthly_minimums to project sbkpirchaaljlwzgntrf on 21 Nov 2026. profiles.plan_sip_minimums stores a JSON object of held investment kinds and integer monthly minimums. It defaults to an empty object; existing owner-only profile policies remain in force. The object/size constraint and RLS state were verified after applying. No holding balances or SIP records were changed.

## Ratio budget migration

Applied `supabase/migrations/20261119061828_budget_ratio_plan.sql` to project `sbkpirchaaljlwzgntrf` on 19 Nov 2026. The filename matches the recorded hosted migration version. It creates the private `budget_ratio_plans` table, owner-only policies and explicit grants. No existing finance data was updated. Local regression exercises actual PostgreSQL owner isolation and account-deletion cascade; hosted metadata and security advisors were also checked.

## Accounts

| Service | What for | Where |
| --- | --- | --- |
| GitHub | Code, CI (`.github/workflows/checks.yml`) | `amanbaid99/financeTracker` |
| Vercel | Hosting; builds every push to the working branch | Region `bom1` (Mumbai) |
| Supabase | Postgres, auth, row level security | Project ref `sbkpirchaaljlwzgntrf`, region Mumbai |
| OpenRouter | AI for Ask, card features and cost estimates (optional) | Key in Vercel only |
| Google Cloud | Google sign-in (OAuth client used by Supabase Auth) | Configured in Supabase Auth |

## Environment variables

Set in Vercel (Production and Preview) and in `.env.local` for development. `.env.example`
lists them all with comments. Names only here.

| Name | Needed | Notes |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Yes | Publishable key only, never the secret key |
| `NEXT_PUBLIC_SITE_URL` | Yes | For sign-in redirects |
| `NEXT_PUBLIC_CONTACT_EMAIL` | Yes | Shown on the privacy page |
| `OPENROUTER_API_KEY` | No | AI is off without it |
| `OPENROUTER_FREE_MODELS`, `OPENROUTER_PAID_MODEL`, `OPENROUTER_ALLOW_PAID` | No | Model choice |
| `OPENROUTER_FREE_ALLOW_DATA_COLLECTION` | No | Leave unset unless you accept it |
| `AI_DAILY_LIMIT`, `AI_PAID_DAILY_USD`, `AI_PAID_PER_USER_DAILY` | No | Cost limits |
| `CAS_PARSER_DEV_URL` | Local only | Where `next dev` sends statement parsing |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | No | Phone notifications are off without them. Make a pair once with `npx web-push generate-vapid-keys`. A new pair means turning notifications on again on each phone |

The secret (service role) key is never used in app code. It's only for the local security
tests, as `SUPABASE_SECRET_KEY` from `npx supabase status -o env`.

## CI

`.github/workflows/checks.yml` runs on every push and pull request: `npm ci`, a Python venv with
`requirements.txt`, pytest and pypdf (test PDFs only), then lint, typecheck, unit tests and Python tests. It needs no
secrets. The RLS and end-to-end tests need Docker and a local Supabase stack, so they run locally
(`npm run test:rls`, `npm run test:e2e:local`).

## Database

Migrations live in `supabase/migrations/`. The hosted database doesn't update on deploy: apply
each new migration with the Supabase MCP `apply_migration` (with the owner's approval) or paste
its SQL in the dashboard's SQL Editor.

## Offline and caching

`public/sw.js` caches only built app files and `public/offline.html`. Pages and data are never
cached, so nothing personal sits on the device and numbers are never stale. Bump `VERSION` in
`sw.js` to clear old caches.

## Local e2e in restricted environments

The runner sets SUPABASE_TELEMETRY_DISABLED=1 to avoid the CLI telemetry write in read-only homes. It verifies API_URL, PUBLISHABLE_KEY and SECRET_KEY are present before continuing, because some CLI versions return exit 0 with a JSON error. These are local stack variables; do not substitute hosted production keys. A missing local stack still requires Docker image access. An image-download Forbidden response means signed-in tests have not run.

Reference: [Supabase CLI analytics overrides](https://github.com/supabase/cli/blob/develop/apps/cli/docs/analytics.md).
