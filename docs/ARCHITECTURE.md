# Architecture

## Current shape, 1 Dec 2026

Read this first. The dated sections below it are history: they describe planners, routes and
screens that have since been removed (the hybrid engine, `allocate`, `sip-plan`, the SIP worksheet,
Your plan, Covered till salary, guides and Help). Where they disagree with this section, this
section wins.

- **Tabs:** Cards (the first page: Status, Debit, Credit, your cards), Goals, Net worth, Budget
  (with Your SIPs). Home is off: its page sits in the private `app/(app)/_home` folder and `/today`
  redirects to `/cards`. Ask is hidden and opened from Settings.
- **Goals mapping:** `lib/goal-map.ts` (`mapGoals`) runs in `readGoals`: saved `goal_allocations`
  are the owner's links (`linkedBy: "you"`), and goals without any are filled from what's left
  (`linkedBy: "auto"`). `autoAllocate` is now only used by withdrawal previews (`lib/withdrawal-plan.ts`). `components/goal-list.tsx`
  shows Goals and Loans to close; Choose investments calls `setGoalHoldings`.
- **Status page** (`/cards`): `components/money-board.tsx` with `components/card-face.tsx` (faces
  coloured by `lib/card-colors.ts`); `/cards/[id]` is `components/card-detail.tsx` (outstanding via
  `saveOutstanding`, quarterly lounges via `lib/card-lounges.ts` and `logQuarterVisit`, milestones
  via `CardMilestones single`). `moneyStatus` also returns `bills`, `byCard` and `afterAll`.
- **Card spends from email:** a Gmail Apps Script (`lib/gmail-script.ts`, key from
  `lib/card-alert-key-actions.ts`) posts alert emails to `app/sync/card-alerts/route.ts`, which
  parses them (`lib/card-alerts.ts`) and calls the `ingest_card_alerts` RPC. `loadCards` adds
  `card_transactions` after `outstanding_at` to the typed outstanding (`liveOutstanding`), so
  every page that reads `card.outstanding` sees the live total.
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
- **Budget** (`/goals/budget`, `components/simple-budget.tsx`) is the owner's sheet: salary, fixed
  costs, EMIs (from loans), Save and invest, Personal = the rest. Save and invest lines (each
  optionally for a goal) and an equal mutual fund split of what's left. `lib/simple-budget.ts`
  reads and writes it inside the existing budget sheet JSON (version 2, `saveLines` and
  `mfFundIds`), so `savedBudgetInputs` and the emergency target still read fixed costs and EMIs
  from it. Saved by `saveSimpleBudget` (`lib/simple-budget-actions.ts`). Old SIP rows in the JSON
  are dropped on the next save.

## Goal and vehicle SIP worksheet, 23 Nov 2026

The standalone SIP screen now leads with a large editable monthly total. Each priority-ordered goal has its own total, projected coverage colour/bar and every linked monthly vehicle, including zero suggestions. Existing suitability sorting is extracted as goalFirstCandidates and reused. Goal edits resplit that goal's vehicles; vehicle edits adjust the parent goal total and redistribute the remaining capacity across unfixed goals. Dotted restore links release individual choices, while Reset amounts clears all choices. Invalid/over-budget edits remain visible and cannot be saved; their projections are neutral until corrected.

sipWorksheet composes existing funding and vehicle calculations with goal-scoped exact vehicle choices, without changing current corpus ownership or balances. Shared holdings aggregate once in the saved vehicle list with separate goal parts. Explicit goal overrides may exceed calculated need within the entered total; automatic recommendations remain capped. The existing atomic action validates/recomputes scoped choices from owner data and persists vehicleOverrides in immutable plan input JSON, plus derived vehicles in results. Reopening restores zero and positive choices. No schema changes, Budget dependency, provider actions or transaction updates. Engine version is hybrid-1.4.0.

## Standalone SIP planning, 23 Nov 2026

The active goal-first SIP workflow is independent of Budget. The route loads goals and confirmed planning inputs only. The client uses the entered monthly amount as capacity; no budget default, ceiling, warning or edit link remains. Confirmation skips loadBudget for safety_deadline plans and records budgetSource standalone, declared capacity and null budget metadata. Existing non-SIP hybrid workflows retain their previous budget validation. loadMoneyPlan preserves standalone capacity after reopening even if the saved budget has zero or lower surplus. No budget, income, holding or actual contribution records are overwritten.

Monthly essential costs are optional and independent inputs. If present, the one- and three-month safety stages apply; if omitted, the emergency goal’s existing monthly requirement is funded before dated goals. No expense amount or runway estimate is invented. Historical plans remain immutable, and goal overrides still cannot exceed the chosen total or required contribution.

## Goal-first SIP planning, 23 Nov 2026

