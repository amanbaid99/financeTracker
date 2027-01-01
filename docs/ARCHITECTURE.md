# Architecture

## Current shape, 1 Dec 2026

Read this first. The dated sections below it are history: they describe planners, routes and
screens that have since been removed (the hybrid engine, `allocate`, `sip-plan`, the SIP worksheet,
Your plan, Covered till salary, guides and Help). Where they disagree with this section, this
section wins.

- **Tabs:** Cards (the first page: Status, Debit, Credit, your cards), Goals (with net worth), Budget
  (with Your SIPs). The old Home page was removed (10 Dec 2026); `/today` redirects to `/cards`.
- **Goals mapping:** `lib/goal-map.ts` (`mapGoals`) runs in `readGoals`: saved `goal_allocations`
  are the owner's links (`linkedBy: "you"`), and goals without any are filled from what's left
  (`linkedBy: "auto"`). `autoAllocate` has no caller since withdrawal previews were removed (14 Dec 2026); `poolOf` and `poolsFor` are still used by `lib/goal-map.ts`. `components/goal-list.tsx`
  shows Goals and Loans to close; Choose investments calls `setGoalHoldings`.
- **Status page** (`/cards`): `components/money-board.tsx` with `components/card-face.tsx` (faces
  coloured by `lib/card-colors.ts`); `/cards/[id]` is `components/card-detail.tsx` (outstanding via
  `saveOutstanding`, milestones via `CardMilestones single`). `moneyStatus` also returns `bills`, `byCard` and `afterAll`.
- **Card spends from email:** a Gmail Apps Script (`lib/gmail-script.ts`, key from
  `lib/card-alert-key-actions.ts`) posts alert emails to `app/sync/card-alerts/route.ts`, which
  parses them (`lib/card-alerts.ts`) and calls the `ingest_card_alerts` RPC. `loadCards` adds
  `card_transactions` after `outstanding_at` to the typed outstanding (`liveOutstanding`), so
  every page that reads `card.outstanding` sees the live total. Bank alerts (Kotak) go through
  the same route: `lib/bank-alerts.ts` parses them, `ingest_bank_alerts` saves them in
  `bank_transactions`, and `loadBank` applies the ones after `settings.bank_balance_at` to the
  typed balance.
- **Laptop layout** (from 1024px): the app layout gives pages marked `page-wide` the full width
  (max 1152px) and the rest a reading width, all from the same left edge. Tabs use a main and a
  side column; detail pages use `20rem | 1fr` (`23rem` from 1280px), summary first. Where the
  phone order differs from the columns, the two column wrappers are `contents` on a phone and each
  block carries `max-lg:order-*`. A new block on Status or Goals needs an order and a column.
- **Loans on Status:** loans with `on_status` show in a Paying back card (`LoanRow` from
  `components/owe-list.tsx`). Household was removed (28 Dec 2026); money from a person (Mom, Riya) is in the Splitter (`lib/splitter*.ts`, `components/splitter-view.tsx`).
  `household_entries` stays in the database and backups only.
- **Sync on open:** `components/auto-sync.tsx` (in the app layout, only with a saved script
  link) posts to `app/sync/auto/route.ts` on open and on return to the front. `claim_sync`
  allows one sync per 15 minutes (script runs and app runs both count); `askScript` in
  `lib/sync-script.ts` calls the Gmail script, as Sync now does.
- **Phone notifications:** after saving alerts, the sync route calls `alert_notifications`
  (new rows only, marked `notified_at`) and sends Web Push (`lib/push.ts`, text from
  `lib/alert-push.ts`) to each phone in `push_subscriptions`. `public/sw.js` shows them.
  Settings turns them on per phone (`components/push-settings.tsx`).
- **Cards:** `lib/money-status.ts` (`moneyStatus`, `billDueDate`) builds Debit from unpaid card
  bills and this month's EMIs; Credit is `settings.bank_balance` (`loadBank`, `saveBankBalance` in
  `lib/bank-actions.ts`) plus open `owed_to_me` items. Typed items live in `runway_items`
  (`lib/money-item-actions.ts`); `to_pay` items join Debit. `components/money-board.tsx` is the page; `components/card-milestones.tsx`
  shows each card's milestones on `/cards/[id]` (`/cards/milestones` redirects to `/cards`); `components/bill-sheet.tsx` adds and edits bills for both.
