# Working on Tracker

Tracker is a private personal finance PWA built for one person: the owner. It tracks goals, the
investments that pay for them, credit card milestones, and suggests how to split money across
goals. Mobile first (designed at 375px, with a sidebar and two columns from 1024px), Indian
rupees, IST dates.

**Build for the owner, not for "anyone".** Prefer one firm rule that fits the owner over options
and settings for hypothetical users. Remove generality that only exists for other people. The
owner's numbers still live in the database (never hard-coded), and the privacy, confirmation and
RLS rules below still apply. Sign-in stays invite-only; the one exception is a Splitter share
link (`/s/<token>`, owner, 1 Jan 2027), which opens only that ledger through token-checked
database functions.

Read this file first, then [docs/STATUS.md](docs/STATUS.md) for what's live and open,
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for how the code fits together,
[docs/DECISIONS.md](docs/DECISIONS.md) for product rules and why things are the way they are, and
[docs/SETUP.md](docs/SETUP.md) for accounts, secret names and CI. [SPEC.md](SPEC.md) is the original build spec; parts of it are superseded (see
DECISIONS).

## Rules you must follow

These come from the owner. Breaking one is a bug even if the tests pass.

1. **Never name a fund, AMC, scheme or stock that the user doesn't already hold.** Suggestions use
   categories ("a liquid fund", "an index fund"). The user's own holdings may be named by the name
   they typed or imported. This applies to code, seed data, UI copy, tests and AI prompts.
2. **Never send personal details to AI.** No names, emails, PAN, phone or card numbers, and no
   names the user typed (goals, holdings, bills). AI is used in two places:
   `lib/statement/ai-categories.ts` (only public scheme names), and the Splitter's "Type it"
   box (`lib/splitter-actions.ts`, owner-approved exception, 1 Jan 2027): the typed note goes to
   AI with emails, phone and card numbers removed, and nothing from the app (no names, no
   balances). AI never calculates; it explains or extracts, and its output is checked (every
   amount must be in the typed text) and shown for review before Save.
3. **Nothing is saved without the user confirming it.** Suggestions open a prefilled form; the
   user presses Save. Imports show a review step first. Owner-approved exceptions: card spends
   from bank alert emails, bank account money in and out from Kotak alert emails, and card bills
   from statement emails save on their own (see DECISIONS, 3, 10 and 26 Dec 2026). This rule is
   about the app. Agents working with the owner change the hosted database on their own (see
   Database changes).
4. **No "not investment advice" footer.** The owner removed it from every page (3 Dec 2026). The
   full disclaimer stays on `/privacy`, linked from Settings.
5. **UI copy:** plain, friendly English, short sentences, no jargon, and **no em dashes** (use a
   comma, colon or full stop). Same for commit messages and docs.
6. **Money is integer rupees.** Format with `formatINR` / `formatINRCompact` from `lib/format.ts`
   (en-IN, ₹, lakhs). **Dates are `yyyy-mm-dd` strings in IST**; finance code never reads the
   clock, callers pass `today` in (`todayIST()` from `lib/dates.ts`).
7. **Row Level Security on every table.** Policies use `user_id = (select auth.uid())`; child rows
   (card milestones, bills) also check the parent belongs to the user. Add a case to
   `tests/integration/rls.test.ts` for any new table.
8. Don't open pull requests unless asked. The owner deploys from the working branch.

## Standing routines with the owner (31 Dec 2026)

The owner asked for these two, every session, not only when building features:

1. **Categorise payments together.** Help sort spends (card and UPI) so Spending gives a true
   picture. Read the month's unsorted spends (Others, Paid to people, guessed) from the hosted
   database, pick a category for each with a short reason and save it right away (owner,
   1 Jan 2027), then list what you saved so the owner can correct any. Ask only when you
   can't tell what a spend was. Prefer a payee rule for businesses and a one-spend change for people.
2. **When money runs low or goes negative, analyse it together and plan next steps.** Look at
   Status (bank, card dues, Overall), Spending (wants against needs for the month), Budget
   (Personal, Save and invest) and loans, explain where it went, then propose a plan in this
   order: card bills paid in full, emergency fund used then refilled, loan EMIs, dated goals,
   long-term goals. The owner decides; nothing changes without their yes.

## Getting started

Needs Node 22, Python 3.12+, and Docker.

```bash
npm run setup     # npm install, Python venv, local Supabase, .env.local (safe to re-run)
npm run dev       # http://localhost:3000
.venv-cas/bin/python scripts/cas_dev_server.py   # statement import + PDF text, port 5328
```

Invite an email locally, then sign in with the 6-digit code from the mail catcher at
http://127.0.0.1:54324:

```bash
psql postgresql://postgres:postgres@127.0.0.1:54322/postgres \
  -c "insert into public.allowed_emails (email) values ('you@example.com');"
```

## Checks before you commit

```bash
npm run check            # lint, typecheck, unit tests (Vitest), Python tests (pytest)
npm run test:e2e:local   # builds, then runs the Playwright happy path (local Supabase)
SUPABASE_PUBLISHABLE_KEY=... SUPABASE_SECRET_KEY=... npm run test:rls   # keys: npx supabase status -o env
```

- The e2e test serves `npm run build` output. If you run Playwright directly, build first or you
  test stale code. `scripts/e2e.sh` does both.
- e2e starts a fake OpenRouter (`tests/e2e/fake-openrouter.mjs`, port 5329) and the statement
  reader with a fixture (port 5328). No real AI or network calls.
- e2e runs at 375px wide, then checks the laptop layout at 1280px at the end.
- When you change UI text that the e2e test looks for, update `tests/e2e/happy-path.spec.ts`.
- `tests/unit/real-plan.test.ts` holds an anonymised copy of a real goal list. When a plan or
  tracker change moves its numbers, check the new numbers make sense before updating them.

## Database changes

1. Add `supabase/migrations/<yyyymmddhhmmss>_<name>.sql` (timestamps continue the existing series).
   Include RLS policies for new tables.
2. `npx supabase migration up` (local), then `npm run db:types` and
   `npx prettier --write lib/supabase/database.types.ts`.
3. The hosted database does **not** update on deploy. After the code is pushed, the migration has
   to be applied to the hosted project (Supabase project ref `sbkpirchaaljlwzgntrf`, region
   Mumbai) with the Supabase MCP `apply_migration` tool, or give the owner the SQL to run in the
   dashboard. **Do every database change on your own, without asking (owner, 1 Jan 2027):**
   migrations, and writes to the owner's records (categories, bills, entries, fixes). Then say
   in your reply exactly what changed. Before anything that deletes or rewrites rows, or drops a
   table or column, save the rows it removes (a `select` of them in your reply or in a scratch
   file) so it can be undone. Ship code that tolerates the column not existing yet only if you
   can't apply the migration.

## Deploying

Vercel builds every push to the working branch (region `bom1`). `api/*.py` are Python functions
(statement reader and PDF text). `requirements.txt` is what Vercel installs, so only `casparser`
and its dependencies are available there (it brings `pypdfium2`; `pypdf` is **not** available).

## Status and changes

- Update `docs/STATUS.md` at the end of each task (older entries are in `docs/STATUS-archive.md`). It is the changelog: there is no in-app Help,
  What's new, tour or first-visit guide (removed 1 Dec 2026), so don't add them back.
- Ask, Salary month, Add to Debit and "Always keep this much" were removed (28 Dec 2026). Don't
  add them back unless the owner asks.

## Gotchas

- `requireUser()` uses `getClaims()` (local JWT check), not `getUser()`. Keep it that way for speed.
- `/home`, `/overview`, `/dashboard`, `/budget`, `/holdings` and other old routes redirect to
  `/goals` (`next.config.ts`), because installed PWAs remember their old start URL. Don't reuse
  them. `/portfolio`, `/assets` and `/assets/net-worth` go to `/net-worth` (its own tab again, 28 Dec 2026), `/liabilities` to `/net-worth`, `/liabilities/cards` to
  `/cards`, `/goals/plan` and `/goals/roadmap` to `/goals`, `/liabilities/salary`, `/goals/runway`
  and `/goals/salary` to `/goals/budget`, `/updates` to `/goals` (the balance page joined Edit loan),
  `/wishlist`, `/cards/household` and `/ask` to `/cards` (removed 28 Dec 2026; `/cards/spends` is Spending again since 30 Dec 2026), and
  `/help` and `/whats-new` to `/today`.
- There's no + button (removed 14 Dec 2026): each page has its own quick buttons. Links with
  `?do=...` open a page's sheet, and buttons on the same page fire a `tracker:quick-action` event
  (`components/quick-add.tsx`). Pages listen with `useQuickAction`. Clear the param with
  `clearParam` after opening.
- Tab changes animate with React `ViewTransition`, only for the `tab` transition type. Don't add
  `key` props on layout providers: it remounts the page and loses open sheets.
- The local Supabase stack sometimes stops in cloud containers. `npx supabase start` brings it
  back; if Docker itself is down, start `dockerd` first.
- Don't `pkill -f` with a pattern that also matches your own shell command (it kills the shell).
  Use a bracket trick: `pkill -f "node tests/e2e/[f]ake-openrouter"`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