The SIP route now uses a goal-first SimpleSipPlanner: monthly savings, essential monthly costs if no saved budget, then editable goal totals with automatic vehicle splits. Existing models, mapping, funding maths and atomic confirmation are reused. safety_deadline is an explicit versioned allocation mode: first reach one month and then three months of emergency runway from accessible recorded cash/liquid/overnight holdings, capped by user targets; then fill requirements by next bill date or goal deadline. Combined safety/bills ownership is counted once. Safety requirements can accelerate this month's reserve building. Goal edits consume capacity before automatic allocation and show a warning. Recalculate after confirmed emergency balance updates rather than assuming planned SIPs happened.

Suitable linked vehicles split each goal amount using as many ₹1,000 minimum slots as fit; smaller amounts remain in one vehicle and integer remainders are deterministic. Safety and lifestyle pools stay separate. Existing products are preferred; broad classes are used when none suits. Only the monthly SIP workflow uses this mode; older hybrid workflows and historical plan snapshots remain readable. Confirmation rechecks costs/capacity from the saved budget, or requires explicit manual essential costs, and stores mode, costs, overrides and vehicle/goal breakdown in existing immutable plan JSON. No schema changes or actual contribution/holding updates. Legacy holding minimums are not silently carried into the new goal-first recommendation; only Save confirms the replacement.

## Live SIP holding choices, 23 Nov 2026

Explicit holding edits are exact monthly choices, including zero. The remaining monthly capacity is recalculated using the existing hybrid engine and vehicle picker; edited holdings are excluded from automatic contribution destinations without removing their existing goal coverage. Confirmation stores only explicit choices with exactHoldings and the full monthly limit in immutable plan inputs. Legacy minimum-only plans retain their existing semantics. Reset clears choices; overcommitted plans cannot be saved. No holdings, provider SIPs or actual contributions are changed.

## Editable SIP capacity without mandatory budget setup, 23 Nov 2026

SimpleSipPlanner now leads with an editable How much can you invest each month? field. A missing saved budget is distinct from a budget with zero surplus. Without a saved budget, users explicitly enter available monthly savings after expenses/EMIs; changing the amount refreshes suggestions and each destination stays editable. Before an amount is entered, the planner shows an input prompt rather than a wall of zero recommendations. A saved budget supplies the default and remains an enforced ceiling.

Confirmation accepts manualSavings only without a saved budget, records budgetSource/declaredMonthlySavings in the immutable plan inputs and flags that income/costs are not budget-verified. It never invents income or updates budgets/holdings. The shared capacity resolver preserves that confirmed assumption when Goals and the SIP editor reopen, so it does not collapse to zero on reload. Recorded contributions remain separate. Tests distinguish missing versus zero budgets, reject manual bypass of a known budget and exercise actual loaders on reload. No schema changes.


## One emergency and sinking goal, 23 Nov 2026

Supports one bills_fund goal with emergencyReserve and emergencyReserveDate in existing planning_settings. No competing goal type or new tables. Bills keep their amounts, cycles and due dates. The shared corpus is counted once; scheduled bills use only the balance above the reserve. Monthly funding builds a missing reserve by the earlier of its original deadline and 12 months, alongside bill funding. Reserve assumptions exclude projected investment returns. The existing goal editor preserves and edits both reserve fields, and saving includes the reserve in the stored target.

Withdrawal previews protect the reserve when the combined goal is selected, unless Use the emergency reserve too is explicitly selected. Home still derives emergency coverage from the combined goal, capped at the reserve target. A parameterized owner-requested maintenance script atomically keeps the sinking goal ID, groups ownership shares by holding, reassigns any bills, preserves the emergency deadline, then removes the redundant emergency goal. Immutable plan history, holding balances and provider SIPs remain unchanged. A private pre-merge backup is outside the repository.


## SIP capacity uses the saved guided budget, 23 Nov 2026

Fixed loadBudget ignoring current standalone guided budgets, which made SIP capacity fall back to old income/expense records and show zero or incorrect savings. savedBudgetInputs reads the same versioned/legacy budget format as Budget, includes its personal spending, counts included loan rows once, respects excluded loans and no-salary plans, and excludes planned investments from expenses. The same loader feeds the SIP page and server confirmation. Read failures now surface instead of silently switching financial sources. Saved investment plans remain frozen until explicitly reconfirmed; no income records, holdings or loans are overwritten. Client calculation and connection errors now remain visible with a reload action and entered amounts retained. Regression tests cover the actual data loader and confirmation boundary with empty old income records.


## One monthly planning flow, 23 Nov 2026

Your monthly SIPs uses hybridPlan/hybridVehicles, exactly as confirmation and goal projections do. Removed the separate step-allocation engine and automatic ₹500 per goal. Zero savings means zero new contributions. Both UI and server reject monthly totals above available savings; capacity is never inflated to fit a proposed plan. Budget is the source of available money, not URL parameters.

Goals no longer has a mapping/tidy approval inbox. Covered by remains inside each goal with an optional manual Change what covers this goal sheet. Normal planning preserves current mappings and fills free suitable ownership; no automatic refresh that trims confirmed shares. Emergency/essential vehicles remain separate from lifestyle vehicles. Removed mergeMapping's newest-choice-wins shrinking. save_goal_coverage is an authenticated invoker RPC using existing owner RLS and 100% trigger, locking the owner's profile, goals and holdings in the same order as confirmation. It edits one goal in a transaction, preserves all other goals and rolls back failure. No new tables or financial data changes on deployment.