- **Card EMIs:** `lib/card-emis.ts` (`cardEmiView`, `emisAhead`, `cardEmiRate`) works out how many
  EMIs of a card loan are billed and the principal not billed yet. `loadCards` puts that on
  `card.emisAhead`; `moneyStatus` and `unbilledSpend` take it off the outstanding.
  `components/card-emis.tsx` lists and edits them on `/cards/[id]`; `saveCardEmi` is in
  `lib/card-emi-actions.ts` (delete uses `deleteLoan`).
- **One planner.** Every goal number comes from `trackGoal` in `lib/tracker.ts`.
  - `goalRequiredSip` (`lib/goal-required-sip.ts`) is Required a month: rounded up to ₹500, minus
    what employer-paid holdings put in.
  - `lib/goal-split.ts` is the rest:
    - `goalShort`: the shortfall at the deadline at today's pace. It feeds Home's status line, each
      goal's `cover.short` and withdrawal impacts.
    - `goalNeed`: what a goal still needs, monthly or once.
    - `splitAmount`: fills goals in the Goals order up to their need. Ask's "where should ₹X go?"
      uses it.
- **Coverage** (which holding covers which goal) is the saved `goal_allocations` when any exist,
  otherwise `autoAllocate` (`lib/auto-allocate.ts`). It only decides links, never monthly amounts.
- **Budget** (`/goals/budget`, second tab, `components/simple-budget.tsx`) is the owner's sheet:
  salary, monthly lines (typed as expense, EMI, save or personal), Save and invest, Personal = the
  rest. Save and invest is split by goal (`lib/budget-goals.ts`, `budgetNeeds`), with each goal's
  **locked SIP**: the amounts set on it (`saveLines` pins, per holding or on the goal), never
  filled in by the app (`lockedSplit` in `lib/save-split.ts`). `lib/locked-sip.ts` gives each goal
  a status and, when it's well off or in the yearly review month (`reviewMonth`), a suggestion.
  Goals shows the same numbers (`goalBudgets`) and saves through `saveGoalBudget`
  (`lib/simple-budget-actions.ts`). `lib/simple-budget.ts` reads and writes it inside the budget
  sheet JSON (version 2). Saved by `saveSimpleBudget`.

## Stack

- **Next.js 16 App Router** with React 19.3, TypeScript, Tailwind CSS v4. Server components load
  data; mutations are server actions validated with zod. Read `node_modules/next/dist/docs/`
  before using a Next.js API you're unsure about: this version differs from older ones.
- **Supabase** Postgres + Auth (email code and Google), RLS on every table. Local stack via the
  Supabase CLI.
- **Python functions on Vercel** (`api/`) for reading CAS statements (`casparser`) and text from
  PDFs (`pypdfium2`).
- **OpenRouter** for optional AI, through a model router (`lib/ai/router.ts`).
- Tests: Vitest (unit, RLS integration), pytest, Playwright.

## Request flow