Your plan is a compact read-only confirmed vehicle list with one Edit plan entry point to Your monthly SIPs. Goal math and frozen prior plans are secondary disclosures. Recommendations, confirmed plans and actual provider contributions remain separate. Existing investments and transactions are unchanged.


How the code fits together. Rules and conventions are in [AGENTS.md](../AGENTS.md); product
decisions are in [DECISIONS.md](DECISIONS.md).




## Hybrid goal allocation engine, 22 Nov 2026

Hybrid is the default in the existing SIP planner, Your plan, goal summaries and local Ask amount calculations. funding-math shares effective annual-to-monthly conversion and end-of-month contributions with tracker. hybrid-engine uses decimal.js-light with integer INR outputs, deterministic capped water filling, essential minimums then essential needs, flexible minimums then weighted remaining needs. Policy contains priority 3/2/1, urgency 1.5/1.25/1, return defaults, a 10% of monthly capacity At Risk threshold, 45-day stale valuation checks and a visible 12-month undated emergency build period. Missing risk uses balanced long-term defaults. User assumptions remain intact and are flagged when optimistic. Expired/current-month goals report immediate cash needs, not an invented monthly requirement. The existing bills schedule supplies dates to hybridBillsForecast; it checks first-cycle cash gaps and later month-end contributions without assuming returns. Scheduled loan EMIs reduce foreclosure targets through the existing loan model and are counted once in expenses.

hybrid-mapping reuses proportional goal_allocations. Confirmed ownership is unchanged until approval. Normal mapping preserves pinned shares; an explicit reviewed refresh can trim excess projected coverage and propose reusing the released share. Essentials first choose a suitable dedicated held vehicle; flexible goals cannot take that holding's spare share. Two-decimal percentages are validated against 100% totals. Locked/pledged/restricted assets and valuation uncertainty are visible. Units and live NAV feeds are not required; CAS/manual balances remain the valuation workflow. Undated ordinary goals do not get an invented date or automatic coverage, though explicit monthly preferences are supported.

Goal planning_settings holds target basis, priority, essential/flexible category, minimum monthly amount, contribution return and completion. holdings.planning_details holds availability, access date and valuation date, separate from updated_at. No existing amounts or assumptions are backfilled or overwritten. Goal forms and holding forms expose these under secondary preferences. Completing a goal releases its mapping; deleting already cascades mappings without deleting holdings.

allocation_plans is append-only under owner RLS. Each confirmation recomputes server-side, verifies budget and source revision, then atomically saves profile preferences, validated percentage ownership and a timestamped input/result snapshot with engine version, policy, manual overrides and vehicle recommendations. Historical results and vehicles are frozen, not recomputed under newer rules. Source revisions cover goals, holdings, budget, recurring income/expenses, loans/payments, bills and risk. New data produces a recommendation and stale-plan banner; confirmation stays explicit. Old save entry points cannot bypass history. Ask and extra-money previews do not directly modify confirmed plans. No actual contributions or balances are changed by recommendations or plan confirmation.

UI reuses existing routes and vehicle rows. Available/required savings lead; vehicle amounts remain primary. Goal calculations, manual overrides, policy, ownership and recent historical plans sit in disclosures. Essential order includes bills; flexible order uses weights. Provider setup and actual investment updates remain separate. One-time existing-savings inputs are capped by unallocated recorded liquidity; the extra-money tool separately previews hypothetical new cash, which must be recorded before being treated as actual holdings.

Applied migrations: 20261122161904_hybrid_goal_allocation and 20261122163637_hybrid_risk_revision. Generated Supabase types refreshed. The CLI migration generator was attempted but its telemetry path was read-only, so committed filenames match hosted migration versions instead. RLS and atomic rollback/history behavior are tested using real PostgreSQL in PGlite. No hosted financial records were used for write tests.

## Remove retired category minimums, 22 Nov 2026

The owner requested removal of all Previous category minimum inputs. Only named holding inputs remain. Preference parsing and reservation calculations discard old type keys, so these amounts do not silently consume the budget. Saving writes only holding keys to the existing preference column. No change to recorded SIPs or holdings.

## Named holding minimums and separate essentials, 22 Nov 2026

Monthly minimum inputs list every named holding rather than only types. Store owner-held `inv:<holding ID>` keys in the existing plan preference JSON. Server validation checks ownership against loaded holdings. That holding’s current SIP counts once; reserve only the shortfall before goal recommendations. Add the reservation to its provider setup instruction. No automatic financial-record edits. Legacy type minimums remain editable and count named reservations toward their totals, avoiding double reservation. Deleted holding preferences are omitted when editing.

Pooled SIP recommendations reserve suitable essential holdings first, preferring their linked vehicle. Other goals cannot reuse those holdings. Near-term lifestyle contributions prefer an available bank account, then another suitable liquid fund. Missing essential and other vehicles have separate placeholder keys, including lump-sum setup steps. Existing recorded SIPs are not silently moved. No schema migration is needed.

## Separate SIP purposes and quieter Home, 22 Nov 2026

Home leads with net worth, followed by status, the aggregate card logging nudge, useful actions and focus goals. The upcoming EMI card is removed. Existing preferences to omit payment lists and plan steps remain intact.

Monthly recommendations show Safety & essentials (emergency, bills, loan payoff), Lifestyle goals (other goals under five years or undated) and Long-term goals (five years or retirement). The same held vehicle can appear in multiple purposes. Display totals conserve the original contributions; provider setup remains one instruction per holding. Custom or unmapped contributions remain visible separately. Your plan shows purpose amounts beneath shared vehicles without a goal breakdown accordion.

Withdrawal previews use the selected goal before unassigned money. Other-goal permission cannot consume emergency or bill reserves unless that protected goal is explicitly selected. Additional protected-goal shortfalls are flagged. No financial records or mandates change automatically.

## Home setup cues and next actions, 21 Nov 2026

home-cues groups unfinished funding needs through the same categoryForHorizon and pooled splitForGoal suitability rules used by SIP planning. homeNextUp interleaves one setup cue with routine updates without dropping items. Home passes the merged list into UpdatesDue compact mode, which supports three rows and expansion. Existing snooze keys use category-stable vehicle prefixes. Net worth validates the category query against a four-category allowlist and passes it through PortfolioOverview/PortfolioHoldings to InvestmentSheet as a non-plan prefill. No new server action or database schema is required.

## Monthly minimums and fewer details, 21 Nov 2026

sip-minimums validates held-kind preferences, computes additional reservations above current contributions and wraps planMoney with the remaining budget. MoneyPlan carries the reserved amount and preferences; investment-plan displays custom type rows and recommendations without counting running contributions twice. A cached owner-scoped loader reads preferences separately from app_snapshot; no snapshot function replacement is needed. saveSipPlan validates input, held kinds and budget capacity before one owner-filtered profiles update. The JSONB profile column inherits existing owner-only RLS and adds an object/size constraint. Legacy plan removal clears preferences. Simplify hints now prioritise bank-account review and cap the list at three.

## Vehicle-first planning and withdrawal previews, 21 Nov 2026

sip-plan adds a pooled strategy without changing legacy strategies. investment-plan builds monthly vehicle rows from current contributions plus pooled additions; investment-vehicles renders goal coverage and dates. BudgetSipPlanner and MoneyPlanCard share these rows. withdrawal-plan runs autoAllocate before and after a simulated deduction, with eligibility filtering and reserve-aware slices; it never writes. /assets/withdraw loads owner data through loadGoals and renders WithdrawalPlanner locally. Ask detects amount-based withdrawal intent, renders coded deterministic results and exposes the preview link, without routing the withdrawal answer through a model. codeAskText strips known user names and identifiers from subsequent provider-bound history.

## Focused actions and editable spending, 21 Nov 2026

CardList owns the Cards header and visible milestone rows with expanded audit details. PlanView renders MoneyPlanCard in concise full mode, followed by folded allocation details. QuickAdd routes SIP planning to /goals/sip, whose server loader uses a saved budget only as a reviewable initial amount. OweList wraps each active loan row in LoanManagement; updates use an allowlisted Net worth return destination. BudgetExperience materialises a combined future target when Personal spending changes and validates exact requested spending and existing target gaps before save. The salary route redirects to Budget; old data and calculation helpers remain available without a salary-coverage UI.

## Goals and Budget presentation simplification

GoalsOverview mounts MoneyPlanCard in form-only mode so quick actions and strategy synchronisation remain functional, without duplicating the plan summary. It exposes one form trigger for new plans and retains the existing Your plan navigation for saved plans. GoalList groups ordered unfinished goals into focus/rest and reached goals into Covered; expanded math uses the existing details state. BudgetExperience keeps existing save/reset actions but moves maintenance controls into an options sheet and renders static total rows unless a real item breakdown exists. useDayRefresh is shared by GoalsOverview and UpdatesDue to retain wake/midnight behaviour without redundant reminder UI. Loaders and financial models are unchanged.

## Compact Home presentation

HomeBalance is a server-rendered summary with signed net worth, asset/loan totals and two distinct navigation areas: holdings and extra money. HomeOverview retains focusGoals/nextMilestone selectors but renders shorter goal rows and a single linked milestone, omitting empty milestone cards. UpdatesDue accepts optional compact styling for Home only; snooze handling and daily refresh are unchanged. Existing data loaders and financial functions are reused without new queries or mutations.

## Independent loan management

OweList keeps active loans and folded closed history and mounts LoanManagement for either, without requiring a goal link. manageLoan validates confirmation, authenticates via requireUser, applies owner/id filters, confirms zero balances on closure or checks linked goals before deleting, and refreshes the app layout. Existing RLS, loan-payment cascades and net-worth snapshot triggers apply; no migration. readBudgetSheet removes inactive linked EMI rows from standalone budgets while preserving the no-auto-insertion policy. QuickAdd and Home route to /goals?do=extra; Goals mounts ExtraMoney for both populated and empty goal lists.