1. `proxy.ts` (Next 16's middleware) refreshes the Supabase session cookie on every request.
2. `app/(app)/layout.tsx` is the signed-in shell: slim header (logo, settings), page content in a
   `ViewTransition`, and the bottom tabs (`AppTabs`: Status, Goals, Budget; no + button since
   14 Dec 2026). From 1024px (`lg`) a sidebar (`components/side-nav.tsx`) replaces the header
   and tabs: an icon rail at 1024px, labels from 1280px (`xl`), with Settings. Content is up to `max-w-6xl` there; a page's `<main>`
   with the `page-wide` class uses all of it, others stay at `max-w-3xl`. Wide tabs put the summary card
   across the top and pair related sections in two columns below (grid `lg:order-*` or explicit
   rows, so phone order is kept); card pages use `components/split.tsx`.
3. Pages call loaders in `lib/data.ts` (`loadGoals`, `loadCards`, `loadOnboarding`). They're
   wrapped in React `cache`, so several components on one page share one database round trip.
   `requireUser()` redirects to `/login` when signed out and to `/consent` when the privacy policy
   version changed.
4. Each tab has a `loading.tsx` (`components/page-skeleton.tsx`) so navigation is instant, and
   `components/nav-pending.tsx` shows a strip while the next tab loads.
5. The app layout also holds the shared pieces: `ToastProvider` (`components/ui/toast.tsx`,
   `useToast()`), `NavHistory` for
   `BackLink` (`components/back-link.tsx`), and `error.tsx` boundaries. The root layout registers
   `public/sw.js` (offline page only). Form drafts use `useDraft` (`components/use-draft.tsx`).
6. Client components call server actions (`lib/actions.ts`, `lib/cards-actions.ts`,
   `lib/statement/actions.ts`, ...) and then `router.refresh()`.

## Routes

| Route                                              | What it is                                                                                                                                                |
| -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/login`, `/auth/callback`                         | Sign in (invite list checked by a database trigger), privacy consent                                                                                      |
| `/consent`                                         | Re-accept the privacy policy after `PRIVACY_VERSION` changes                                                                                              |
| `/today`                                           | Redirects to `/cards` (the old Home page was removed)                                                                                                     |
| `/goals`                                           | Goals: net worth at the top, each goal with the holdings that cover it (tap one to edit), what you own by asset, what you owe, money not linked to a goal |
| `/goals/budget`                                    | Budget tab (own tab, though under /goals): income, costs, EMIs and Your SIPs                                                                              |
| `/goals/new`                                       | New goal                                                                                                                                                  |
| `/assets`, `/assets/net-worth`, `/assets/withdraw` | Redirect to `/goals` (Net worth joined Goals; Plan a withdrawal removed, 14 Dec 2026)                                                                     |
| `/cards`                                           | The first page: Status, Debit (unpaid bills, EMIs this month), Credit (bank), your cards                                                                  |
| `/cards/spends`                                    | Spending: card spends and UPI by category, against Personal from Budget (`lib/spending.ts`); paybacks from friends (`lib/paybacks.ts`)                    |
| `/wishlist`, `/cards/household`                    | Redirect to `/cards` (removed 28 Dec 2026 to keep the app simple)                                                                                         |
| `/import`                                          | CAS statement import with a review step                                                                                                                   |
| `/settings`                                        | Theme and accent, backup, invites (admins), delete account                                                                                                |
| `/privacy`                                         | Public privacy policy                                                                                                                                     |

## Data model

All tables have `user_id` and RLS. Types are generated into `lib/supabase/database.types.ts`.

| Table                                                    | Holds                                                                                   | In code        |
| -------------------------------------------------------- | --------------------------------------------------------------------------------------- | -------------- |
| `goals`                                                  | Goal name, type, target (today's money), date, inflation; loan fields for `loan_payoff` | `GoalInput`    |
| `holdings`                                               | Investments: kind, category, name, value, monthly SIP, invested, ISIN                   | `Investment`   |
| `goal_allocations`                                       | Which holding pays for which goal, and what percent of it                               | `Link`         |
| `goal_bills`                                             | Payments a bills fund saves for: amount, next due, every N months (0 = one time)        | `Bill`         |
| `loans`, `loan_payments`                                 | Loans and each EMI marked paid (with the figures before, for Undo)                      | `lib/loans.ts` |
| `credit_cards`, `card_milestones`, `card_bills`          | Cards, spend milestones, monthly bills                                                  | `lib/cards.ts` |
| `profiles`                                               | Theme, accent, money plan amounts, AI opt-in                                            |                |
| `settings`                                               | Last CAS import, snoozed reminders, bank balance, salary payer                          |                |
| `mind_items`, `merchant_categories`, `household_entries` | Kept for old data and backups; nothing reads them (28 Dec 2026)                         |                |
| `pending_statements`                                     | CAS from email waiting for review (fund-level only)                                     |                |
| `consents`                                               | Every privacy, disclaimer and AI consent, with version                                  |                |
| `ai_requests`                                            | Time, feature, model and tier of each AI call (never content), for limits               |                |
| `allowed_emails`, `app_admins`                           | The invite list and who can manage it                                                   |                |

`income_streams`, `expenses` and `liabilities` are from the first version and the app no longer
reads them directly, but database functions (`app_snapshot`, plan revisions) still do, so they
stay. `income_entries`, `insurance_policies`, `bill_status`, `planned_expenses`, `month_bills` and
the radar tables are unused but kept (owner, 10 Dec 2026: don't drop them). Fund prices from AMFI
live in `lib/amfi-nav.ts`.

## Finance logic (pure functions)

Everything in this section is pure TypeScript with no I/O. "Today" is always passed in. Each has
unit tests in `tests/unit/`.

- **`lib/tracker.ts`**: `trackGoal(goal, investments, links, today)` turns a goal plus the share of
  each linked holding into a `TrackedGoal`: current value, blended return, inflated target,
  projection, extra SIP needed, status. `freePercent` says how much of a holding isn't on any goal
  yet. Loans use `lib/loan.ts`; bills funds use `lib/bills-fund.ts`.
- **`lib/bills-fund.ts`**: a fund for known future payments. It simulates the balance month by
  month over the next 12 months. `monthlyToCover` finds the smallest monthly amount that never
  runs short (binary search), never below the steady average for repeating bills. It also gives
  `needsToday`, `topUpNow` and the first date it would run short.
- **`lib/goal-summary.ts`**: the one-line headline and colour for each goal, and goal sort order.
- **`lib/goal-required-sip.ts`** and **`lib/goal-split.ts`**: the one planner (see Current shape).
- **Budget**: the saved sheet is read once through `loadSimpleBudget` (`lib/budget-ratio-data.ts`)
  for Budget, Goals and Spending; `lib/simple-budget.ts` works out Personal and Save and invest,
  `lib/save-split.ts` and `lib/budget-goals.ts` split it by goal.
- **Net worth**: `net_worth_history` (one row per day) is filled by database triggers on
  `holdings` and `loans`. Pages use `loadCurrentNetWorth` and don't read history (the graphs were
  removed 28 Dec 2026).
- **`lib/goal-status.ts`**: a goal's status label, its time group (`horizonGroup`: next month,
  this quarter, 6 months, a year, 1 to 5 years, 5+ years, no fixed date; bills funds by their next
  payment), the line under its name, and `gapOptions` (extra a month) for a goal that's behind.
- **Must have / Nice to have** is `goals.priority` (3 / 4), read as `niceToHave`. Emergency funds,
  loans and bills funds are always must-haves.
- **`lib/portfolio.ts`**: totals by asset class, holdings with gains where `invested` is known.
- **`lib/cards.ts`**: the current milestone period, spend in it (logged bills in the period, excluding card-loan EMIs), and pace needed. Legacy unbilled entries are not counted.
- Shared helpers: `lib/dates.ts` (IST calendar dates, EMI dates), `lib/format.ts` (₹, dates),
  `lib/categories.ts` and `lib/instruments.ts` (category labels, planning returns, kinds).

## AI

- `lib/ai/openrouter.ts` reads settings from the environment. AI is off without
  `OPENROUTER_API_KEY`, and each user must opt in (consent version `AI_CONSENT_VERSION`).
- `lib/ai/router.ts` (`AiRouter`, `sharedRouter()`): reads OpenRouter's live model list (cached 6
  hours) and key status, ranks free models, uses two different makers when answers must agree,
  rests models that fail, and falls back to cheap paid models within `AI_PAID_DAILY_USD` and
  `AI_PAID_PER_USER_DAILY` (`lib/ai/budget.ts`). Paid requests always ask for no data retention.
- The one feature that uses it: **statement categories** (`lib/statement/ai-categories.ts`),
  only for scheme names the rules in `lib/statement/categories.ts` can't place. Only public scheme
  names are sent. Ask, card features, the goal cost estimate and portfolio reviews were removed
  (28 Dec 2026).
- Tests point `OPENROUTER_BASE_URL` at `tests/e2e/fake-openrouter.mjs`.

## Statement import

1. `components/import-flow.tsx` posts the CAS PDF and password to `/api/cas_parse`
   (`api/cas_parse.py` on Vercel; `scripts/cas_dev_server.py` locally, via the
   `CAS_PARSER_DEV_URL` rewrite in `next.config.ts`). The function checks the Supabase session,
   parses in memory and never stores the file or password.
2. `lib/statement/actions.ts` `prepareImport` builds review rows (`lib/statement/review.ts`):
   match to existing holdings by ISIN or name, category, SIP, questions for the user.
3. The user reviews and confirms; `applyImport` writes the changes.

From email: the Gmail script posts CAS PDFs to `/api/cas_email` (`api/_casemail.py`, email key,
password from `CAS_PASSWORDS`), which saves the read result in `pending_statements`. Status
shows it with Review, which opens `/import?statement=<id>` and starts at step 2.

## UI building blocks

- `components/sheet.tsx`: the bottom sheet used for every form.
- `components/investment-sheet.tsx`: add or edit an investment and its goal links. Props
  `prefill`, `pickExisting` and `topUp` open it pre-filled from a suggestion.
- `components/goal-actions.tsx`, `goal-list.tsx`: the goal list; `goal-amounts-sheet.tsx`: a
  goal's amounts a month, shared by Budget and Goals.
- `components/money-board.tsx`: Status; `card-detail.tsx`, `card-milestones.tsx`,
  `card-cashback.tsx`: a card's page; `spending-view.tsx`: Spending.
- `components/ui/`: button, card, badge, input, progress (shadcn style).
- Theme: CSS tokens in `app/globals.css`; 10 accents, light and dark (`lib/theme.ts`). Accent
  changes need the `profiles_accent_check` constraint updated by a migration.