## Budget SIP handoff

budgetSipHref and parseSipMonthly validate the explicit query handoff. BudgetGuide optionally saves its budget before navigating to /goals/sip; BudgetExperience exposes the same entry on saved budgets. The server loads owner-scoped planning data; BudgetSipPlanner previews planMoney with the selected monthly total and existing one-time amount. No write occurs during navigation or input changes. Explicit Save SIP plan uses existing authenticated savePlan and opens /goals/plan. The standalone budget flag remains unchanged, so future budget edits do not automatically alter the saved SIP plan.

## Personal estimate option removed, 19 Nov 2026

Removed the Help me estimate calculator from guided setup and monthly editing at the owner's request. The optional manual Personal spending field and standard recommendation remain. No budget amounts or stored records are changed.

## Paired guided expense inputs

guideCosts filters deferred everyday categories from candidate costs while preserving loan-linked commitments. BudgetGuide groups remaining known-missing essential prompts into pairs and stores answers as stable-ID draft rows as they are typed. The later custom-cost and Personal calculator steps remain separate. Navigating backward retains paired amounts; clearing an answer removes only its own draft row. No database or action changes are needed.

## Personal spending estimation

lib/personal-budget.ts validates integer routine estimates, recognises recurring personal transport excluding loan rows, derives named personal minima and groups view rows without writing. PersonalBudgetCalculator is shared by BudgetGuide and BudgetExperience quick edits. Its callback updates the preferred personal total or combined future target respectively, before explicit Save. recommendBudget treats confirmed personal rows as included within the envelope and composes the remainder through existing budget rules. The guide no longer asks for transport as a separate Essential. Optional personalGrouping metadata in the existing JSON document preserves explicit bucket choices after the initial grouping. No external AI or database schema change is needed.

## Combined budget target

budgetRulesSchema optionally accepts future, an aggregate target taking precedence over legacy savings/investing targets. applyBudgetRules counts existing rows in both categories once and creates only the missing combined allocation; budgetRuleGaps compares their combined named amounts. Legacy documents remain valid. BudgetExperience maps both categories to one visible future bucket and edits only the aggregate target. BudgetGuide has income, known costs, missing monthly essentials, optional spending preference and review; annual/buffer state and questions are removed. composeGuidedBudget stores one fixed aggregate rule in the existing standalone JSON document, without a schema migration or goal linkage.

## Guided budget experience

BudgetExperience is the live Budget client entry. It displays a clean setup entry or four collapsed totals, owns optional quick-edit/reset sheets and swaps to BudgetGuide for conversational creation. lib/budget-guide.ts builds cost candidates from existing expense sources only, recommends local amounts, and composes a standalone version-2 document. BudgetGuide isolates answers until the final authenticated saveBudgetSheet action; no intermediate or cancel writes occur. Optional standalone on budgetSheetSchema uses the existing owner-scoped JSON table. readBudgetSheet skips automatic EMI insertion for standalone plans, and loadSavedSheet excludes them from existing goal/runway budget inputs. Confirmed loan identities/exclusions still receive server ownership validation. Annual provision rows count within Savings targets. The former manual BudgetSheet and ratio helpers remain archived for compatibility; they are not the active page UI.

## Budget target rules

Optional rules in version-2 JSON store savings/investing basis and value. applyBudgetRules removes and rebuilds reserved derived rows, counts existing category items toward targets, and materialises remaining personal free spending. It is pure and idempotent. BudgetTargets previews and confirms rule changes into the local draft; Save remains persistence. budgetRuleGaps exposes named items exceeding targets and prevents server saves. Server saves and loadSavedSheet normalise derived amounts, preserving existing owner/loan checks. addScheduledEmis normalises again after active loan changes. Old manual documents have no rules and remain unchanged. This supersedes the remainder-proposal and archived assisted wizard descriptions below.

## Current single-sheet budget and remainder

The latest single-sheet budget supersedes the assisted wizard described below. BudgetRemainder owns an isolated editable proposal, keyed to the current draft so stale amounts cannot be accepted after another edit. suggestRemainingAllocation uses category amounts and largest-remainder rounding; assistedBudget validates and composes accepted additions. Explicit Save persists the draft through the existing action. Recorded costs, loan EMIs and SIPs fill fresh drafts; saved sheets feed loadBudget for the goal plan and salary coverage. The records route redirects to Budget.

## Current overview

The signed-in entry is `/today` (Home). It reads cached owner-scoped goals, cards, loans and recorded balances. `lib/home.ts` selects three unfinished goals and the next unfinished milestone without side effects. Portfolio accepts CAS imports and manual current-balance updates. Radar UI and price-refresh actions are removed; stored data and pure research libraries remain archived. No active route depends on broker tokens.

## Manual budget sheet

`lib/budget-sheet.ts` validates version-2 row documents and derives amount/percentage values from the last-edited basis. `BudgetSheet` groups rows into Expenses, Savings and Investments with per-section totals. Amounts/percentages remain directly editable; typed add/edit sheets handle names, categories and removal. Panel changes update the draft, and explicit Save budget persists it. `saveBudgetSheet` validates ownership of loan-linked rows and upserts the signed-in user's existing `budget_ratio_plans` JSON document. Active EMIs are merged once as fixed expenses on read; deleted row IDs are excluded until restored. Saved version-1 allocations flatten into rows for review, avoiding duplicate debt. Reading never writes or rewrites existing records. The former ratio calculation helpers remain only for compatibility and tests. Recorded income/cost tools are at `/goals/budget/records`.

## Assisted budget setup

`lib/budget-assist.ts` builds reviewable known-item candidates, carries loan exclusions, proposes extra allocations from the actual remainder and composes the final version-2 sheet. IDs preserve imported-cost and assisted-row identity across repeated use. `BudgetAssistant` holds its own local draft and offers Known costs, Anything else and Review. Only final Save calls the existing authenticated `saveBudgetSheet`; it then updates the manual sheet's saved/draft state. Cancellation and failed saves do not alter the manual draft. Known SIPs and compact goal context come from existing owner-scoped loaders; no external AI or new schema is involved. Allocation cards use unique React IDs because the assistant preview and manual sheet can render together.

## Budget reset

`resetBudgetSheet` requires an explicit confirmation literal, authenticates the owner and deletes only that user's budget JSON row. The confirmation sheet previews the defaults and destructive effect. After success, the client resets saved/draft state to normal recorded-income/active-EMI defaults and refreshes the route. Failure leaves current draft state intact. No loan, holding, income or goal record is deleted, and no reset is run from the workspace.

## Budget allocation review

`lib/budget-insights.ts` derives category totals and deterministic, balanced explanations from the current sheet and a compact owner-scoped goal summary. `BudgetAllocation` renders the bar, legend and two short notes, with an optional third. Goal comparison is overall monthly capacity, not goal assignment. Calculations stay local to the draft; no AI call, save or allocation mutation occurs. Invalid and early drafts receive neutral guidance, and over-budget plans never receive an overall healthy verdict.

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
   `ViewTransition`, and the bottom tabs (`AppTabs`: Status, Goals, Net worth, Budget, with the
   floating + (`QuickAdd`)). From 1024px (`lg`) a sidebar (`components/side-nav.tsx`) replaces
   the header, tabs and floating +: an icon rail at 1024px, labels from 1280px (`xl`), with an
   "Add or update" button and Settings. Content is up to `max-w-6xl` there; a page's `<main>`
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
   `useToast()`), `TourProvider` (`components/tour.tsx`, `useTour()`), `NavHistory` for
   `BackLink` (`components/back-link.tsx`), and `error.tsx` boundaries. The root layout registers
   `public/sw.js` (offline page only). Form drafts use `useDraft` (`components/use-draft.tsx`).
6. Client components call server actions (`lib/actions.ts`, `lib/cards-actions.ts`,
   `lib/statement/actions.ts`, `lib/ask/actions.ts`, ...) and then `router.refresh()`.

## Routes

| Route                       | What it is                                                             |
| --------------------------- | ---------------------------------------------------------------------- |
| `/login`, `/auth/callback`  | Sign in (invite list checked by a database trigger), privacy consent   |
| `/consent`                  | Re-accept the privacy policy after `PRIVACY_VERSION` changes           |
| `/today` | Redirects to `/cards` (Home is off; its page is in `app/(app)/_home`) |
| `/goals` | Goals: each goal's progress and the holdings that cover it |
| `/goals/budget` | Budget tab (own tab, though under /goals): income, costs, EMIs and Your SIPs |
| `/goals/new` | New goal |
| `/assets`                   | Net worth tab: net worth today, what you owe (loans), what you own (total, allocation, holdings) |
| `/assets/net-worth`         | Net worth, what you own and what you owe over time, by asset class and by loan |
| `/cards` | The first page: Status, Debit (unpaid bills, EMIs this month), Credit (bank), your cards |
| `/ask`                      | Private Q&A about your own numbers (AI, opt-in), linked from Settings  |
| `/import`                   | CAS statement import with a review step                                |
| `/settings`                 | Theme and accent, Ask, invites (admins), delete account                |
| `/privacy`                  | Public privacy policy                                                  |

## Data model

All tables have `user_id` and RLS. Types are generated into `lib/supabase/database.types.ts`.

| Table                                           | Holds                                                                                   | In code        |
| ----------------------------------------------- | --------------------------------------------------------------------------------------- | -------------- |
| `goals`                                         | Goal name, type, target (today's money), date, inflation; loan fields for `loan_payoff` | `GoalInput`    |
| `holdings`                                      | Investments: kind, category, name, value, monthly SIP, invested, ISIN                   | `Investment`   |
| `goal_allocations`                              | Which holding pays for which goal, and what percent of it                               | `Link`         |
| `goal_bills`                                    | Payments a bills fund saves for: amount, next due, every N months (0 = one time)        | `Bill`         |
| `loans`, `loan_payments` | Loans and each EMI marked paid (with the figures before, for Undo) | `lib/loans.ts` |
| `credit_cards`, `card_milestones`, `card_bills` | Cards, spend milestones, monthly bills                                                  | `lib/cards.ts` |
| `profiles`                                      | Theme, accent, money plan amounts, AI opt-in                                            |                |
| `settings`                                      | Last CAS import, snoozed reminders (guide columns are unused)                           |                |
| `consents`                                      | Every privacy, disclaimer and AI consent, with version                                  |                |
| `ai_requests`                                   | Time, feature, model and tier of each AI call (never content), for limits               |                |
| `allowed_emails`, `app_admins`                  | The invite list and who can manage it                                                   |                |

Some tables from the first version (`income_streams`, `income_entries`, `expenses`,
`liabilities`, `insurance_policies`, `bill_status`, `planned_expenses`, `month_bills`) are no longer
read by the app. Leave them alone unless the owner asks to drop them.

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
- **`lib/budget.ts`**: free to invest = income − costs − EMIs − SIPs, and the savings rate.
- **Net worth**: `net_worth_history` (one row per day) is filled by database triggers on
  `holdings` and `loans`. The retained archive loader `loadNetWorth` reads it and adds a point for today; active Home and Portfolio use `loadCurrentNetWorth` without reading history;
  `components/net-worth-card.tsx` draws it as a small SVG chart (no chart library).
- **`lib/ask/amount.ts`**: finds "where should ₹X go?" questions, splits the amount with
  `splitAmount` (codes only), and checks the reply's figures against the facts.
- **`lib/goal-status.ts`**: a goal's status label, its time group (`horizonGroup`: next month,
  this quarter, 6 months, a year, 1 to 5 years, 5+ years, no fixed date; bills funds by their next
  payment), the line under its name, and `gapOptions` (extra a month) for a goal that's behind.
- **Must have / Nice to have** is `goals.priority` (3 / 4), read as `niceToHave`. Emergency funds,
  loans and bills funds are always must-haves.
- **`lib/portfolio.ts`**: totals by asset class, holdings with gains where `invested` is known.
- **`lib/cards.ts`**: the current milestone period, spend in it (logged bills in the period, excluding card-loan EMIs), and pace needed. Legacy unbilled entries are not counted.
  **`lib/card-advisor.ts`** says which card to use next from milestones and deadlines.
- Shared helpers: `lib/dates.ts` (IST calendar dates, EMI dates), `lib/format.ts` (₹, dates),
  `lib/categories.ts` and `lib/instruments.ts` (category labels, planning returns, kinds).

## AI

- `lib/ai/openrouter.ts` reads settings from the environment. AI is off without
  `OPENROUTER_API_KEY`, and each user must opt in (consent version `AI_CONSENT_VERSION`).
- `lib/ai/router.ts` (`AiRouter`, `sharedRouter()`): reads OpenRouter's live model list (cached 6
  hours) and key status, ranks free models, uses two different makers when answers must agree,
  rests models that fail, and falls back to cheap paid models within `AI_PAID_DAILY_USD` and
  `AI_PAID_PER_USER_DAILY` (`lib/ai/budget.ts`). Paid requests always ask for no data retention.
- Features that use it:
  - **Ask** (`lib/ask/`): `buildAskContext` sends rounded numbers with names replaced by codes;
    `restoreNames` puts the user's names back into the reply.
  - **Card features** (`lib/card-extract.ts`, `components/card-features.tsx`): text from a pasted
    description or a PDF (`/api/pdf_text`), masked, read twice by different models; a fact is
    "confirmed" only if both agree and the amount or words appear in the source. The user checks
    each fact before saving.
  - **Statement categories** (`lib/statement/ai-categories.ts`): only for scheme names the rules
    in `lib/statement/categories.ts` can't place. Only public scheme names are sent.
- Tests point `OPENROUTER_BASE_URL` at `tests/e2e/fake-openrouter.mjs`.

## Portfolio reviews

`lib/portfolio-review/checks.ts` computes findings and material-change thresholds. `service.ts` queues a revision in `portfolio_reviews`, then uses Next `after` for an uncached post-save read and optional AI prioritisation. `actions.ts` handles the separate opt-in and manual retries. Holding saves, deletions, value updates and confirmed CAS imports schedule checks. The Portfolio card polls while a review runs. AI only returns an ordering of known finding codes, checked before storage; failures retain deterministic checks. Apply migration `20261114000000_portfolio_reviews.sql` before enabling the feature. Existing holdings saves remain available if review storage is absent.

## Statement import

1. `components/import-flow.tsx` posts the CAS PDF and password to `/api/cas_parse`
   (`api/cas_parse.py` on Vercel; `scripts/cas_dev_server.py` locally, via the
   `CAS_PARSER_DEV_URL` rewrite in `next.config.ts`). The function checks the Supabase session,
   parses in memory and never stores the file or password.
2. `lib/statement/actions.ts` `prepareImport` builds review rows (`lib/statement/review.ts`):
   match to existing holdings by ISIN or name, category, SIP, questions for the user.
3. The user reviews and confirms; `applyImport` writes the changes.

## UI building blocks

- `components/sheet.tsx`: the bottom sheet used for every form.
- `components/investment-sheet.tsx`: add or edit an investment and its goal links. Props
  `prefill`, `pickExisting` and `topUp` open it pre-filled from a suggestion.
- `components/goal-details.tsx`, `goal-actions.tsx`, `goal-list.tsx`: goal page and list.
- `components/money-plan.tsx`: the money plan card ("SIPs to start" and "By goal").
- `components/card-list.tsx`, `card-advisor.tsx`, `card-features.tsx`: the Cards tab.
- `components/guides.tsx`: first-visit guides and "What's new" (data in `lib/guides.ts`).
- `components/ui/`: button, card, badge, input, progress (shadcn style).
- Theme: CSS tokens in `app/globals.css`; 10 accents, light and dark (`lib/theme.ts`). Accent
  changes need the `profiles_accent_check` constraint updated by a migration.

## Personal Investment Radar

/radar, /radar/[id] and /radar/setup use lib/radar/data.ts and authenticated server actions. Dedicated radar_access entitlement plus RLS restrict the feature to the owner. lib/radar/indmoney.ts is a fixed-host read-only market adapter; analysis.ts computes deterministic provisional indicators. Watchlists do not feed holdings or net worth. Immutable snapshots retain inputs, source and engine hash. Full balanced scoring, schedules, Telegram and backtesting are pending verification and implementation; no buying score is fabricated from prices alone.


## Gold paper research, 17 Nov 2026

lib/radar/gold-model.ts validates dated NAV/INR Gold benchmark evidence and evaluates explicit paper guardrails. It never enables production recommendations. Optional GoldSources belong to immutable ETF evidence, with no new database table. No current adapter populates them. Research derives readiness from the saved snapshot; paper calculations use the existing candle payload. lib/radar/paper-replay.ts compares model, monthly, immediate and simple-dip policies using next-open execution and actual signal availability. See investment-radar/DATA_REQUIREMENTS.md for the unconnected sources and uncompleted validation work.


## Secondary NAV history

lib/radar/etf-evidence.ts fetches official NAV and INDstocks depth concurrently. Once official same-session NAV is available, lib/radar/nav-history.ts requests the matching public MFapi scheme code, validates identity and reconciles the latest NAV. Separate EtfEvidence.navHistory data records provenance, dates and explicit unverified publication/adjustment status. A failure preserves the other evidence and never silently fills gaps. components/radar-nav-history.tsx draws an optional, labelled NAV chart. GoldSources stays unpopulated until model-grade publication and benchmark evidence is available. No schema change or automatic user-record rewrite is required.


## History alignment and depth diagnostics

lib/radar/history-alignment.ts compares ordered source dates and retains separate price-only, NAV-only and outside-window differences. It is derived from snapshots without rewriting hosted user data or inferring missing values. The expanded NAV history shows the audit. INDstocks depth now uses GET /market/quotes/mkt. Typed errors map to safe source diagnostics stored in optional EtfEvidence.depthStatus; legacy snapshots remain valid. Actual market timestamps are still not verified by the REST contract.


## Multi-asset source routing

collectMarketEvidence is shared by stocks and ETFs; stock snapshots retain analysis.market without requesting NAV. needsEtfEvidence uses derived instrument kind, so unsupported ETFs still receive available ETF data instead of being treated as stock fundamentals. Their analysis asset is other_etf and classification stays blocked. classificationLabel keeps legacy storage tags out of UI model labels. Manual entry guards also require a verified classification; a legacy equity tag cannot bypass ETF checks. No schema migration or live recommendation model is added by these routing changes.


## Optional stock financial-source adapter

lib/radar/stock-financials.ts supplies the fixed-host IndianFinancialProvider, strict ticker mapping, report parser and 24-hour reuse guard. The server-only data loader reads INDIANAPI_KEY without exporting it to clients. A verified stock refresh gathers depth and financials concurrently after price ingestion; errors remain independent. BSE mapping uses one same-ISIN NSE counterpart from the instrument master. Only the public canonical symbol is sent. Large raw profiles, analyst views, recommendations and news are discarded. Normalised annual/balance/cash-flow tables and source provenance live in optional analysis.financials; known errors live in analysis.financialsError. Both enter the snapshot input hash. Original retrieval times are retained on reuse.

components/radar-stock-financials.tsx shows folded report coverage, not unverified-unit monetary figures. Fiscal period ends are never treated as filing/publication timestamps. All model-readiness, units, currency, consolidation and independent ISIN verification flags stay false. The adapter does not unlock stock scoring, change ETF models, read broker accounts or place orders.
