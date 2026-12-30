# Status

## Open: card spends from email (paused 5 Dec 2026)

Next to build, in this order:

1. **Payments and refunds.** Read "payment received" and "refund / reversal" alerts and take them
   off the outstanding, so it never needs typing again after paying. `card_transactions.kind`
   already allows `credit` and `liveOutstanding` already subtracts credits; only the patterns in
   `lib/card-alerts.ts` are missing. Needs one real sample of each per bank (SBI Card, HDFC, HSBC,
   ICICI): ask the owner to move one to the inbox and read it with the Gmail connector (it can't
   see Trash).
2. **Bill emails become a bill.** Done 26 Dec 2026 for SBI Card, saved on their own (owner);
   see below. HDFC, HSBC and ICICI statements need one real sample each.
3. **Spends by category** (optional). Merchants are saved; fixed rules could show this month's
   spend by category on each card page.

Owner setup (done 10 Dec 2026): new Gmail script copied and redeployed, ICICI filter added, SBI
outstanding retyped, Sync now tested with the ICICI spend.

Known limits: if a bank changes its alert wording, spends stop silently (Settings shows the
latest spend, which is the only hint). HDFC's `alerts@` sender also sends non-card alerts; they
are skipped. Spends that only come by SMS are not tracked.

## Open: ideas to build (owner's list, 5 Dec 2026)

From a review of the whole app. Not started unless marked. Suggested order: payments from email, due-date reminders, net worth change.

Top picks

1. **Fund values from prices.** Done 5 Dec 2026 (see below). Later, if the owner wants: run it
   nightly on its own (would be a second exception to confirm-before-save).
2. **Card payments and refunds from email.** See "card spends from email" above, item 1.
3. **Due-date reminders.** Web push to the installed app 3 days before each card's due date and
   on the day.
4. **Warn when spends stop.** Done 5 Dec 2026 (see below).
5. **"Up ₹X since last month" on Net worth.** Done 10 Dec 2026 (see below).
6. **Auto CAS and investment reader** (owner, 10 Dec 2026). Phase 1 done 19 Dec 2026: CAS
   statements from email wait on Status for review (see below). Next: fill fund values from
   AMFI prices every night, then units from INDmoney "Units allotted" and registrar
   redemption emails. Both save without a tap, so they need the owner's OK as an exception.
7. **Notifications for card and bank updates** (owner, 10 Dec 2026). Done 24 Dec 2026 (see
   below). Due-date reminders (3) can reuse the same web push.

Status and cards

- Statement emails become a bill (above, item 2): SBI done, others need a sample.
- When marking a bill paid, an optional "Also take ₹X off the bank balance?". Done 10 Dec 2026
  (see below).

Goals and Budget

- One tap to fix the monthly gap: opens Budget with Save and invest raised by the gap and
  Personal lowered; owner presses Save.
- Loan prepayment check. Done 10 Dec 2026 (see below).
- Card spends by category (fixed rules) beside Personal: plan against actual.

Once a month

- A "close the month" checklist: bank balance, bills marked, loan balance, CAS import.
- Quiet marker on holdings not updated in 60+ days (not needed once item 1 is in).

Safety and tidy-up

- Monthly backup. Done 10 Dec 2026 (see below).
- Remove dead code. Done 10 Dec 2026 (see below). Old tables stay (owner).

## Mom loan, goal and money owed in step (temporary), 31 Dec 2026

Owner asked for a temporary three-way link. The Mom loan (₹52,326 left) has a goal "Pay back Mom"
(`goals.loan_id`, by 31 Mar 2027) and a Credit item "Mom loan and household" (₹67,000: borrowed
plus the ₹14,674 of household spends from before, `loans.receivable_extra`). Trigger
`loans_sync_links` (migration `loan_three_way`, applied to hosted): when what's left changes, the
goal's target becomes what's left, so Budget plans for it; when the amount borrowed changes, the
Credit item becomes borrowed plus the extra. Paying Mom doesn't change what's owed to you. The
loan's close-by date was cleared so Budget doesn't count it twice. To undo: delete the goal and
the Credit item, and drop the trigger and the two columns.

Owner rule from today: apply additive migrations without asking; still ask before anything that
loses data or writes to the owner's records (AGENTS.md, Database changes).

## Use recommended on Budget's goal amounts, 31 Dec 2026

Edit amounts on a goal under Save and invest has a "Use recommended: ₹X a month" button. It fills
each amount with what the app's automatic split would give that goal if you hadn't set any (your
amounts on other goals stay). It only fills the boxes; Save still saves. Greyed out when the
amounts already match. e2e covers it.

## Spending is back, smarter, 30 Dec 2026

`/cards/spends` again, from Status (Spending button, sidebar from 1280px) and from Personal on
Budget (See where it went). New: a Personal card for the month (left or over, a bar, Can cut,
Needs and Not sorted, and advice: cut wants or raise Personal, with Change Personal on Budget
opening its sheet via `?do=personal`); categories on UPI spends; Daily travel and Travel and
trips; Not personal left out; per-spend changes or every spend from a payee; Let the app pick;
This week and Last week. Migration `20261230100000_spend_categories.sql` adds `category` to
`card_transactions` and `bank_transactions` (owner can update only that column) and widens
`merchant_categories`. Needs applying to the hosted database. Unit, RLS and e2e cover it.

Both migrations (`spend_categories`, `spend_paybacks`) are applied to the hosted database.

**Paid back by friends** (same day, owner chose suggestions): a bank credit from a person that
matches a spend in the 45 days before it (the same amount within ₹10 or 1%, or half of a spend of
₹500 or more) shows under "Paid back?" with Yes and No. Yes saves a row in `spend_paybacks` and
that much comes off what you spent, in the spend's own month; No saves a row with no spend so it
isn't asked again. "Paid back by friends" lists them with Undo. In a spend's category picker you
can also pick a friend's credit by hand. Matching is `lib/paybacks.ts`; the best pairs win (exact
before half, closer amount, closer date), and one spend is never suggested beyond what's left.

## Reset Save and invest to automatic, 30 Dec 2026

Budget's Save and invest has a quiet "Reset to automatic" line when you've set an amount on any
goal or holding (it says how many goals). It opens a sheet: Reset clears every amount you set,
so the app splits Save and invest by urgency again; "Keep my amounts" closes it. Save and invest
itself, Personal and SIP settings stay. Works inside a budget idea too. The per-goal "Let the
app set this" stays. e2e covers it.

Data (owner asked, 30 Dec 2026): hosted holdings updated from INDmoney. Nine values, units and
invested amounts updated, Zerodha CASE Gold ETF added, and four stale CAS rows deleted (a
duplicate Mirae ELSS, plus three funds the owner redeemed). None of the deleted rows were on a goal.

## Back to 29 Dec, 6:15 PM, 29 Dec 2026

- Owner asked to go back to commit 87a3bec ("Save and invest automatic again"). Undone: the
  one-card Home with hidden tabs, and Cashflow till salary on Status (with the Budget line day
  and the SIP day). The code is as it was at 87a3bec. No database changes were involved.

## Save and invest automatic again, 29 Dec 2026

- Owner: "no brainer auto plan". Save and invest is shared across goals by urgency again
  (`splitSave`): each goal up to what it needs a month, in the Goals order (emergency fund, then
  loans with a Close it by date, then the rest), amounts you set stay, and what's left goes to the
  last goal. No Unallocated, no Over Save and invest rows; the total is Save and invest.
- Each goal row keeps one status word for the amount it gets, and "· needs ₹X" only when it's
  short. "Let the app set this" is back on a goal you set by hand. The "Use ₹X" button, the
  yearly review month and its line are gone; SIP settings is just the start date, which still
  raises what goals need when SIPs start later.
- Goals: the open goal's row is "Budget a month" again, with the same status.
- The red Over-allocated box at the top stays, for a salary that can't cover costs and Personal.
- Unit, Python and e2e tests pass.

## Slimmer Save and invest, 29 Dec 2026

- Each goal row reads one status word ("On track", "Ahead", "A little behind", "Needs a change",
  "No SIP yet") and, only when it's worth acting on, "· ₹X suggested". Way ahead says so; the lower
  amount is in the goal's sheet.
- SIPs start and the yearly review are one quiet line under the goals ("SIPs start Feb 2027 ·
  review every April"), with **SIP settings** opening one sheet for both.
- Unit, Python and e2e tests pass.

## Icons on Budget's lines, 29 Dec 2026

- Each line in Each month has a tinted icon (`components/line-icon.tsx`): from its name first
  (rent or house: a house, groceries: a cart, utilities: a bolt, phone, internet, EMI or loan: a
  bank, insurance, fuel, travel, school, gym, subscriptions, help at home, health, savings),
  else from its type. The tint is the type's colour (expense, EMI, save, personal); Salary,
  Save and invest and Personal have their own.
- Unit, Python and e2e tests pass.

## Locked SIPs; Budget by goal again, 29 Dec 2026

The owner tried Budget on its own (28 Dec: typed items, every holding, Remove from Budget, Hide
tabs in Settings) and asked to bring back the goal split, because goals are what the SIPs are for.
The problem with the old split was that it changed every day (markets, imports), so the SIPs kept
moving. Now:

- **Each goal's SIP is locked.** Budget's Save and invest shows each goal (holdings under it) with
  exactly what you set, ₹0 where you set none. The app never fills amounts in. "Your SIPs" is the
  total; **Unallocated** shows only when something's left, **Over Save and invest** in red.
- **Status, not a moving number** (`lib/locked-sip.ts`): the locked SIP, plus what an employer
  pays in, projected at the goal's return to its date against its target. 90% or more: On track
  (or "Ahead, reaches it by ..." when early). 75% to 90%: A little behind (no suggestion). Under
  75%: Needs a change, with "Suggested ₹X a month". 125% or more: Way ahead, "₹X a month is
  enough". No SIP yet: "No SIP set yet · Suggested ₹X". Funds, bills funds and loans compare the
  SIP with what they need a month. Suggestions are rounded up to ₹500.
- **Yearly SIP review** on Budget (default April, saved as `reviewMonth`): in that month every goal
  shows its suggestion, for a once-a-year top-up. No step-up (owner).
- **SIPs start** on Budget (`sipStart`, owner: first week of February 2027): until that date,
  suggestions and statuses count your own SIP only from then; what's saved and employer money
  grow from now. Once it passes it changes nothing.
- **A cut shows at the top:** when costs, EMIs, Personal and the locked SIPs add up to more than
  the salary, a red "Over-allocated by ₹X a month" sits above everything until you lower one.
- **A raise never moves the plan:** Personal stays, Save and invest takes the raise, and the
  locked SIPs stay, so the extra shows as Unallocated until you give it to a goal.
- **Set it from either place.** The goal sheet on Budget and **Your SIP** on an open goal on Goals
  edit the same amounts (`saveGoalBudget`). Both have "Use ₹X a month" to fill in what the goal
  needs now; nothing saves until Save. Goals' closed rows show the same status, and the open
  goal shows Saved, Needs now and Your SIP.
- **Kept from 28 Dec:** Budget is the second tab; liquid and overnight funds count as savings; the
  savings and investments bar reads "33% (₹4,000)".
- **Removed again:** typed items, every-holding rows, Remove from Budget, and the Tabs card in
  Settings (Goals and Net worth always show). `profiles.hidden_tabs` stays in the database,
  unused.
- **Budgets saved during the item days:** an amount set on a holding becomes a locked SIP on the
  goal that holding pays for (`itemsToPins`), saved with the next change. Typed items and ₹0
  amounts are dropped. Holdings removed from Budget show again; mark them "Don't count in
  Budget" on Net worth to keep them out.
- Unit, Python and e2e tests pass.

## Simpler still: Ask, AI estimate, Salary month, Add to Debit, keep-full pots and dead code removed, 28 Dec 2026

- Removed **Ask** (page, Settings card, its AI), the **AI cost estimate** ("Not sure? Work it
  out") in the goal form, **Salary month** on Status, **Add to Debit** on Budget, and **"Always
  keep this much"** on goals (form, Budget order, status lines, money rules).
- Dead code removed: the background **AI portfolio review** (it still ran on every investment
  save), card-feature AI extraction, the old Home and review-reminder code, and stub pages.
  `/goals/sip`, `/goals/budget/records` and `/goals/<id>` are now redirects; `/ask` goes to Status.
- The only AI left is fund categories during a CAS import (public scheme names only). The privacy
  page says so. `lib/ai/router.ts` keeps its task list so its tests stay meaningful.
- Database tables for removed features (`portfolio_reviews`, salary month rows) are left as they
  are; nothing reads them.
- Unit, Python and e2e tests pass.

## Net worth gets its own tab again; Goals is just goals, 28 Dec 2026

- Owner: a simpler page for investments and debt, and a separate page for goals. Tabs are now
  Status, Goals, **Net worth** (`/net-worth`) and Budget.
- **Net worth:** the total (own less owe, with a bar), What you own (by asset, each holding, Add,
  Update values, import, money not linked to a goal) and What you owe (loans). Import's back link
  goes here. `/assets`, `/portfolio` and `/liabilities` redirect here; `/goals?do=add|update`
  forwards here.
- **Goals:** "Saved for your goals" with its bar, then the goal list. `GoalsHero` and
  `NetWorthHero` in `components/goals-hero.tsx`.
- e2e follows the new homes for holdings, loans and the laptop layout.

## A simpler app: Wishlist, Spending, pace, self loan tools and graphs removed, 28 Dec 2026

- Owner: "I had overcomplicated the app". Removed the **Wishlist** tab (and On my mind, "Make it a
  goal"), the **Spending** page (its Status button and sidebar link), the **daily pace** and **Pay
  it** on the Status card, **payday** working-day maths, the **self loan tools** (Follows a loan,
  Pay yourself back, My savings when adding a loan, linked loans out of net worth) and the
  **net worth graphs** (Show trend) with their history loaders. The tab bar is Status, Goals and
  Budget. `/wishlist` and `/cards/spends` redirect to Status.
- Database: migration `20261228140000_drop_loan_credit_link.sql` drops `loans.credit_item_id`, its
  trigger, and restores `record_net_worth` to count every loan. `mind_items`,
  `merchant_categories` and `household_entries` stay (old data, backups).
- Tests trimmed to match; unit, RLS and e2e pass.

## Budget: savings against investments; Pay it in ₹1,000s; pace colours, 28 Dec 2026

- Budget's Save and invest shows one bar: **Savings** and **Investments**, each with its amount
  and share. Savings is money for travel, the emergency fund, bills, a set-aside fund or closing a
  loan, plus bank money (savings account, sweep FD, FD/RD). Everything else (funds, ETFs, shares,
  PF, NPS, gold) is investments. Money on a goal with no holding goes by the goal
  (`saveKindOf`, `saveKinds` in `lib/save-split.ts`, unit tested; e2e checks the bar).
- Pay it suggests what's above ₹1,200 a day till salary (was ₹1,000), rounded down to ₹1,000
  (was ₹500); the last payment can be whatever is left.
- Status pace has three steps: **On track** from ₹800 a day till salary, **Getting tight**
  (orange, `--hero-caution`) under ₹800, **Slow down** (red) under ₹600. Was red under ₹500.

## Loans made simple (owner's design review), 28 Dec 2026

From a walk through every loan screen (add, sheet, payments, edit, self loan):

- **Add a loan:** Name, **Who lent it?** (Bank or card / A person / My savings), Left to pay. A
  bank asks "Do you pay an EMI?" and then the EMI amount and date. EMIs left, interest and
  Close it by sit under **More details (optional)**. My savings also adds the money coming back
  on Status, linked (out of Overall and net worth). A person's loan has no EMI. The Count in
  Overall checkbox is gone from Add.
- **The sheet:** "₹X left to pay", "24% repaid · ₹a of ₹b", the EMI or "No EMI" line, and one
  close-by line ("₹21,871 a month to close it by Dec 2029"). Then one action: **Log EMI**, or
  **Log payment** which opens the small form (it was always open). The Payments box no longer
  repeats what's left. What if I prepay? now has **Paid it? Log this prepayment**: it comes off
  the balance after the EMIs due by that day (`logRepayment` with `prepay`).
- **Edit loan:** one form, one Save: Name, **Left to pay** (was Change on the sheet and the
  separate Update loan balance page), EMI, EMI day and rate, Close it by, **Show on Status**, and
  Count in Overall for a person's loan. Mark closed and Delete below a line.
- **Show on Status** (new `loans.on_status`, applied to the hosted database 28 Dec 2026): a
  **Paying back** card on Status with the loan's row (name, what's left, bar, percent). Tap it for
  the same sheet.
- Removed: the "Loans to close" copy on Goals (the close-by line is on the What you owe row),
  `/updates` (redirects to /goals; the quarterly review reminder links to Goals),
  `LoanBalanceUpdate`, `LoanInOverall`, `setLoanInOverall`, `confirmLoanBalance`.
- Remove on the money coming back sheet is an outlined button.
- `loadLoans` adds `onStatus` and `creditItemId` from a small query (the snapshot doesn't carry
  them). e2e covers the new add, Log payment, Edit, Show on Status and My savings paths.

## What you owe rows: just the percent repaid, 28 Dec 2026

- Owner: show a percent without clutter. Rows on Goals now read "24% repaid · ends Jul 2030"
  instead of "₹55,365 repaid of ₹2.3L". "Under 1%" once anything is paid. The amounts stay in the
  loan's sheet. `repaidPct` in `components/owe-list.tsx`, unit tested.

## Pay yourself back when adding money coming back, 28 Dec 2026

- The money coming back sheet (add and edit) has **Pay yourself back (optional)**: No, **New loan
  on Goals**, or an existing no-EMI loan. New makes a no-EMI loan with the same name and amount
  under What you owe, already linked, out of Overall and out of net worth (`addSelfLoan`). The
  list only offers loans paid back bit by bit, not card EMIs. `saveMoneyItem` now returns the id.
- e2e adds "Savings loan" with New loan on Goals, checks both sides, then cleans up.

## Pay it: spare money toward the self loan, 28 Dec 2026

- Owner asked for an automatic daily payment to the self loan; agreed instead on a suggestion
  (nothing is saved without Save). On the Status card, when a loan carries money coming back and
  Overall is above ₹1,000 a day till salary: "₹X could go to <loan>, keeping ₹1,000 a day till
  salary." with **Pay it**. X is the money above ₹1,000 a day, rounded down to ₹500, no more than
  what's left. Pay it opens Log payment for that loan with X filled in.
- `spareForLoan` and `KEEP_A_DAY` in `lib/personal-pace.ts` (unit tested). `LoanRepayments` takes
  an `amount` to fill in and `onSaved`. Checked by hand with the rule forced on (the e2e data has
  Overall below zero, so the line stays hidden there).

## Money coming back can follow a loan (self loan), 28 Dec 2026

- Owner keeps a ₹2 lakh loan from their own savings as money coming back on Status (it counts in
  Overall) and as a no-EMI loan on Goals. Now the item's sheet has **Follows a loan**: linked, it
  always equals what's left on the loan (Log payment, edit, remove and Change all carry over),
  shows "Follows <loan>" on Status, and is done when the loan reaches ₹0. Remove on Status stays
  removed until the loan goes back above ₹0 or is linked again.
- Stored as `loans.credit_item_id`; a trigger (`sync_loan_credit`) keeps the item in step and
  refuses an item that isn't the user's own money coming back. RLS test and e2e added.
- A linked loan is a loan from yourself, so it's **out of net worth**: `record_net_worth` skips
  it and records again on link or unlink, and `loadCurrentNetWorth` leaves it out.
- Known: when the repayment really leaves the bank (Kotak alert), the bank drops as well as the
  item, so Overall drops by twice the payment. Owner's plan: log the payment once the money is
  in the bank.
- **Hosted (done 28 Dec 2026, owner agreed):** `merchant_categories` and `loan_credit_link`
  applied; net worth history liabilities set to ₹4,85,429 for 26 to 28 Dec 2026 (the self loan
  had been counted there). Left for the owner: link To Pay to Close my loan in the app.

## Status card pace: Overall a day till salary, 28 Dec 2026

- Owner: "make it simple". The Status card's pace is now Overall divided by the days until the
  next salary: "₹1,619 a day • 32 days until salary". Under ₹500 a day it's **Slow down** with
  "Under ₹500 a day till salary. Go easy."; else **On track**. No more Personal, spending since
  salary, usual pace or "Over". It shows with or without a budget.
- Why: card spends a friend paid back (₹22,959 and ₹5,954) counted against Personal and showed
  "Personal is used up". `lib/personal-pace.ts` is now `overallPace`.

## Spending: see each spend in a category, and move a merchant, 27 Dec 2026

- Every row in By category on Spending folds open (chevron) to each spend in it: the merchant,
  the day, the card (or UPI) and the amount, newest first. Replaces the Others-only merchant list
  (`MonthSpending.others` became `items`).
- Tap a card spend to pick its category (owner asked for Others; any card spend works, so a wrong
  guess can be fixed too). Saved **per merchant** in the new `merchant_categories` table, so every
  spend from it moves, now and later. Picking the category the fixed words give removes the tag.
  UPI payments stay UPI.
- New table with RLS, an RLS test, and in the monthly backup. Applied to the hosted database on
  28 Dec 2026.
- Unit tests for items and tags; e2e opens Food, moves Swiggy to Fun, then back.

## Spending between any two dates, 27 Dec 2026

- Spending has **Pick dates** under the month: From and To (to is never after today), then Show.
  The page shows the same total, By category and By card for those days, with "N days, about ₹X
  a day" and where most went. **By month** goes back to the arrows. Address:
  `/cards/spends?from=yyyy-mm-dd&to=yyyy-mm-dd`; dates the wrong way round are swapped.
- `rangeSpending`, `readRange` and `rangeNote` in `lib/spending.ts`, with unit tests; e2e picks
  this month's dates and checks the total matches.

## Change what you owe on the loan sheet, 27 Dec 2026

- The owner couldn't find how to change a loan's amount (it was Edit loan, then Update what you
  owe, then another page). Now the loan sheet has **Change** beside "₹X left": one box, prefilled
  with today's figure, Save. Uses the same `confirmLoanBalance` as before.
- Update what you owe is gone from Edit loan. `/updates?loan=` stays for the reminder links.

## Always keep this much (sinking pots), 26 Dec 2026

Owner made "Life happens fund" (₹10,000, no date): a pot for the unplanned (a dinner out,
an urgent gift) that shouldn't throw the budget off, kept in the SBI bank account. Asked first
for "always first", then instead: the amount should always be there, not spread to a date.

- **Goal form, Something else: "Always keep this much"** (`keepFull` in the goal's planning
  settings, no migration). Hides By when and growth; saves no date.
- **Budget asks for what tops it back up**: target minus what's in it now, to the next ₹100
  (`goalRequiredSip`). Empty: the whole amount; ₹3,450 used: ₹3,500; full: nothing.
- **Right after the emergency fund** in Budget and on Goals, before loans to close and other
  goals (owner: with no date it came last and got ₹0).
- **Overall on the Status card has no + or −, only its colour**; Cashflow keeps its sign
  (owner). Short is marked with `data-short` for tests.
- Goals list: "Always kept", with **Full** or **Top up** and "Top up ₹X to keep ₹Y".
- The automatic matching gives it safe money first (savings account, liquid funds), like the
  emergency fund.
- Spending from it shows once the SBI balance is updated (or a holding's value), then Budget
  asks for the refill.

## Status card: Cashflow, + and −, one pace line, App updated, 26 Dec 2026

Owner asks, all on the Status card unless said:

- **This month is now Cashflow**, and amounts show **+** or **−** (`signed` in
  `components/money-board.tsx`; nothing in front of ₹0). Also in the "Comes off Cashflow" note.
- **The pace line is only "₹X a day • Y days until salary"** (X is what's safe to spend a day
  from Personal). When it won't last (Slow down, or Personal used up) a small red line adds
  "Reduce spending to make the money last till salary." (`lib/personal-pace.ts`, `hint`).
  The judging is unchanged (pace so far, usual spend in the first week, under ₹500 a day).
- **The yellow "Go easy on the cards" box under the card is gone.**
- **Settings, Account: "App updated 26 Dec 2026, 8:10 pm: <what changed>"**, from the build
  time and Vercel's commit message (`next.config.ts` env), so the owner can tell a fix is live.

## Statement reading made sturdier, 26 Dec 2026

The owner's new script sent the SBI statement but no bill came (log: 0 card bills). SBI's
email is HTML only and its rupee sign is a picture; Google's text version likely writes it as
"[image: Rs.]", which the parser's short allowance inside the brackets missed. Now:

- The amount may follow its label after any short text with no digits in it ("()", "(₹)",
  "(Rs.)", "([image: Rs.])").
- If the email arrives as HTML, it's read as HTML (pictures become their alt text, tags and
  styles go). Tested with a cut of the real email's HTML.
- The script sends the HTML when an email has no plain text (`getPlainBody() || getBody()`);
  this needs no new copy for the fix above, only for that fallback.
- No re-copy needed: the statement stays unlabelled, so the next run reads it again.

## Card statements become bills, and a Gmail script that updates itself, 26 Dec 2026

Owner: got the SBI Card statement, implement an auto statement tracker; and a way to avoid
copying the script after every change.

- **Statement to bill, on its own** (owner chose this over confirming each one: a third
  exception to rule 3, in AGENTS.md and DECISIONS). `lib/card-statements.ts` reads SBI Card's
  statement email (`statements@sbicard.com`): card ending (SBI shows two digits, "XX48"),
  month from the subject ("Monthly Statement -Dec 2026"), Total amount due, Minimum amount due
  and Payment due date. Built from the owner's real email of 26 Dec 2026 (₹57,354 due 14 Jan
  2027, minimum ₹9,244). `ingest_card_statements` (migration
  `20261226150000_card_statements.sql`, keyed like spends; applied to the hosted project 26 Dec 2026) adds one unpaid bill for the card
  whose number ends with those digits, once per card and month (a typed bill for that month
  stays as it is), with "Minimum due Rs 9244" in its note, and a phone notification "PhonePe
  SBI bill: ₹57,354, Due 14 Jan". A total of ₹0 or less adds nothing. No match, or more than
  one card ending the same: skipped and listed as unmatched.
- **The script asks Tracker which senders to read** on every run (GET on the sync link), with
  its built-in list as a fallback. A new bank or statement sender then needs no new copy.
  **The owner copies the script once more** (Settings, card emails) to get this version.
- Other ways considered and why not now: Gmail forwarding to an inbound address (needs a
  domain), Tracker reading Gmail itself (Google's restricted scope: paid review, or a sign-in
  that lapses every 7 days), Account Aggregator (companies only).
- Unit tests for the parser (real wording, and the rupee sign as Apps Script may give it);
  database tests: wrong key, two-digit match, unmatched, once per month, other user can't see.

## Simpler goal form, loans to close on Goals, Slow down under ₹500 a day, 26 Dec 2026

- **Goal form** (owner: simplify it too): the type picker is one compact list (icon, name,
  one line). Growth with prices is one line, "Grows 6% a year with prices · Change", that
  opens the tick and rate (each type keeps its usual rate). An emergency fund asks months of
  fixed costs, with "Type an amount instead" as a link (and back), not both at once.
- **Loans to close** on Goals, right under your goals (owner: to change pay-off dates there
  too): loans with a Close it by date, the same rows as What you owe, tap for the sheet where
  Edit loan has the date. Hidden when no loan has a date. `LoansToClose` in
  `components/owe-list.tsx`.
- **Slow down under ₹500 a day** (owner): the Status pace says "Only ₹382 a day of Personal
  left for the 34 days to salary. Keep to that." whenever what's safe a day is under ₹500
  (`SLOW_BELOW`), even when the pace would last. "Runs out on 8 Jan" still wins when that
  applies.
- Unit test for the ₹500 rule; e2e covers the growth line, Loans to close and new screenshots
  of the picker and form.

## Payoff goal code removed, 26 Dec 2026

Owner: start the clean-up. With payoff goals folded into loans, about 1,200 lines that only
served them are gone:

- `lib/tracker.ts`: `loan`, `loanId`, `loanState`, `emisCloseFirst`, `interestSaved`,
  `foreclosureFee` and `netSaving` off the goal types, and `trackLoan`.
- `components/goal-form.tsx`: the whole loan half (EMI, balance, start date, foreclosure,
  preview, its draft fields). `lib/actions.ts`: `saveGoal` no longer takes a loan or writes the
  goal `loan_*` columns or creates loans. `loan_payoff` is gone from `GOAL_TYPES`.
- `components/goal-list.tsx`: the Payoff goal group, repaid bars and loan lines.
  `components/goal-actions.tsx`: the loan note on Delete goal.
- Loan branches in goal order, status, summary, aim, reach, holdings, split, map, required SIP,
  auto-allocate, budget ratios, Ask's context, Wishlist's loader and the goals loader.
  `groupGoals` was only used by its tests and went with them.
- `manageLoan` no longer deletes a payoff goal before a loan.
- Budget's loan rows use the icon key `loan` (was `loan_payoff`).
- The goal `loan_*` database columns stay (old rows, backups).
- Tests: payoff-only tests removed (unit count 548 to 534). `real-plan.test.ts` drops its three
  payoff goals; every plan number is unchanged (their EMIs already closed them, so they asked
  for nothing). Lint, typecheck, unit, Python and e2e pass.

## A loan with a close-by date is paid from Budget, 26 Dec 2026

Owner: pay a loan off from the Budget each month, like a goal with no investment; only loans
chosen for it.

- A loan with a **Close it by** date is a row in Budget's Save and invest, "Needs ₹21,871 a
  month" (the same `closePlan` as its sheet), with the money on the loan, no investment. It
  sits right after the emergency fund, before other goals. Loans without a date (the owner's
  EMI loans) stay out; setting or clearing the date is the switch. An amount set by hand works
  as on any goal (the loan id is the line's goal; `checkSimpleBudget` accepts your own loans).
- The loan's sheet says "It's in your Budget, under Save and invest." Opened in Budget, the row
  says the money is set aside to close the loan and payments are logged under What you owe.
- No migration. e2e checks the row comes first (no emergency fund there) and opens.

## Budget: every goal opens, and Don't count in Budget, 26 Dec 2026

- **Every goal in Save and invest opens** (owner: a goal with one investment didn't, so you
  couldn't see where its money goes). With nothing linked it says so and points to Goals.
- **Don't count in Budget** (owner, for EPF: tracked, money comes from the employer, can't add
  to it): the investment option once called "Not adding new money", now shown for every type,
  EPF included. Budget also leaves out anything marked **Paid by employer**. Both get no share
  of Save and invest, and show under their goal on Budget greyed out ("₹4,500 a month from
  your employer" or "Not counted in Budget"), without changing any amount. `outside` on
  `SplitGoalInput`/`SplitGoal` in `lib/save-split.ts`. No migration (`noNewMoney` and
  `paidByEmployer` already exist).
- Unit test for the split; e2e opens a one-investment goal.

## Loans simplified: one loan, one place, one sheet, 26 Dec 2026

Owner: loans and their goals were cluttered and confusing. Agreed with the owner:

- **A loan's payoff goal folds into the loan.** "Close it by" is an optional date on the loan
  (`loans.close_by`); `lib/loan-close.ts` works out what closing then takes (what's still owed
  after the EMIs till then, plus any foreclosure charge) and the amount to set aside a month,
  with the interest it saves. Pay off a loan is gone from New goal, which now points to What
  you owe. Migration `20261226140000_loan_close_by.sql` moves each payoff goal's date onto its
  loan, deletes the payoff goals (investments linked to them stay, unlinked) and adds
  `close_by` to `app_snapshot`. Applied to the hosted project 26 Dec 2026: its 3 payoff goals (none with
  investments) went, Close my loan kept its 1 Jun 2027 date, and the function was checked
  identical to local after.
- **One place:** What you owe on Goals. The Paying back rows are gone from Status (owner);
  loans still count in Overall unless left out, and EMIs due still show in Debit.
- **Add a loan** gains Close it by (optional) and, for no EMI, Count it in Overall.
- **The sheet:** what's left, the repaid bar, the EMI ("EMI ₹12,668 on the 5th · ends Dec
  2036") or "No EMI", and the close-by line; then the one thing you do often (Log EMI, or the
  payments form for no EMI); What if I prepay? folded; and **Edit loan** with name, EMI, EMI
  day, interest, Close it by, Count in Overall, Mark closed and Delete.
- What you owe rows show "₹X a month to close it by Mar 2027" when a date is set.
- The payoff-goal code was removed the same day (see the clean-up entry above).
- Unit tests for the close-by maths; e2e rebuilt around Add a loan and the new sheet.

## Simpler loan form, loans out of Overall, edit a payoff goal, 26 Dec 2026

- **Loan form** (New goal, Pay off a loan; owner: "too complicated"): What you owe now, EMI and
  EMI date, Interest, Close it by. "Don't know? Work it out from the original loan" is a link,
  not a second toggle (and "I know what I owe now" to go back). EMIs left and the foreclosure
  charge are under More details (optional), open when they're filled in. EMI is required
  unless EMIs left is given.
- **Count in Overall on Status** (owner): a tick in a no-EMI loan's sheet, on by default. Off,
  the loan is left out of Overall (`moneyStatus` skips it) and its Paying back row says "Not in
  Overall". Migration `20261226130000_loan_in_overall.sql`: `loans.in_overall`, and
  `app_snapshot` carries it (checked identical to the hosted function before, apart from the
  column). Applied to the hosted project 26 Dec 2026 and checked identical to local after.
  Action `setLoanInOverall`, component `components/loan-in-overall.tsx`.
- **Edit payoff goal (close it by)** in the loan sheet when the loan has a payoff goal: opens
  it on Goals (`?open=`), where Edit goal has Close it by. Payoff goals stay off the Goals list
  (owner confirmed 26 Dec 2026: loans live in What you owe).
- Unit test for leaving a loan out; e2e covers the new form and the Overall tick.

## Wishlist in three sections, Archive and Add again, 26 Dec 2026

Owner: anything up to ₹5,000 in one section headed "one of these can be bought this month",
moving to next month once one is bought; ₹5,000 to ₹10,000 saved for from the pot; over
₹10,000 as big buys. And a way to archive a want and pick it again later, counted twice.

- **Top card** is just what your wants are worth, the count, and the pot (no Personal left, so
  it isn't confused with Overall on Status).
- **This month** (up to ₹5,000, `SMALL_MAX`): "One of these can be bought this month." Once a
  small want is bought this salary month, the section is **Next month**, "One of these can be
  bought from 29 Jan." Each says if it's still cooling off or more than the Personal left.
- **Save for it** (₹5,001 to ₹10,000, `SAVE_MAX`): from the pot, one at a time in order, each
  with its month.
- **Big buys** (over ₹10,000): wait for the emergency fund, then the pot, with the four ways
  to get there. (Before, "big" meant more than half a month of Personal.)
- **Archive** (was Don't want it) moves a want to Past wants as Archived; Put back still works.
  **Add again:** typing a name in Add a want lists matching past wants (archived, bought or
  made a goal); tapping one puts it back, counted once more (`addMindItemAgain`). A want added
  more than once shows "2×", says so when opened, and goes higher in the order (after Really
  want).
- Migration `20261226120000_wishlist_times_added.sql`: `mind_items.times_added`. Applied to
  the hosted project 26 Dec 2026.
- Fixed "Headphones and 2 mores" in Your order of things.

## Payday is the last working day of the month, 26 Dec 2026

Owner: map the last working day of every month, moved back for weekends and public holidays,
and run the Status card's days and analysis from it.

- `lib/payday.ts`: payday is the month's last day, moved back past Saturdays, Sundays and
  Maharashtra bank holidays (2026 and 2027 lists from FIMMDA, the RBI-regulated market body;
  the salary lands in a Mumbai account). Jan 2027: Friday 29th. Oct 2027: Thursday 28th
  (Diwali, then a weekend). **Add the 2028 list when it's out** (late 2027); until then 2028
  only skips weekends.
- Next payday: this month's, unless this month's salary is already in (24 Dec came early, so
  the next is 29 Jan) or payday has passed; up to 3 days after a payday with no salary in the
  bank emails, it's due today. The month runs from the salary that came, else the last payday.
- Status (days to salary, safe a day, pace) and Wishlist (Personal left, month buckets) both use
  it. Before, the next salary was a month after the last one, else the 25th.
- Unit tests for the paydays; pace and plan tests moved to the new dates.

## Tab bar pinned flat, pace label in the corner, 26 Dec 2026

- **Tab bar:** the floating bar (from the 25 Dec look) stayed cut off at the bottom on the
  owner's phone after two fixes, so it's pinned flat to the bottom edge again (owner): full
  width, the nav colour, the home-bar inset as padding, the white pill on the current tab. The
  correction for iOS's stuck layout after the keyboard is back to moving down only (by height,
  not the bounce). The canvas fade behind the floating bar is gone.
- **Tab bar cut off at the top of a page** (owner's screenshots: fine after scrolling): as the
  app opens, iOS briefly reports the page a status bar shorter, and the keyboard workaround
  read that as its glitch and pushed the bar down. The workaround now only runs right after
  typing (or once the visible height grows back), and stops once the layout catches up. Owner
  confirmed on the phone. Later the same day the bar stuck mid-screen after typing in a sheet:
  the workaround had switched itself off while the keyboard was still closing. It now turns on
  when typing starts (a sheet closing on Save removes its field without iOS always saying so),
  stays on while the keyboard is open or closing, and turns off only once the layout matches
  the screen.
- **Pace label** (On track, Slow down, Over) sits in the top right corner of the Status card,
  beside Overall (owner); the sentence stays under the big number.

## Pace fixed to Personal spending only, label inline, tab bar again, 26 Dec 2026

Owner: "Slow down, ₹8,789 a day" two days after salary was wrong, the label took too much
room, and the tab bar was still off the bottom of the screen.

- **Only Personal spending counts** against Personal left (owner: "compared with personal
  amount left, not any kind of spending"). `personalSpend` now also leaves out UPI money into
  savings or investments (fixed words: mutual fund, MF, SIP, stocks, money, securities,
  broking, invest, demat, NPS, PPF, RD, FD, deposit), money to someone who has also paid you in
  the last 100 days (settling up, your own other accounts), and a payment the same amount came
  back for within 3 days (money passed on). On the owner's real data, spent since salary went
  from about ₹26,400 to about ₹8,500. Wishlist uses the same rules.
- **First week after salary:** the pace is your usual daily spend (last 3 months), not two
  days of payday shopping; with no history, just what a day keeps you inside Personal. Your
  own pace from day 7 (`PACE_MIN_DAYS`).
- **Label inline** at the end of the sentence instead of its own column.
- **Tab bar:** it can now also move up, by how much the page is laid out taller than what's
  visible (capped at the screen height in a home-screen app), but never while typing or zoomed,
  and not by more than 160px. Still only checkable on the phone.
- Unit tests updated (a test from the owner's real week, names changed).

## Status card reads your spending pace, and a tab bar fix, 26 Dec 2026

- **Spending pace** under Overall (owner chose: judged on Personal only, Overall stays the big
  number, no chart, Slow down only when it won't last). A chip and one sentence:
  - On track: "At ₹500 a day you'll have ₹9,000 of Personal left at salary. Up to ₹821 a day
    is fine." In the first 3 days after salary: "₹733 a day keeps you inside Personal for the
    30 days to salary."
  - Slow down, only when Personal runs out before salary at the pace so far: "At ₹1,500 a
    day, Personal runs out on 8 Jan. Keep to ₹678 a day till salary."
  - Over: "Personal is used up, ₹2,500 over. The rest comes out of savings."
  - Hidden without a saved budget. Spending and salary days are the same as Wishlist's
    (`loadPersonalMonth` in `lib/wish-plan-data.ts`, now shared); the rules are in
    `lib/personal-pace.ts`, with unit tests.
- **Tab bar on iPhone:** the bar could slide down past the bottom of the screen after the page
  bounced at an end, so the white tab pill seemed to spill out (owner's screenshot). The drop
  that fixes iOS's stuck layout after the keyboard now uses only the visible height (not the
  bounce offset), stays put while zoomed, and is checked again when a scroll ends. Not testable
  here: check on the phone.
- Lint, typecheck, unit, Python and e2e tests pass (e2e checks the pace line is on Status).

## Wishlist as a buying plan, 26 Dec 2026

Discussed with the owner, mocked up, then built as the mockup (rules in DECISIONS):

- **Top card:** Personal left till salary (green, or red with a minus), days to salary and
  about how much a day, what's been spent since salary, the Wishlist pot (amount, what's in it,
  Start or Change), and the total of your wants.
- **Your order of things:** emergency fund (when it's full, at what a month), the next goals
  (the money the emergency fund frees goes there), small wants from the pot (planned by when),
  then big wants (ready when, if you wait).
- **The plan:** This month (each want that fits what's left; "Enough for one of these" when
  they don't all fit), Next month, In 3 months, Later, After your emergency fund, plus Needs a
  pot and No price yet. Each want has a verdict (Buy now, Wait till 2 Jan, Ready in Mar 2027
  from the pot, Rethink, Save for it) and opens to what it costs (days of Personal, days of
  work, how long wanted), where the money comes from, cooling off, what past buys say, and for
  big wants four ways to get there with their cost. Bought, Really or Nice, and Edit sit on the
  row; Make it a goal and Don't want it in Edit.
- **Add a want** asks How much do you want it? (Really want or Nice to have). The price is
  still optional, but without one the want can't be planned.
- **Wishlist pot sheet:** prefilled with the suggestion and why, shows what Personal becomes,
  Save. Stop the pot (tap twice) puts the money back in Personal.
- Past wants ask Was it worth it? two weeks after buying.
- New: `lib/wish-plan.ts` (pure planner), `lib/wish-plan-data.ts` (loads budget, salary days,
  spending, goals), `lib/wish-plan-actions.ts` (`setWishlistPot`, `setMindReally`),
  `salaryDates` in `lib/salary-month.ts`. `setMindStatus` takes `paidFrom`. Old helpers
  (`wishlistGroups`, `wishlistByCategory`, `wishlistTotals`, `wishlistNudge`, `wantDetail`,
  `sortMind`) removed.
- Migration `20261226090000_wishlist_plan.sql`: `mind_items.really`, `mind_items.paid_from`,
  `settings.wishlist_pot_since`. Applied to the hosted project 26 Dec 2026.
- Known limits: the pot uses its current amount for every month since it started; UPI payments
  that aren't Personal spending (but don't match a Budget line's exact amount) count against
  Personal left.
- Unit tests in `tests/unit/wish-plan.test.ts`; e2e covers the top card, adding with the type
  picked, Make it a goal, starting and stopping the pot, Really want, Bought and rating, Don't
  want it and Put back. Lint, typecheck, unit, Python and e2e tests pass.

## Status renames, card faces and the open goal, 25 Dec 2026

Owner feedback, all done the same day:

- **Debit and Credit.** Due this month is Debit again and Coming back to you is Credit, on
  Status, in the bill and salary copy, and on Budget (**Add to Debit**). The Credit add button
  is "Add a credit".
- **No Got it.** Credit rows are one button that opens the sheet; Remove there marks the money
  done (as Got it did), so it stays in backups. The sheet note says to remove it once it lands.
- **Card faces.** The big number is the outstanding ("Outstanding · Updated 6:18 pm" under it,
  the bill and due days at the bottom). Once a bill is generated it takes the big number, with
  "Bill · Due 8 Jan" (or "Overdue since", "Due today", red once due) and "Outstanding ₹X ·
  Updated" small at the bottom. Same face on the card's own page.
- **Open goal.** One row of figures (Saved, Needs a month in amber or green, Your SIPs) instead
  of the Required a month box that repeated the closed row's "short" line. Then the reach line,
  PAID FROM with the holdings, and **Change money** and **Edit goal** side by side at the bottom
  (Change used to sit by the heading, Edit alone at the end). `components/goal-holdings.tsx`
  (RequiredLine) is gone.
- **No left or short word in the big card** (owner, later the same day). The big number is
  green when there's money left, and red with a minus when short. This month under it shows a
  minus and red when short too.
- No migration. Lint, typecheck, unit, Python and e2e tests pass.

## Ascent look, and Wishlist by type, 25 Dec 2026

Owner: use the style of their other app, Ascent (the prompt they shared), and show wants in
category cards. Style only: no screens or elements were copied.

- **Look.** White and Black are now Ascent light and dark: a warm off-white canvas, white
  cards with no borders or heavy shadows, near-black ink, pastel category colours, and
  tangerine only for chart lines, the net worth bars and the tab loading hint. Plus Jakarta
  Sans replaces Geist. Cards are 28px round, inputs are 16px round surface-2 tiles with no
  border, and buttons are fully round (outline buttons are now the surface-2 pill). Page titles
  are 34px bold; card headings bold. Beige keeps its card borders.
- **Ink accent.** A new accent and the default for new profiles: ink buttons with white text
  (warm white with ink text on Black). Migration `20261225090000_ink_accent.sql` allows it.
  Existing choices are left alone: pick Ink in Settings to get the full look.
- **Tab bar.** A floating dark pill above the safe area, the current tab a light pill, over a
  fade of the canvas. The laptop sidebar marks the current tab with an ink pill.
- **Sheets.** 32px top corners, a grabber you can drag down to close (springs back if let go
  early), a round close button on its own row, then a 24px bold title. Backdrop has a 2px blur.
- **Hero money colours.** Amounts on the dark hero cards are green when good and red when not,
  with a minus sign on negatives: Status's left or short, net worth and its own vs owe bar, the
  trend's change and Budget's Personal (`--hero-positive`, `--hero-negative`).
- **Wishlist by type.** Ready to plan and Cooling off are gone: every open want is a want to
  buy, in one card per type (Gadget, Clothes, Home, Trip or outing, Hobby, Other) with a dot,
  a count and Add want (starts on that type). Cheapest first in a card
  (`wishlistByCategory` in `lib/mind.ts`). The type is picked from the name as you type
  ("guitar" is Hobby, `guessWantCategory`) until you tap one. The "has waited" nudge stays.
- Goals stay one simple list (grouping them was tried the same day and taken out).

Not done: the hero card stays dark on Black (Ascent's light hero would need every hero colour
re-checked for contrast).

## Laptop layout, every page, 25 Dec 2026

Owner: the web version looked weird and stretched. It was the phone layout pulled wide. Reviewed
every page with realistic data at 1024, 1280, 1440 and 1920, in the white and black themes, and
reworked it to one system. The phone layout didn't change: compared pixel by pixel at 390px, the
only differences are the intended ones marked (phone too) below.

- **Tabs** (Status, Goals, Budget) are a main column and a side column that end close together.
  Status: the summary and Due this month, beside Household, Paying back, Coming back to you and
  cashback, then the cards in one row (two a row under 1280px). Goals: goals and What you owe,
  beside What you own and Not linked; the list shows the largest 8 holdings, then Show all.
  Budget: the split sits beside Personal, and Add to Due this month is by the title.
- **Detail pages** (Spending, Household, Cashback, Wishlist) have the summary on the left and the
  lists on the right. Spending shows By category and By card together, with no tabs.
- **Sidebar** lists Spending and Household under Status from 1280px.
- Every page starts at the same left edge. Forms and buttons are sized to what's in them. The
  Ask box lines up with the page and sits at the bottom; toasts centre on the content.
- With a mouse: a hand over anything clickable, and list rows light up as you point at them.
- Fixed on the way (phone too): Household's Last 6 months bars were squashed, so ₹8,824 looked as
  tall as ₹12,087; now each is a true share of the tallest. Cashback's month arrows match the
  other pages, a card's EMIs use + Add like every section, shop names under Others read normally
  (merchantLabel), and the Delete account box is slimmer.
- How it's built: `contents` wrappers with `max-lg:order-*` keep the phone order while a laptop
  gets two real columns (`components/money-board.tsx`, `app/(app)/goals/page.tsx`). See
  ARCHITECTURE. e2e checks the new laptop layout at 1280px.

## Spending: more merchants sorted, 25 Dec 2026

Owner sorted some Others: ConfirmTicket and Make My Trip are Travel ("make my trip" with
spaces, "confirmticket"), canteens and Yacht are Food, and anything with "utilit" (Bharat
Connect utilities) is Bills, now called **Bills and utilities**. Fixed words in
`lib/spending.ts`, unit tested.

## Home card spends on Household, Unallocated in yellow, 25 Dec 2026

Owner keeps one card (HDFC Millennia) for home spends that count with Mom, and asked whether to
add its spends by themselves or offer them to pick. Built by themselves (owner said "you tell me
what's better"): picking each one by hand would be the same tap every time.

- **Home card** at the bottom of Household: pick a card (or None). Its spends from alert emails,
  from the day it's picked, show on Household as I paid spends that count with Mom.
- Spends with no type show **Unallocated** in yellow (was "Not sorted"), in the list and in the
  type breakdown. Tap one to give it a type (House, Mom's, Appliance, your own) and save; or
  **Not a home spend** (tap twice) to remove it for good. The list says "Home card" for these.
- Nothing is copied until you save: the loader adds the card's spends that have no Household row
  yet (`loadHousehold`). Saving makes a row with `card_txn_id`; removing keeps a row marked
  `ignored`, so it doesn't come back. A spend deleted from the card goes from Household too.
- Migration `20261225050833_household_card.sql`: `settings.household_card_id`,
  `household_card_since`, `household_entries.card_txn_id` (unique), `ignored`. Applied to the
  hosted project 25 Dec 2026 (the owner's 17 Household logs unchanged).
- e2e: pick the card, two spends arrive, one removed, one typed House, back to square.

## Spending page: one total, bars, tabs, 25 Dec 2026

Owner found the page hard to read. After a design review:

- **Month** with ‹ › arrows (like Household), not a dropdown.
- **One big total** ("Spent so far ₹2,596") in its own card, with a line under it on where most
  went and how it compares with last month (`spendingDetail`: the note without its first
  sentence). The green note box is gone.
- **By category / By card** are two tabs, not a carousel with arrows, swipe and dots.
- **Bars instead of the donut**: each row has its name and amount, then a bar for its share and
  the percent. The donut and its labels repeated the list. Categories keep their colours; Others
  still opens to its merchants.
- By card says "₹X paid by UPI isn't on a card, so it's not here." in normal text.
- e2e checks the total card and the By card tab, and saves screenshots of both tabs.

## Goals page: less repeated, one way to add, 24 Dec 2026

From a design review with the owner, all five fixes:

- **Goal cards**: the closed card has one short line, "₹7,500 a month short" or "On track"
  (Required a month against your SIPs). The full "At ₹X a month, you reach it by..." line is
  inside, under Required a month. Goals without a date keep the reach line.
- **One way to add**: a small **+ Add** by each heading (Goals, What you own, What you owe).
  The round New goal, Update values and Import buttons at the top are gone (`goals-actions.tsx`
  deleted), and so is the Add an investment or saving button inside the card. **Update** sits by
  What you own; its sheet links to importing a statement.
- **What you own is one card**: count, monthly SIPs and CAS import date, the asset split, then
  the holdings. No separate Holdings heading or count.
- **No repeats**: Goals has no "What you're saving for" note. When everything you own is for
  your goals, the dark card shows "26% of ₹20L" instead of the same amount as Own.
- **Delete goal** is in the Edit sheet, not on the card. "Picked by you" is "Paid from" (the
  app's pick: "Paid from, the app's pick"), and "Choose investments" is "Change". Required a
  month's small labels went from 11px to 12px.
- e2e updated for the new labels and places.

## Log EMI on a loan, 24 Dec 2026

Owner: loans with an EMI should log one EMI instead of retyping the balance. The loan's sheet
(tap it under What you owe) shows the next EMI ("₹12,668 EMI due 5 Jan 2027") with **Log
EMI**, the same as ticking it off in Due this month (`markEmiPaid`: from the 1st of the month
it's due; Undo stays in Due this month). Card loans don't show it: they're paid with the card
bill. `components/loan-emi-log.tsx`. Not covered by e2e yet.

## Add a loan from What you owe, 24 Dec 2026

Owner: if investments can be added directly, loans should be too, without making a goal. What
you owe on Goals has **Add**: name, With EMI or No EMI, what you owe now, and with an EMI the EMI
amount, EMI date, EMIs left and interest (both optional). No goal is made, and Budget lines
aren't added (EMIs there are typed by hand). The loan then works like any other: tap it to log
payments, update the balance, close or delete it. What you owe when adding is saved as the
amount borrowed, so the repaid bar shows from day one (fixed the same day: the first version left
it empty, so no bar showed). `addLoan` in `lib/loans-actions.ts`,
`components/add-loan.tsx`. e2e adds and deletes one. New goal, Pay off a loan still works for a
loan you want a payoff goal for.

## Status: no "left with future EMIs" line, 24 Dec 2026

Owner didn't need it. The line under Overall ("₹X left with future EMIs") is gone; Overall still
leaves out card EMIs not billed yet (`emisAhead` is still worked out, just not shown).

## Sync now: no "up to 20 seconds" note, 24 Dec 2026

Owner asked to remove it. While checking, only the button shows ("Checking Gmail" with the
spinning icon); the result line still shows after.

## Budget to Due this month, Personal included, 24 Dec 2026

Owner asked for every Budget line to go into the bills, and for a button on Budget to add the
whole budget to the bills.

- The salary month (Start on Status) now adds every Budget line, EMIs included, and Personal as
  one bill (what's left of the salary, less lines already marked Personal). Start stays a tap.
- EMIs: the owner chose to include them knowing they're counted twice. Loan EMIs (HDFC) also
  show in Due this month from the loans, and card EMIs sit in card bills, so Overall takes them
  off twice until one is ticked off or removed.
- Budget has **Add to Due this month** under the budget on screen (yours, or a budget idea). It
  adds the same lines now, salary or not, and counts as this month's salary month, so a month is
  added once ("This month's bills are already in Due this month."). Then "6 bills (₹X) added to
  Due this month. See them".
- `addBudgetToBills` in `lib/salary-month-actions.ts` (shared `addBills`),
  `components/budget-to-bills.tsx`. Both use the settled budget, as the Budget page shows it.
  Unit tests updated; e2e presses it twice and finds Personal in Due this month.

## Status: tidier Household row and salary card, with Skip, 24 Dec 2026

Owner found both cluttered.

- Household row: just "Household" on the left, what's owed on the right ("₹53,765 owed to Mom"
  or "₹500 Mom owes you", nothing when square), then Log. This month's spends are on the page
  only. No chevron; the row still opens the page.
- Salary card: two lines, "Salary ₹X came in" and "Add 6 Budget bills (₹X) to Due this month?",
  with Start and Skip. No sender, no list of lines, no extra note. Once started: "6 salary bills
  added to Due this month" with Undo, which hides itself after 10 seconds (owner) and only
  comes back on a reload within a minute (`UNDO_SECONDS`).
- Skip stops asking for that salary month (`settings.salary_skip`, migration
  `20261224132149_salary_skip.sql`, applied to the hosted project). The next month asks again.
  Skipping a guessed salary doesn't save the sender.

## Salary month, 24 Dec 2026

Owner asked: when the salary lands (pay will differ for a few months: tax, half pay), offer to
start the salary month, putting every Budget line except Personal into Due this month, ticked off
as paid. (An earlier "Got paid?" line was removed on 20 Dec; this one is tied to the salary
credit itself.)

- Status shows a card when a Kotak credit in the last 10 days looks like salary: "Salary came in
  ₹X, from <sender>, <day>", how many Budget lines and their total, See the lines, and Start
  salary month. The first time it asks "Is this your salary?" (a credit at least half the Budget
  salary, not a fund redemption, card or refund). Starting saves the sender as
  `settings.salary_from`; after that any amount from them counts, so half pay is still caught.
- Lines added: every Budget line except Personal, and except EMI lines that come from loans (Due
  this month already lists those EMIs and card bills), plus Save and invest as one item. Each is a
  To pay item tagged `salary-yyyy-mm`, so a month is added once; tick them off in Due this month
  as you pay. Undo stays for a day and removes exactly those items.
- `lib/salary-month.ts` (pure, `tests/unit/salary-month.test.ts`), `lib/salary-month-data.ts`,
  `lib/salary-month-actions.ts` (the server works out the lines itself and checks the credit is
  really in the bank), `components/salary-month.tsx`.
- Migration `20261224131050_salary_month.sql`: `runway_items.batch`, `settings.salary_from`
  (existing owner-only policies). Applied to the hosted project 24 Dec 2026.

## Household and the account with Mom, 24 Dec 2026

Owner asked for a household expenses page, then for the Mom loan to work as a running account.

- **Household page** (`/cards/household`, from the Household row on Status). On top: where you
  and Mom stand ("You owe Mom ₹X", "Mom owes you ₹X" or "All square"), spent this month, Log,
  Quick add, and Settle with Mom when she owes you. Then one month at a time (arrows, or tap a bar
  in Last 6 months): spends by type with shares, and every log (tap to change or remove). Usual
  month and all time under the chart. "Started with ₹X owed to Mom" is tappable to fix it.
- **Log** has four kinds: I paid, Mom paid, Gave Mom money, Took off her monthly money. Spends
  have a type (House, Mom's, Appliance, or your own; your own ones are offered next time). I paid
  has **Count with Mom**, on while you owe her and off once you're square. The sheet shows the
  balance after the log before you save.
- **Quick add**: type a note, AI drafts the logs (kind, amount, type, note), you check each one
  (amounts not in the note are flagged) and press Save all. Needs Ask on. The owner's one
  exception to the AI privacy rule (AGENTS rule 2, DECISIONS).
- **Status**: a Household row (this month's spends and the balance, Log, opens the page). While
  you owe Mom it counts like a loan in Overall (`moneyStatus` takes `mom`); when Mom owes you,
  a Mom line under Coming back to you with Settle, counted like money coming back.
- Migration `20261224124004_household_entries.sql`: table `household_entries` (owner read,
  insert, update, delete). In the backup as `household.csv`. Applied to the hosted project 24
  Dec 2026, and the Mom loan moved over: an opening ₹67,000 (dated 10 Dec) plus its 15 payments
  (₹13,235) as I paid logs that count with Mom, then the loan and its payoff goal were deleted.
  The balance reads You owe Mom ₹53,765, as before.
- Tests: `tests/unit/household.test.ts` (balance, summary, months, AI reply checks), Status
  totals with the Mom balance, an RLS case, and e2e (Log with Count with Mom, Quick add with
  the fake AI, Settle from Status). The e2e time limit went from 90 to 150 seconds: the single
  happy path had reached about 90.

## Sync on open, 24 Dec 2026

Owner asked for Gmail to sync by itself when the app opens, unless any sync ran in the last 15
minutes.

- When the app opens or comes back to the front, `components/auto-sync.tsx` posts to
  `/sync/auto` (`app/sync/auto/route.ts`). The route asks `claim_sync` in the database: it goes
  ahead only if the script link is saved and nothing ran in the last 15 minutes, counting runs the
  script did on its own (`last_used_at`) and runs the app asked for, on open or with Sync now
  (`sync_tried_at`). One update, so two tabs can't both start one. Sync now always runs and
  counts as a sync.
- Quiet: a toast and a refresh only when something new came in ("2 new spends added."). Errors
  stay silent; Sync now still shows them. Only mounted when the script link is saved.
- A route, not a server action, so waiting up to 20 seconds for Google never holds up a Save.
- The script now posts on every run, even with no new emails, so its own 4-hourly checks count
  (and Last check in Settings is right). **Owner: copy the new script from Settings once** (New
  script, paste, Deploy, Manage deployments, edit, New version, so the web app link stays the
  same). Until then, sync on open still works; quiet script runs just don't count.
- `askScript` (`lib/sync-script.ts`) is shared by Sync now and sync on open.
- Migration `20261224091239_sync_on_open.sql`: `card_alert_keys.sync_tried_at`, RPC
  `claim_sync` (security invoker, owner only), applied to the hosted project 24 Dec 2026. RLS test covers the 15 minutes, a script run
  counting, Sync now forcing, and another user. Checked against a local dev server: first open
  calls the script, a second open is skipped, signed out is refused.

## Phone notifications for card spends and bank payments, 24 Dec 2026

Owner asked for a phone notification when a card spend or bank payment is added from email.

- Settings has **Phone notifications**: Turn on (asks the phone's permission), Send a test, Turn
  off. Per phone. On an iPhone it only works in the app opened from the Home Screen, and the card
  says so in Safari. `components/push-settings.tsx`, actions in `lib/push-actions.ts`.
- When the Gmail script posts alerts, `app/sync/card-alerts/route.ts` calls
  `alert_notifications`, which returns only the newly saved rows and marks them `notified_at`, so
  a repeat run sends nothing. Up to 3 come one each ("₹270 on SBI", merchant underneath); more
  than 3 at once come as one summary (`alertMessages` in `lib/alert-push.ts`). Tapping opens
  Spending (cards) or Status (bank). A failed send never fails the sync.
- `lib/push.ts` sends Web Push with the `web-push` package. Messages are encrypted for the phone,
  so Apple or Google can't read them. Phones the push service reports as gone are removed
  (`forget_push_endpoints`). `public/sw.js` shows the notification and opens the page on tap.
- Off until `NEXT_PUBLIC_VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` are set in Vercel (docs/SETUP).
- Migration `20261224053844_push_notifications.sql`: table `push_subscriptions` (owner read,
  insert, delete), `notified_at` on `card_transactions` and `bank_transactions` (old rows marked
  as notified), RPCs `alert_notifications` and `forget_push_endpoints` (alert key only). Applied
  to the hosted project 24 Dec 2026.
- Tests: `tests/unit/alert-push.test.ts`, an RLS case (owner only, sent once, gone phones
  removed), e2e checks the Settings card. Checked by hand against a local stand-in push server:
  one encrypted message per phone, none on a repeat run.

## Budget: tidier split under the hero, 24 Dec 2026

The four squeezed columns under the bar (dot, label, big percent, amount) are now one row per
share: dot, full name ("Save and invest", no more "Save"), amount, then the percent in small
muted text. Laptop shows the rows in two columns. `SplitBar` in `components/simple-budget.tsx`.

## Edit a logged loan payment, 22 Dec 2026

Owner couldn't change payments logged on the mom loan: the log only had Remove. Now tapping a
payment fills the Payments form with its amount, day and note; Save changes updates it and what's
left moves by the difference (Cancel goes back to logging). Paying more than was owed before that
payment is refused. `editRepayment` in `lib/loans-actions.ts`, UI in
`components/loan-repayments.tsx`. No migration. Lint, typecheck, unit, Python and e2e pass (e2e
edits the Friend loan payment).

## Wishlist learns what was worth it, 22 Dec 2026

Owner asked for wants sorted smallest to largest, a "was it worth it?" after buying, and
suggestions from that history.

- Ready to plan and Cooling off are sorted cheapest first; wants with no price go last.
- Adding a want asks **What kind of thing?** (Gadget, Clothes, Home, Trip or outing, Hobby,
  Other), one tap, required for new wants. Older wants count as Other.
- **Bought it** opens **Was it worth it?**: Worth it, Not worth it, or Not sure yet. Unanswered
  ones show "Past wants (n) · 1 to rate" and Worth it / Not worth it buttons in Past wants; an
  answer can be changed by tapping it.
- **Don't want it** now keeps the want as **Skipped** in Past wants (Put back works) instead of
  deleting it.
- Advice (`wantAdvice` in `lib/mind.ts`, no AI): from bought wants that were rated, by type, by
  waiting time (within a month or a month or more, `READY_DAYS`) and by price (half a month of
  Personal or more, or smaller). A pattern only counts with 3 rated buys (`ADVICE_MIN`). The add
  and edit sheet shows "Past you says: likely worth it" / "maybe skip this one" / "is split" with
  one line per pattern ("You found 3 of 4 gadgets worth it."). Rows show a short "Past you:
  likely worth it" or "maybe skip" when the verdict is clear.
- Migration `20261222103000_wishlist_worth.sql`: `mind_items.category` (default other),
  `worth`, `done_at` (set when a want leaves the list, cleared on Put back; old done rows
  backfilled from `updated_at`), status adds `skipped`. New action `setMindWorth`. Applied to
  the hosted project 22 Dec 2026; the 9 existing wants start as Other.
- Unit tests cover sorting and advice; e2e covers the type picker, Bought it, Not sure yet and
  rating from Past wants, and Don't want it then Put back. Lint, typecheck, unit, Python and
  e2e pass.

## Wishlist: figures on top, wants grouped by waiting time, 22 Dec 2026

Owner found Wishlist cluttered and not clear. Reworked (no migration, same `mind_items` rows):

- Top card is figures, not a paragraph: total of the priced wants, then "N wants · about X
  months of Personal · N without a price". At most one hint under it: the want that has waited
  longest, once it has waited 30 days ("Guitar has waited 6 weeks. Still want it?") with a Make
  it a goal button. `wishlistSummary` is gone; `wishlistTotals`, `wishlistNudge`,
  `wishlistGroups`, `wantDetail` and `goalFromWant` in `lib/mind.ts` replace it.
- The list is split into **Ready to plan** (waited 30 days or more, `READY_DAYS`) and **Cooling
  off** (newer), oldest first in each. Each row shows name and price, then "Waited 6 weeks ·
  about 2 months of Personal" or "Added 5 days ago · no price yet", with a chevron. The repeated
  sparkle icon and the "Things you want" heading are gone. **Add a want** is a full-width button
  in the top card (the Settings gear owns the top right corner on phones).
- The sheet: name, price, Save, then "Done with it?" with Make it a goal, **Bought it** (was
  Handled, same `handled` status) and **Don't want it** (was Let it go, still tap twice).
- "Dealt with" is now **Past wants**, each marked Made a goal or Bought, with Put back.
- `components/on-my-mind.tsx` became `components/wishlist.tsx` (wants only; worry code removed).
  Mind actions also refresh `/wishlist`.
- Unit tests and e2e updated; lint, typecheck, unit, Python and e2e all pass.

## Status: a line about money instead of the title, 22 Dec 2026

The Status title and your own note are gone (owner). In their place, one short line about money
or learning in Instrument Serif italic, a new one each day (`moneyLine(today)` in
`lib/money-lines.ts`, our own lines, tested). The title stays for screen readers. The note's
code is removed; `settings.plan_text` is left in the database, unused.

Also from the design review:

- The monthly backup reminder moved to the end of Status, so it no longer pushes the big card
  down.
- Budget: the bar says "Save" on a phone (it said "Savings"), its segment is dimmer so Personal
  stands out, and only EMI, Save and invest and Personal lines show their type under the name.
- Spending By card: each card's slice uses its face colour (Ink and repeats use chart colours).

## Spending: clearer totals, fewer Others, readable labels, 22 Dec 2026

From a design review (owner said do all three):

- By card's middle says "On cards", with "₹X by UPI isn't on a card." under it when there's UPI,
  so its total no longer looks wrong next to the note's.
- Others is smaller: bank names often run words together ("SwiggyLimited",
  "BLUETOKAICOFFEEROAST"), so words of 5+ letters now match anywhere in the name (short ones
  still need a word start). Added brands seen in the owner's own spends. On real December data
  Others went from about ₹45,600 to about ₹23,900. Tap Others to see its merchants
  (`others` in `monthSpending`), to spot words worth adding.
- Chart labels are 12px (the drawing box is about the card's width), long card names are cut at
  10 letters, a single slice gets no label, and UPI and Others are easier to tell apart.

## Status: your note on top instead of The plan, 22 Dec 2026

The plan card is gone (owner). Instead, your own words show big and bold under the Status title,
as plain text, no card. Tap them to change; empty removes them and leaves a small "Write a note
for the top" link. Same `settings.plan_text` column (`components/plan-note.tsx`).

## Status: The plan, smaller big number, 21 Dec 2026

A card called The plan sits under the big card on Status (owner): points the owner writes, one
per line, numbered, so they're the first thing seen on every open. Edit opens a sheet with one
text box; empty clears it. The big number is a size smaller (2.25rem, 5xl on a laptop).

- `settings.plan_text` (migration `20261221090000_plan_text`, max 2,000 letters). `planPoints`
  in `lib/plan.ts` drops list marks and blank lines, tested. Until the column is on the hosted
  database the card shows empty and saving fails with "Could not save".

## Spending page, 21 Dec 2026

Status has a Spending button (with Add bill, Bank and Extra money) that opens `/cards/spends`
(owner). It opens on this month: a short note on top (total so far, where most went, and the
change from last month), then two donut charts, By category and By card. Swipe the chart or
use the arrows to switch. A month picker lists this month and only months that have spends.

- Card spends (alert emails, `kind = spend`) get a category from fixed words in the merchant name
  (`categoryOf` in `lib/spending.ts`, no AI): Food, Groceries, Shopping, Travel, Bills, Fun,
  Health. No match is Others. Bank money out (Kotak alerts, all UPI) is UPI.
- A bank payment to CRED or a card (`paysACard`) is a card bill, not spending: the card spends
  already count. Refunds and typed amounts aren't in it.
- The donut is smaller and names every slice of 1% or more right on the chart, with its
  percent and a short line to it (owner). Labels on one side are pushed apart so they don't
  overlap. Same on By card.
- Loads up to two years, a page of 1000 rows at a time (`lib/spending-data.ts`). Tested in
  `tests/unit/spending.test.ts` and the e2e test.

## Status: no Add a card button, 21 Dec 2026

Add a card is off Your cards for now (owner); Sync now takes its place. `/cards?do=card` and
Add bill with no cards still open the card form.

## Budget: each line has a type, 21 Dec 2026

Each line under Each month on Budget has a type: Expenses, EMI, Save and invest or Personal
(owner). Pick it in the line's sheet; the type shows under the line's name. The bar at the top
now has four parts, and each line counts in the part its type says: Save and invest adds lines
marked Save and invest, Personal adds lines marked Personal. Every line still comes off the
salary, so Personal (the big number) and Save and invest don't change.

- `kind` on fixed lines (`LineKind`, `lineKind` in `lib/simple-budget.ts`), saved as `kind` on
  the sheet row. Lines saved before have none: `emi-…` lines from loans read as EMI, the rest as
  Expenses. No migration: it lives in the budget JSON.
- `budgetShares(budget)` returns the four parts, tested.

## Goals card: Show trend, 21 Dec 2026

Owner asked for the net worth card on Goals to open into graphs. Show trend at the bottom of the
card (closed by default) opens two lines: Net worth and Savings, from the first day in
`net_worth_history` to today. Savings is what you own (the card's Own), since the history keeps
holdings and loans, not goal links; today it's the same as Saved for your goals. Points are spaced
by date and today's point is the live number on the card. Each shows the change since the first
day; tap or drag on a line to read any day. Plain SVG, no chart library (`components/goals-trend.tsx`,
`lib/net-worth-trend.ts`, `loadNetWorthSeries` in `lib/data.ts`). No migration. Unit test added and
e2e opens and closes it; checked in a browser at 375px with the real history shape. e2e not run
here (no Docker).

## Paying back counts in Overall, 21 Dec 2026

Later the same day (owner): Outstanding on the card leaves it out again, so it's only what's
on your cards and other bills. Overall still takes it off.

Owner asked for the money paid back to mom to count in the overall and keep going down as they
pay. It was already the "Close my loan" loan (no EMI) with its Paying back row and Log on
Status. Now what's left on every loan with no EMI comes off Overall, so Outstanding includes it
too, and each payment logged brings it down. This month is unchanged (none of it is due now)
and it isn't added to Due this month. `moneyStatus` gains `payingBack`. Unit test added; lint,
typecheck, unit and Python tests pass. e2e not run here (no Docker); its wording was updated.

## Status: could you clear every card today? 20 Dec 2026

Owner: Overall kept falling while paying back family, and Personal can't work when you pay for
others and get it back. Status is now built on one rule (see DECISIONS):

- **Big card:** "Could you clear every card today?" with "Yes, ₹X spare" or "₹X short", and the
  working underneath: In your bank (tap it to update the balance), On your cards, Other bills
  this month, Spare or Short. Money coming back to you is a line under it, not counted. A note
  says card EMIs not billed yet aren't counted. When short, a tip under the card.
- **Paying back:** each loan with no EMI (money owed to family) gets one small row under the
  big card: "₹58,765 left", a thin bar, "₹8,235 repaid of ₹67,000", and Log, which opens the
  loan's payments sheet. Not counted in the big number. (A monthly plan with a new
  `loans.monthly_plan` column was built first; the owner preferred this row, so the plan, its
  migration and column were removed before reaching the hosted database.)
- **Due this month** replaces Debit (same rows, swipe or tick to mark paid). Card bills say
  they're already counted in On your cards.
- **Coming back to you** replaces Credit: money owed to you, each with Got it (marks it done).
- Trimmed the same day (owner): no "₹X out since" line under In your bank (the moves are in the
  bank sheet), Other bills this month only shows when it isn't ₹0, and no note about card EMIs
  not billed yet (they're still left out of On your cards).
- Overall, This month and Outstanding are gone from the card. `moneyStatus` gains `clear`,
  `cardsOwed`, `otherBills` and `comingBack`; `afterAll` stays for now.
- Unit tests for the new number; e2e updated for the new wording and covers the Paying back row.

## Status card back to Overall, 21 Dec 2026

Later the same day (owner): In your bank is back on the card, underlined, tap to update. It shows
the balance the bank emails keep up to date. The Bank quick button stays. e2e back to tapping In
your bank.

Same day (owner): the In your bank row is off the card too, since the balance updates from
bank emails. The Bank quick button under the card opens the bank sheet to fix it by hand; the
card says "Bank balance not added yet" until there is one. So the row under Overall is This
month and Outstanding.

Owner asked for the earlier card: big Overall number (left or short), "₹X left with future
EMIs" under it, then In your bank (still underlined, tap to update), This month and
Outstanding in one row. The working rows (On your cards, Other bills, Spare) and "Yes, ... spare"
are gone. Money coming back to you counts in Overall, not This month. I have extra money fills
what the big number is short. e2e updated for the new card; not run here (no Docker).

## On my mind off Goals, What you owe smallest first, 21 Dec 2026

- Owner asked to remove On my mind (money worries) from Goals. The section, its component and
  its e2e steps are gone. Wishlist keeps the shared list code and the `mind_items` table;
  any saved worries stay in the database and in backups, just not shown.
- What you owe on Goals is sorted smallest balance first, always (was largest first).
- A loan's sheet drops the "Update this loan even if its payoff goal has been deleted" note and
  gains Edit details: the name, plus EMI, EMI day and interest rate for a loan with an EMI
  (`updateLoanDetails`, owner-scoped). View payoff goal is gone from the sheet too (owner), so
  Delete loan now also deletes the loan's payoff goal (linked investments stay) instead of
  refusing while one is linked.
- Lint, typecheck, unit and Python tests pass. e2e not run here (no Docker).

## Coming back to you counts in the big number, 20 Dec 2026

Owner asked for money coming back to you to count in the overall. It is now a "Coming back to
you +₹X" row in the big card's working (only when there is some) and is added to Spare or
Short; `moneyStatus().clear` includes `comingBack`. The old "not counted until it lands" line
and the "would cover this once it lands" tip are gone, so being short shows the plain tip. What
"I have extra money" fills for the short is smaller by the same amount. Got it removes it from
the number (the bank balance carries it once it lands). Unit test and e2e updated; lint,
typecheck, unit and Python tests pass. The e2e was not run here (no Docker in this container).

## Wishlist tab, 20 Dec 2026

Owner asked for wants in their own tab with a good name and a short analysis on top. A fourth
tab, **Wishlist** (`/wishlist`, gift icon), lists the wants from On my mind (same `mind_items`
rows, `kind = 'want'`), so nothing was moved or lost. On my mind on Goals now holds worries only,
and each sheet adds its own kind (the Want/Worry switch is gone).

The top card is up to four plain sentences from `wishlistSummary` in `lib/mind.ts`: how many
wants, what the priced ones add up to against a month of Personal (from the saved budget), the
oldest want if it has waited 30 days or more ("may be worth making it a goal") or "fairly new"
otherwise, how many wants became goals, and the cheapest one. No AI: the notes are typed text
(AGENTS rule 2). Loaders moved to `lib/mind-data.ts`. Unit tests and e2e cover it.

## On my mind, 20 Dec 2026

Owner asked for a place to dump money wants and worries so they stop going round in their head.
Goals has an "On my mind" section under the goals list. Add opens a sheet: Want or Worry, a line of
text, then a rough price (want) or "What would fix it" (worry), both optional. A want with a price
shows how it compares with a month of Personal ("About 2 months of Personal"). Tap a note to edit
it, mark it Handled, Make it a goal (opens New goal with the name and price filled in; saving the
goal moves the note to Dealt with) or Let it go (delete, tap twice). Dealt with folds under the
list, each with Put back. No reminders and no AI (see DECISIONS).

- New table `mind_items` (text, kind, price, fix, status), RLS like every table; migration
  `20261220083718_mind_items.sql`, case in `tests/integration/rls.test.ts`, in the backup as
  `on-my-mind.csv`.
- `lib/mind.ts` (pure: sizing and order, unit tested), `lib/mind-actions.ts`,
  `components/on-my-mind.tsx`. `/goals/new` reads `?name=&target=&from=`.
- e2e covers add, handled, and make it a goal. Hosted migration applied 20 Dec 2026.

## Cashback card on laptop, 20 Dec 2026

Owner: the "5% cashback this month" card looked stretched on the web. From 1024px each card is
now its own tile (muted background, padding) side by side, the earned amount is bigger than "of
₹1,000", and the header shows the total earned across cards. Phone layout is unchanged apart
from the bigger earned amount. Checked at 375, 1280 and 1920px.

## Payday removed, 20 Dec 2026

The owner didn't need it: the "Got paid? Add fixed costs to To pay" line on Status, its Undo and
the salary check are gone (code reverted). Migration `20261220080131_drop_payday_batch.sql` drops
`runway_items.batch` (applied to the hosted project the same day; it held no rows).

## Fund update from emailed CAS, 19 Dec 2026

Owner asked: CAS statements that arrive by email should update funds without uploading, with a
small line on Status and a Review button. Nothing saves until the owner confirms.

- The Gmail script (`lib/gmail-script.ts`) also looks for PDFs with "CAS" or "consolidated" in
  the name or subject from CAMS, KFintech, NSDL and CDSL (`CAS_SENDERS`, last 10 days, Trash
  included) and posts each one, base64, to `/api/cas_email` with the email key. Read ones get the
  label `Tracker/CAS`. A wrong password leaves it unlabelled, so it's tried again next run.
- `api/cas_email.py` (`api/_casemail.py`) checks the key (`check_alert_key`) before reading,
  tries each password in the Vercel env var `CAS_PASSWORDS` (comma separated), reads it with the
  same `_casreader` as uploads (fund-level only: no PAN, folio or names), and saves it with
  `ingest_cas_statement`. The PDF is never stored. No AI.
- Migration `20261220073345_cas_from_email.sql`: table `pending_statements` (owner read, update,
  delete; rows only come from the RPC), RPCs `check_alert_key` and `ingest_cas_statement`. RLS
  case added.
- Status shows "Fund update from CAMS (18 Nov 2026). 12 holdings" with **Review**
  (`components/fund-update.tsx`, `loadPendingStatement`). Review opens `/import?statement=<id>`,
  which skips the upload and goes straight to the usual review. Saving marks it done; "Dismiss
  this statement" waves it away. Either also closes older ones still waiting.
- Migration applied to the hosted project on 20 Dec 2026 (RLS on, 3 owner policies, anon can't
  read the table; the two key-checked functions show the same advisor warning as the other
  email functions). Owner setup still to do: add `CAS_PASSWORDS` in Vercel (PAN in
  capitals for NSDL and CDSL; for CAMS mailback, the password you choose when asking, so use the
  same one), then Settings, New script, and paste it into the Gmail script project.
- Found in Gmail (19 Dec): the only CAS so far is a CAMS mailback from 18 Nov. No monthly NSDL or
  CDSL CAS has arrived. The CDSL "Extended eCAS" email is about adding bank deposits, not about
  monthly CAS.

Verification: Python tests for the endpoint, unit test for the script, RLS suite, the endpoint
run against the local database (saved once, repeat skipped, wrong key refused), and a browser
check at 375px: the line on Status, Review into the matched review, Dismiss clears it.

## Design fixes from an Apple guidelines review, 17 Dec 2026

- **Tap targets at 44px.** Buttons and inputs are 44px tall (`h-11`); small buttons keep their
  look with an invisible taller tap area. The Settings gear, accent circles, Open Ask, Privacy
  policy, Delete account, the Equity and Debt bar and "1 reached" all reach 44px.
- **Automatic theme.** New first choice in Settings, Look: White when the phone is in light mode,
  Black in dark mode, switching live. New accounts start on it; a saved choice stays. An inline
  script in `app/layout.tsx` (`AUTO_THEME_SCRIPT` in `lib/theme.ts`) swaps `auto` for `white` or
  `black` before the page paints. Migration `20261217100000_theme_auto.sql` allows `auto` and
  makes it the default: it must be applied to the hosted database before Automatic can be saved.
- **Text follows the iPhone's text size.** On touch screens `1rem` uses `-apple-system-body`, so
  the app grows with Larger Text. The default on iPhone is 17px, a little bigger than before.
  Fields never go below 16px on touch screens (`app/globals.css`, end): with a smaller iPhone
  text size, iOS zoomed the page when you tapped a field and left the tab bar mid-screen.
- **Status tab.** Gauge icon instead of a card, and its loading title says Status (was Cards).
  The unused Home skeleton is gone.
- **Field edges.** `--input` is darker in every theme (3:1 or more on cards). Beige muted text is
  darker too (4.9:1 on muted chips).
- **Deletes.** Every delete works the same way: red "Delete ..." first, then "Tap again to
  delete". Deleting a card no longer uses the browser's confirm box.
- **Copy.** "Total O/S" is "Outstanding", "Extra" is "Extra money", "Update" is "Update values".
  When This month and Overall are equal, Status shows the number once as "This month and
  overall".
- **Phone header.** No logo bar: the page title starts at the top with the Settings gear level
  with it. A thin strip behind the status bar keeps scrolled content off the clock.

## Budget: EMIs are lines you edit, 16 Dec 2026

Loans no longer add their EMIs to Budget (owner). The EMIs Budget showed become ordinary lines
under Each month with the same name and amount (a changed EMI keeps your amount), so Personal
doesn't move. Tap one to rename, change or delete it, like a fixed cost. A loan added later adds
nothing. `emisAsLines` in `lib/simple-budget.ts` does the switch on read; it is saved with the
next Budget change (`emisByHand` in the sheet). After that `readBudgetSheet` stops adding loan
rows, so Your plan and emergency targets count them as fixed costs. Budget ideas switch the same
way.

## Goals: no "Let the app pick instead", 16 Dec 2026

The goal money sheet no longer has "Let the app pick instead" (owner). Unticking everything and
pressing Save still clears your links, and the app fills the goal again.

## Budget: no arrows in Save and invest, 16 Dec 2026

Goals with two or more investments have no arrow: tap the goal's name to open or close them.
Every amount (goal totals, investments under a goal and Total) is flush right. e2e checks a
folding goal and a one-investment goal end on the same edge.

## Status card: one big number, 19 Dec 2026

Safe to spend (tried earlier today) is reverted at the owner's request. The old card is back,
simpler (owner: less info, more style, less to think about):

- One big number: **Overall** (credit after everything outstanding), or This month until a card
  has an outstanding typed. Bigger type, "left" or "short" smaller beside it, green or red.
- The "with future EMIs" line stays under it, small.
- One quiet row underneath: This month (hidden when it equals Overall) and Outstanding.
- **Due now is gone** from the card: Debit's Total just below shows it. e2e now reads it there.

## Fund goals, 19 Dec 2026

A new goal type, **Fund** (owner): a pot you put a set amount into each month, with no target
or date, like a fun fund.

- New goal, Fund: just a name and Each month. Stored as `goal_type` `savings_fund`, target 0,
  no date; the amount is `planning_settings.fundMonthly`.
- Goals list: "₹X saved · ₹Y a month", no % bar, no reach line, no Required a month box. Link
  money to it with Choose investments, like any goal; spending from it is just lowering that
  holding's value.
- Budget: its Required a month is the monthly amount, so Save and invest gives it exactly that
  (in Goals order). It never takes what's left over (`fixed` in `lib/save-split.ts`).
- Left out of: the Goals card's saved total and on track count, Extra money and every
  shortfall (`goalNeed`, `monthlyShortfall`, auto-allocate). Ask sees it as a fund with no
  target.
- Code: `trackFund` in `lib/tracker.ts`; tests in `tests/unit/fund-goal.test.ts`; e2e creates
  one and checks it on Budget.
- Migration `20261219090000_savings_fund` (adds the enum value) is applied to the hosted
  project (19 Dec 2026).

## Loans only under What you owe, 19 Dec 2026

- The owner merged the two loan lists on Goals: Loans to close is gone, What you owe stays (it
  has the total, card EMIs and the loan sheet). Log payments on a no-EMI loan (like the family
  loan) there: tap it, Payments. Loan goals still exist and still feed Budget and Extra money.
- A payoff goal shows on Goals only when opened from a loan's sheet ("View payoff goal") or
  just created, under "Payoff goal", with its saved-to-close money, Edit and Delete.
- Fixed: "View payoff goal" now closes the loan sheet and opens the goal (the list kept its old
  open goal on an in-app link).
- Goals with no SIP no longer say "No SIP on this goal yet, so no reach date"; the line is blank.

## 5% cashback on Status, 19 Dec 2026

Status has a small "5% cashback this month" card right under the summary (outstanding). Only
the 5% buckets show (owner): SBI PhonePe Online and Millennia Partner brands. Each has cashback
used of its cap as a thin bar and "₹X more to spend before the cap", or "Cap reached" in
orange with "Use another card". Tap a card for its full cashback page (all buckets, past
months). Cards without a 5% bucket are left out; the card hides when none has one. Same maths
as the cashback page (`cashbackUse`), loaded by `loadCashbackCaps` in `lib/data.ts`. No data
changes.

## Cashback this month, 15 Dec 2026

SBI PhonePe and HDFC Millennia have a "Cashback this month" link on their card page. It opens
`/cards/[id]/cashback`: for the calendar month (IST, 1st to month end) each cashback bucket shows
cashback earned of its cap, spend of the spend that fills the cap, and how much more still earns
cashback, or "Cap reached. Use another card". Arrows go back to past months.

- Buckets live in `credit_cards.cashback` (jsonb). "Set up cashback" opens a form prefilled from
  the bank terms the owner shared (`cashbackPreset` in `lib/card-cashback.ts`); nothing is saved
  until Save. SBI: Bills via PhonePe 10% up to ₹1,500, UPI 1% up to ₹2,000, Online 5% up to
  ₹1,000. Millennia: partner brands 5% up to ₹1,000, other spends 1% up to ₹1,000. Insurance
  is left out.
- A spend goes to the bucket you moved it to, else UPI if SBI's email says "via UPI"
  (`card_transactions.via_upi`, read by `parseCardAlert`), else the first merchant-name match,
  else Everything else. Tap a spend to move it or mark it No cashback (`card_transactions.bucket`,
  the only column the owner can update).
- Only spends from alert emails count. Cashback is rounded down per spend; it's an estimate.
- Spends saved before this change have no UPI flag; move those by hand.
- Migration `20261215123123_card_cashback` is applied to the hosted project (15 Dec 2026):
  columns, bucket-only update grant, owner policy and the new `ingest_card_alerts` checked.

## Loan payment log: tidier rows, 15 Dec 2026

Each logged payment shows what it was for (the note, or the date without one) with the date in
small type under it, then the amount and a bin icon on one line on the right. First tap on the
bin turns it into a red Remove; the second removes. e2e checks the amount and bin line up.

## Budget: goals with one investment don't fold, 14 Dec 2026

In Save and invest, only a goal with two or more investments has the arrow and opens to show
them. With one (or none) the row is just name, need and the underlined total (tap to edit); an
empty space keeps the amounts lined up. Opened, the investment amounts end exactly under the
goal's total (e2e checks the right edges match).

## Extra money covers what Status is short first, 14 Dec 2026

- A one-time amount in I have extra money first fills what Status is short ("Keep in the bank",
  `bankFirst` in `lib/goal-split.ts`); the rest goes to goals in the usual order. Short is the
  Overall figure (EMIs not billed yet left out), or This month until a card has an outstanding
  typed. Monthly amounts skip this: they're SIPs on Budget. Nothing is saved.
- The sheet no longer shows "Goals still need ₹X more after this" or the explanation paragraph
  under the split (owner removed them).

## Status: three quick buttons, 14 Dec 2026

Credit and To pay round buttons removed: the + Add on the Credit and Debit lists opens the same
sheets. Status keeps Add bill, Bank and Extra. `?do=credit` and `?do=to_pay` links still work.

## SBI UPI spends read from email; milestone tidy-up, 14 Dec 2026

- SBI card UPI spends (RuPay on UPI) were skipped: their alert says "ending with 6348 ... on
  13-12-26 via UPI" where card spends say "ending 6348 ... on 13/12/26". The SBI pattern in
  `lib/card-alerts.ts` now takes both. This was the owner's gap on 14 Dec: the app showed
  ₹63,948, the bank ₹65,323; five missed UPI spends add up to the ₹1,375. Sync now picks up
  any still within the script's 3-day window.
- Milestones: a reached target no longer shows "₹X of ₹Y eligible spending" or "Counted
  from ...".
- Removed "Spent so far, from the bank" (row, sheet, `saveBankSpent`, and milestones counting
  from it). No card had a value saved, so no numbers move. The `bank_spent` columns stay in the
  database, unused.

## Extra money on Status; cards snap to the page gutter, 14 Dec 2026

- I have extra money is a quick button on Status ("Extra"), opening the same sheet.
  `/goals?do=extra` and `/goals/budget?do=extra` forward to `/cards?do=extra`. Budget no longer
  has it.
- Your cards on a phone: the row runs to the screen edges so cards peek in, but with no snap
  padding the browser snapped the first card flush against the left edge. `scroll-px-4` makes
  cards snap 16px in, the page gutter. e2e adds a second card and checks the first lands at 16px
  (it was 0 before the fix).

## No + button; Plan a withdrawal removed, 14 Dec 2026

- The + button is gone (phone and laptop sidebar). Every action is on its page: Status has Add
  bill, Bank, Credit and To pay; Goals has New goal, Update and Import (new, replacing the
  Budget button that repeated the tab) plus Add an investment or saving under What you own.
  `components/quick-add.tsx` now only holds the `useQuickAction` event plumbing; `?do=...` links
  still open sheets.
- I have extra money moved off Goals (now on Status, see above).
- Plan a withdrawal is removed with all its parts: the `/assets/withdraw` page (redirects to
  Goals), `withdrawal-planner.tsx`, `lib/withdrawal-plan.ts`, `lib/holding-access.ts`, Ask's
  withdrawal answer and starter, and their tests. `lib/withdrawal.ts` stays: it keeps the
  invested amount right when a statement shows money taken out of a fund.

## Budget: Save and invest split by goal, 14 Dec 2026

- Save and invest now shows only your goals, in the Goals order, each with the holdings linked to
  it on Goals (not ones marked no new money). It fills itself (`splitSave` in
  `lib/save-split.ts`): each goal gets up to its Required a month, shared equally by its
  holdings; anything left goes to the last goal. Amounts round to ₹100, first per goal, then per
  holding; the last one takes the remaining digits, so the total is exactly Save and invest.
- Each goal is folded to its name, need and total; tap it to see its investments. Every amount
  (the goal's total and each investment's) is underlined like other editable amounts; tapping any
  of them opens one sheet with every amount under that goal; what you save stays ("Set by
  you") and the rest fills around it. "Let the app set this" hands the goal back. A goal with no
  holding has a single amount, stored as a line with `wholeGoal` (key `ON_GOAL`). Amounts you set are stored as save lines with a
  `holdingId`; the server checks the holding and goal are yours and drops them if either is gone.
- At least ₹100 anywhere: an amount the app works out that would be ₹1 to ₹99 goes to the
  investment before it (so the last one can end in odd digits, like ₹21,076).
- When Save and invest drops below the amounts you set (a salary cut), they're cut from the last
  goal backwards until they fit, with a note saying by how much. Nothing goes negative.
- Removed: free-form Save and invest lines (Add a line), the Mutual funds row and its fund
  picker, and Fill from goals. Old lines aren't shown and are dropped on the next save.

## Personal is fixed, Save and invest takes the rest; Goals card tidied, 14 Dec 2026

- Budget: Personal is now the number you set (`personal` in the sheet and in ideas). Save and
  invest is salary less fixed costs, EMIs and Personal (`settle` in `lib/simple-budget.ts`), so a
  raise, a cheaper cost or a closed loan goes to Save and invest. Setting Save and invest (or Fill
  from goals) moves Personal to match, and it stays there. Older budgets work out Personal from
  their Save and invest on first read. Save and invest never goes below zero. Stored Save and
  invest is updated on every save, so other pages follow after the next edit.
- Budget ideas compare Save and invest as well as Personal ("Save and invest +₹X a month").
- Removed What your goals need from Budget (`goal-needs.tsx` deleted). Fill from goals still uses
  each goal's Required a month.
- Goals card: two halves of the same shape, Net worth (own and owe bar) and Saved for your goals
  (progress bar, % of target, reached count). Side by side on a laptop, stacked on a phone. The
  "Down ₹X since" line is gone, so Goals no longer loads net worth history.
- Choose investments: when the app picked a goal's holdings, they start ticked, with a note to
  Save to keep them. Before, they showed unticked, which looked like nothing was on the goal.

## Budget: Fill from goals, 14 Dec 2026

- Save and invest has "Fill from goals". One amount (your Save and invest, or if that's ₹0, what
  goals and other lines want, capped at what's left after fixed costs and EMIs) goes to each goal
  in the Goals order, up to its Required a month; then your other lines up to what they had; the
  rest is Mutual funds. Goal lines move to the top; a goal with no line gets one named after it.
  The sheet shows the result and saves on Save (works inside a budget idea too).
- `fillFromGoals` in `lib/simple-budget.ts`, tested. What your goals need on Budget now lists
  goals in the Goals order too.
- Deleting a Save and invest line inside an idea is now covered by e2e; it worked in testing.

## Goals: choose only unassigned holdings, and a reach date from your SIPs, 14 Dec 2026

- Choose investments lists only holdings on no other goal (plus ones already on this goal), and
  says how many are hidden. Nothing moves from one goal to another from this sheet any more.
  `setGoalHoldings` still moves a holding if asked; only the sheet filters.
- Each saving goal has one line under its bar: "At ₹X a month, you reach it by Mon YYYY", then
  "on time" (green) or "N years M months late" (amber) for dated goals. ₹X is the SIPs on that
  goal; the goal's expected return is used. No SIP: "No SIP on this goal yet". Loans, bills
  funds and reached goals show nothing. `lib/goal-reach.ts`, tested in `goal-reach.test.ts`.

## Goals card: no monthly gap or loans line, 14 Dec 2026

The owner removed "₹X a month going in / Needs ₹Y more a month" and "₹Z left on N loans" from the
dark card on Goals. The monthly gap stays on Budget (What your goals need) and loans under Loans
to close and What you owe. The card keeps net worth, saved for your goals and the on track count.

## Repaid bar on loans with no amount borrowed, 14 Dec 2026

Loans to close on Goals showed no bar when the amount borrowed wasn't recorded (like a family
loan). They now use logged payments, the same rule as What you owe: paid out of what's left plus
what's paid (`loanRepaid` in `components/goal-list.tsx`). No payments logged, still no bar.

## Net worth joined Goals: three tabs, 14 Dec 2026

- Tabs are Status, Goals and Budget. Goals now holds everything Net worth had: the dark card
  shows net worth (own, owe, change in the last month) above Saved for your goals; then the goal
  list; then What you own (by asset, every holding, add one), What you owe and Not linked to a goal.
  Laptop: goals on the left, the rest on the right.
- An open goal shows Required a month beside your SIPs (`RequiredLine`, moved from the old Goals
  view) and each holding under it is a button that opens it to edit (`Edit <holding> in <goal>`).
- `/assets`, `/assets/net-worth` and `/portfolio` redirect to `/goals`; `/assets/withdraw` stays.
  The + menu on Goals has Add an investment or saving (`/goals?do=add`). Removed: the assets page,
  `NetWorthHero`, the Goals/Asset toggle and `GoalHoldings`, and the `from=portfolio` / `from=networth`
  return links.
- e2e updated and passing (375px and 1280px).

## Money: three cards at a time on a laptop, 14 Dec 2026

From 1024px, Your cards shows three card faces in one row. With more than three, arrows on the
sides slide to the rest (`CardRail` in `components/money-board.tsx`). Phones still swipe.

## Budget saves when a linked goal was deleted, 14 Dec 2026

Saving any budget row failed with "A goal, fund or loan has changed" because a Save and invest
line still pointed at a deleted goal. `checkSimpleBudget` now unlinks deleted goals and drops
deleted funds and loan EMI overrides instead of refusing. Ownership is still checked: only ids
that are yours are kept.

## Marking a card bill paid takes it off the outstanding, 14 Dec 2026

- ICICI sends no payment email, so payments can't come from email. Instead `setBillPaid` (`lib/cards-actions.ts`) adds a "Bill paid" credit for the bill's amount to that card (`card_transactions`, kind credit, `source_id` `bill-paid:<bill id>`), dated now. The live outstanding already subtracts credits after the typed amount, so it drops at once. Undo removes the credit. A double tap still adds one credit. If the credit can't be saved, the tick is put back. Until the migration is on the hosted database (insert refused with 42501), Mark paid works as before without the credit.
- Credits never count toward milestones (they only count spends). The credit shows in the card's email list as "Bill paid".
- A bill paid before the outstanding was last typed doesn't count (the typed amount already reflects it).
- Migration `20261214090000_bill_paid_credit.sql`: an insert policy that lets the owner add only a credit whose `source_id` is one of their own bills on that card. Spends still only come from the email function. RLS cases added.
- Hosted: migration applied 14 Dec 2026 (owner agreed). The November Amazon Pay ICICI bill, marked paid before this existed, got its ₹19,530 credit by hand; the card's live outstanding went from ₹19,630 to ₹100.
- Verification: lint, typecheck, 433 unit tests, 21 Python tests, 74 RLS tests and the e2e happy path pass.

## Budget: What your goals need, 13 Dec 2026

- New section under Save and invest (`components/goal-needs.tsx`): Goals need (total Required a month), Your SIPs and Save and invest side by side; a line saying whether Save and invest covers it; then each goal with Required a month, Your SIPs and "₹X more" / "₹X extra" / "Covered". Same numbers as Net worth's goal cards (`goalHoldings`). Goals with no date and loans their EMIs close are left out.
- When Save and invest is short, "Set to ₹X" opens the Save and invest sheet filled with the total; nothing changes until Save. Tapping a goal opens Net worth to change its SIPs.
- Verification: lint, typecheck, 433 unit tests, 21 Python tests and the e2e happy path pass. Checked at 375px with no overflow.

## Net worth Goals view: required a month, 13 Dec 2026

- Each goal card in By goal shows "Required a month" (the same `goalRequiredSip` number as the goal card: rounded up to ₹500, employer-paid EPF/NPS taken off) beside "Your SIPs" (that goal's share of your own SIPs). Under it, in amber "₹X more", or in green "Covered" / "₹X extra". Goals with no date say to add one. Loans their EMIs close show nothing.
- Fields `required` and `ownMonthly` on `goalHoldings` groups. No database change.
- Verification: lint, typecheck, 433 unit tests, 21 Python tests and the e2e happy path pass. Checked at 375px with no overflow.

## Net worth: Goals view instead of Instrument, 13 Dec 2026

- What you own opens on **Goals** (switch: Goals | Asset; Instrument is gone). The bar and its rows split the money by goal, plus Not linked to a goal; tapping one shows only that goal below.
- Below, **By goal** (`components/goal-holdings.tsx`) lists each goal in the Goals order as a card: icon, money on it, a progress bar, "X% of ₹Y · ₹Z/mo" and its status chip. Under it are the holdings paying for it with that goal's share of value and SIP ("50% of it" when shared). Tap a holding to edit it and its share for that goal (Remove from goal is there too); "Add to <goal>" adds a new or existing holding. Each goal card folds on tap.
- Not linked money stays in the page's own Not linked section (with Link); the list shows it only when that part of the bar is picked.
- Grouping is `goalHoldings` in `lib/goal-holdings.ts`. Finished goals and loans their EMIs close are left out unless money is linked. No database change.
- Verification: lint, typecheck, 432 unit tests, 21 Python tests and the e2e happy path pass (it now edits Index SIP from under its goal). Checked at 375px and 1280px with no overflow.

## Repaid bar for loans with no EMI, 13 Dec 2026

- A loan with no EMI has no amount borrowed saved, so What you owe showed only "No EMI" and no bar. Now, once a payment is logged, the bar counts from what was owed before the first logged payment (today's balance plus logged payments): "₹2.1K repaid of ₹67K". Loans with an amount borrowed are unchanged. Code: `repaidBar` in `lib/loans.ts`, used by `components/owe-list.tsx`. No database change.
- Verification: lint, typecheck, 430 unit tests, 21 Python tests and the e2e happy path pass.

## I have extra money: date order, the rest to the furthest goal, 13 Dec 2026

- New order for extra money (`splitAmount` in `lib/goal-split.ts`): the emergency fund, then bills funds, then every other goal by date, nearest first. Goals with no date come last. Each goal gets what it still needs before the next one gets anything. The Goals page order is unchanged.
- Whatever is left after every goal is covered goes to the goal with the furthest date (`furthestGoal`), even if it is already on pace. Reached goals and goals with no date never take the rest. The sheet labels that goal "Furthest goal: gets the rest". Money is only left unassigned when no dated goal exists.
- Ask's amount answers use the same split and say which part is the rest.
- Verification: lint, typecheck, 428 unit tests, 21 Python tests and the e2e happy path pass.

## Lounge visits removed, 12 Dec 2026

The owner doesn't need them. Gone: the lounge section on each card page, `/cards/[id]/lounges`
(now redirects to the card), free visit allowances, the visit log, lounge rules read from
brochures (and the brochure prompt asking for them), Ask's lounge answers and starter question,
the "Quarterly lounge unlock" milestone preset, and lounge visits in the backup.

- Removed `lib/card-lounges.ts`, `components/card-lounges.tsx`, the lounge page and their tests.
- Migration `20261212100000_remove_lounges.sql` drops `card_lounge_visits`,
  `credit_cards.lounge_allowances` and `lounges_per_quarter`, and strips `lounges` from
  `feature_details`. It deletes data, so it goes to the hosted database only once the owner says.

## Budget: where the salary goes, 12 Dec 2026

- The Personal card on Budget now shows a split bar and three shares of salary: Expenses (fixed
  costs and EMIs), Save and invest ("Savings" on phones) and Personal, each as a percent and an
  amount. Percents add up to 100 (`budgetShares` in `lib/simple-budget.ts`). Salary sits top
  right.
- The big "Just an idea" card on a budget idea is now one slim line: "Idea: Personal +₹X a
  month" with Use this budget and Rename.

## Bank balance from Kotak's daily balance email, 12 Dec 2026

- Kotak's "Account Balance - Daily" email now sets the bank balance each morning, using the
  combined available balance (`parseBankBalance` in `lib/bank-alerts.ts`, saved by the
  `ingest_bank_balance` function only when it's newer than the saved balance). Payments after
  the email's time come off it. Under Bank it says "From the bank's email" with the date.
- UPI money in ("successfully credited ... from ...") is now read too. It was missed before, so
  the balance was short by those amounts.
- No Gmail script change: the script already sends every email from Kotak's alert sender.
- Migration `20261212090000_bank_balance_email.sql` (adds `settings.bank_balance_emailed` and
  `ingest_bank_balance`) is on the hosted database (applied 12 Dec 2026).

## Tab bar stuck mid-screen, second fix, 10 Dec 2026

Seen again on the iPhone home-screen app: the tab bar and + sat partway up Status with the page
showing below them. The scroll nudge from 8 Dec wasn't enough. `AppTabs` now measures the gap
between the layout bottom and the visible bottom (`visualViewport` height and offset against
`innerHeight`) and moves both bars down by it through `--tabs-drop`. It never moves them up, so
they don't ride on the keyboard. It re-checks on viewport resize and scroll, focus leaving a field,
returning to the app and page show. Unconfirmed on a device. No migration.

## Bank balance from Kotak alert emails, 10 Dec 2026

- The Gmail script now also sends Kotak's transaction alerts (`bankalerts@kotak.bank.in`). Money
  out (UPI debits) comes off the bank balance on Cards and money in (NEFT credits) goes on, until
  the owner types the balance again: the typed balance is the checkpoint, like card outstanding.
  AutoPay reminders and anything else unreadable are skipped. Saved on their own (owner, 10 Dec
  2026), the second exception to confirm-before-save.
- The Bank row shows "₹X out, ₹Y in since <date>"; the Bank sheet lists each one (who, when,
  amount). While bank emails are coming in (any in the last 14 days), "Also take ₹X off the bank"
  on a paid bill is hidden so a payment isn't counted twice.
- Code: `lib/bank-alerts.ts` (`parseBankAlert`, `bankCutoff`, `bankNow`), the sync route reads
  card alerts first, then bank ones, and calls `ingest_bank_alerts`. `loadBank` returns the live
  balance. `saveBankBalance` stamps `settings.bank_balance_at`.
- Migration `20261210120000_bank_alerts.sql` (table `bank_transactions`, `bank_balance_at`,
  RPC `ingest_bank_alerts`). Applied to the hosted database 10 Dec 2026. RLS test and e2e (posts two Kotak emails
  to the sync route, checks the balance and list, retypes it) added.
- Owner setup: copy the script again from Settings, run `setUp`, redeploy as a New version.
- Later: a daily balance email would set the balance on its own (needs a sample). Other Kotak
  formats (IMPS, debit card, ATM) are skipped until a sample arrives.

## Log payments on a loan with no EMI, 10 Dec 2026

- Net worth, What you owe, tap a no-EMI loan: a Payments section shows what's left and takes
  Amount paid, Paid on (today or earlier) and an optional note. Log payment takes the amount off
  what's owed. The log below lists each payment (date, amount, note) and the total paid; Remove
  (tap twice) puts that amount back. Paying more than is owed is refused. At ₹0 the loan closes
  and leaves the list, like any repaid loan. EMI loans don't show it (they use Mark paid).
- Stored in `loan_payments` with new columns `kind` (`emi` or `repayment`) and `note`. The old
  one-payment-per-due-date rule now applies to EMIs only (partial unique index), so two payments on
  one day are fine. `undoEmiPaid` only looks at EMI payments. Actions `logRepayment` and
  `removeRepayment` in `lib/loans-actions.ts`; `loadRepayments` in `lib/data.ts`.
- Migration `20261210110000_loan_repayments.sql`, applied to the hosted database 10 Dec 2026
  (the 3 existing EMI payments became `kind = emi`). e2e logs, checks the balance and the over-pay
  message, then removes it.

## Net worth: up or down since last month, 10 Dec 2026

- The Net worth card shows "Up ₹X since 10 Nov" (or Down) under the number, from
  `net_worth_history`: the latest record against the last one on or before a month ago, or the
  oldest if at least a week old. Nothing shows with too little history or no change. Uses the
  existing `loadNetWorthHistory` and `netWorthChange` (unit tested in `home.test.ts`).
- History records change only when holdings or loans are saved, so EMIs ticking down between saves
  don't move the chip until the next update.
- Owner: milestone pace on each card and "Updated N days ago" next to Bank aren't wanted; removed
  from the ideas list.

## Monthly backup, 10 Dec 2026

- Settings has a Backup card: "Download backup" gives `tracker-backup-yyyy-mm-dd.zip`, one CSV
  per table (goals, holdings, loans, cards, bills, spends, Debit and Credit, budget, net worth
  history, settings, profile and more; list in `BACKUP_TABLES`). Read with the owner's session, so
  RLS applies. The Gmail script key, AI logs and old plan snapshots are left out.
- CSVs open in Excel or Google Sheets (BOM for ₹; text starting with = + @ gets a leading ' so it
  can't run as a formula). The zip is written in code (`lib/backup.ts`, stored, no library).
- The download saves the day in `settings.backup_on` (migration
  `20261210100000_settings_backup_on.sql`). Status shows "Time for this month's backup." when
  there's none yet or the last is a month old. Applied to the hosted database 10 Dec 2026.
- Picked a download over writing into a Google Sheet: no Google access or keys needed.
- In the installed app on iPhone a plain file link opened a preview with no way back (owner saw
  it). `components/backup-button.tsx` now fetches the zip and, on a phone, opens the share sheet
  (Save to Files); elsewhere it downloads from a blob. The page never navigates away.
- "Hide amounts" removed from the ideas list (owner, 10 Dec 2026).

## Removed old Home, radar and unused tables, 10 Dec 2026

- Deleted the old Home (`app/(app)/_home`, `home-sections`, `updates-due`), all of radar
  (`lib/radar`, `api/_radarfiling.py`, `scripts/radar`, its tests and fixtures), and orphans
  nothing imported (`forms/sheet-actions`, `lib/retirement-needs.ts`, `lib/statement/insights.ts`).
  The AMFI NAV reader that fund prices use moved to `lib/amfi-nav.ts` with its tests.
- Tables stay: the owner decided not to drop the unused ones (radar, `income_entries`,
  `insurance_policies`, `month_bills`, `bill_status`, `planned_expenses`). A drop migration was
  written and then removed the same day; types and the RLS test still cover them.
- Kept on purpose: `runway_items` (it holds the Debit and Credit lines), `budget_ratio_plans`
  (the Budget), `allocation_plans`, `goal_allocations`, `expenses`, `income_streams` and
  `portfolio_reviews` (read by `app_snapshot` and goal coverage). The `/radar` redirect stays.

## Loan prepayment check, 10 Dec 2026

- Each loan's sheet (Net worth, What you owe, tap a loan) has "If you prepay": type an amount to
  see Interest saved and how many EMIs sooner it ends, with the new last EMI month. The EMI stays
  the same. Nothing is saved. Loans with no EMI don't show it.
- `prepayment(state, amount)` in `lib/loan.ts`, unit tested; e2e checks ₹2 lakh on the test loan
  saves 34 EMIs.

## Paying a card bill can lower the bank, 10 Dec 2026

- When a card bill is marked paid (swipe or tick on Status), the toast now has a second button,
  "Also take ₹X off bank", beside Undo. Nothing changes unless it's tapped. Tapping it shows
  "Bank balance is now ₹Y." with its own Undo. Only offered once a bank balance is saved.
- In Edit bill (Status and the card page), ticking Paid on an unpaid bill shows an unticked "Also
  take ₹X off the bank balance (now ₹Y)". It applies after the bill saves.
- New `payBillFromBank` in `lib/bank-actions.ts`: reads the saved bill's amount and the bank
  balance, subtracts (or adds back with `undo`). The balance's date is left as it was, since it's
  the app's sum, not a figure from the bank. Card bills only; EMIs and Debit lines don't offer it.
- The toast takes an optional `secondary` action; with one, the buttons sit on a second row.
- e2e taps the new button, checks the bank, then Undo. No database changes.

## This month counts only bank and what's due, 10 Dec 2026

- Status "This month" is now money in the bank minus what's due now (card bills, EMIs, Debit
  lines). Money owed to you (Friend and other Credit lines) no longer adds to it; it still shows
  in Credit and counts in Overall. `moneyStatus().status` is `bank - toPay`. Unit and e2e tests
  updated.
- Removed the "no spends from a card's emails" warning (owner: only HSBC and SBI are used often,
  the others rarely send alerts, and a missing spend can be fixed by hand). `quietCards`,
  `quietWarning` and `emailSpendDays` are gone. The "script stopped" and "unknown card" lines stay.
  No database changes.

## Loans with no EMI, 10 Dec 2026

Per the owner: a credit line, an overdraft or money you owe someone. The loan goal form starts
with "How you pay it back": With an EMI (as before) or No EMI, which asks only "What you owe now".
`saveGoal` takes `loan.noEmi` and stores emi, months left, rate, first EMI and foreclosure as
empty, dated today. `loanState` keeps a no-EMI balance as typed (no EMIs paid, no interest added)
with no next EMI or end date, so it never shows in Budget EMIs, Debit or reminders, but counts as
debt in net worth and on Goals ("₹X left to repay"). Update it with Update loan balance. Owe lists
say "No EMI" instead of "₹0 a month". No migration (EMI columns were already optional). Unit test
in `loan.test.ts`; e2e adds one and checks Budget has no EMI for it.

## Milestones from what the bank says, 9 Dec 2026

The owner got SBI's own milestone figures from its chat (₹3,95,693 spent this card year, fee
waiver at ₹3,00,000 reached, ₹5,00,000 bonus needs ₹1,04,307 more). Cards now have `bank_spent`
and `bank_spent_on` (migration `20261209090000_card_bank_spent.sql`, applied to hosted). When it
was read inside a milestone's period, `milestoneState` counts the bank's figure plus alert-email
spends and EMI purchases after that day, instead of bills, unbilled and EMIs. Same-day spends are
left out (already in the bank's figure). A figure from another card year is ignored. On the card
page, under Milestones: "Spent so far, from the bank" opens a sheet (amount, As on date, "Count
from my bills instead"). Milestone details say "₹X from the bank on date, plus ₹Y spent since."
SBI PhonePe is set to ₹3,95,693 as on 9 Dec 2026. Unit tests cover it; not checked in a browser
(Docker wouldn't start in the container).

## Cards in the owner's order, 8 Dec 2026

Per the owner: HSBC TravelOne, SBI PhonePe, HDFC Millennia, Amazon Pay ICICI. Cards have an
optional `sort_order` (migration `20261208110000_card_sort_order.sql`, applied to hosted and set to
1 to 4 for those cards). `loadCards` sorts by it, then busiest first for cards without one (a new
card goes last). No screen to change the order yet: set `sort_order` in the database.

## Add-on cards count on the main card, 8 Dec 2026

An HSBC alert came in for a card ending 9617: the owner's add-on card on the HSBC TravelOne
account (same limit, same amount due), so it showed as "doesn't match any card". Cards now have an
optional `addon_last4` (migration `20261208100000_card_addon_last4.sql`); `ingest_card_alerts`
matches an alert's ending against `last4` or `addon_last4`. Edit card has "Add-on card, last 4
digits (optional)", which can't be the same as the card's own ending. The owner's HSBC TravelOne
has 9617 set. The script resends 3 days of alerts, so the missed spend arrives on its next run.
RLS test covers an add-on alert.

Also: on a card page, the Sync now result ("1 new spend added.") overlapped the summary card below it. The row had `-my-2`; it is now `-mt-2` (checked in a browser at 375px). While Sync now runs, the note reads "This can take up to 20 seconds." instead of repeating the button's "Checking Gmail".

## Budget ideas, 8 Dec 2026

Per the owner ("when I'm just thinking about something"), Budget has ideas: what-if copies of the
budget. A row of chips under the heading switches between Your budget and each idea; + New idea
names one and copies the budget on screen. On an idea every edit (salary, costs, EMIs, Save and
invest, lines, funds) saves to the idea only, and a card says how Personal compares with your
budget. Use this budget (tap twice) copies the idea into the budget and keeps the idea; Rename
holds Delete idea (tap twice).

- New table `budget_ideas` (id, name, budget JSON in the `SimpleBudget` shape, RLS like every
  table; migration `20261208090000_budget_ideas.sql`, case in `tests/integration/rls.test.ts`).
- `lib/simple-budget-check.ts` holds the budget schema and ownership check, shared by
  `saveSimpleBudget` and `lib/budget-idea-actions.ts`.
- `SimpleBudgetBoard` takes `ideaId`; its sheets save through a context (`SaveTo`).
- The page reads `?idea=<id>`; chips use `router.replace`, so Back leaves Budget.
- e2e covers create, edit, compare, use and delete.

## Tab bar stuck mid-screen after the keyboard, 8 Dec 2026

On the iPhone home-screen app the tab bar and + were seen floating mid-screen with the page
shifted, the gap matching the keyboard's height (after updating the bank balance). Likely the
iOS bug where fixed bars keep the keyboard-open layout. `AppTabs` now listens to
`visualViewport` resize and, when the visible area grows back by more than 100px, nudges the
scroll by 1px and back so iOS lays them out again. Unconfirmed on a device. No migration.

## Debit rows: swipe left to mark paid, 8 Dec 2026

Per the owner, on a phone (`pointer: coarse`) Debit rows have no tick: swipe a row left to mark it
paid (`SwipeToPay` in `components/credit-payment.tsx`). A short drag springs back; past about a
third of the row (or 120px) it pays and the usual toast offers Undo. Vertical scrolling still
works (`touch-action: pan-y`, a swipe only starts on a clearly sideways drag), and the tap that
ends a swipe doesn't open the edit form. EMIs that can't be paid yet don't swipe. The tick stays
on laptops (mouse drags are ignored) and for screen readers on phones (`pointer-coarse:sr-only`),
so the e2e test still clicks it. The Total drops its tick gap on phones. No migration.

## Debit rows: amount beside the name, 7 Dec 2026

On Credit (`components/money-board.tsx`), each Debit amount now sits on the same line as its name
instead of floating in the middle of the row, and is part of the row's edit button. The Total
keeps a right gap the width of the tick (`pr-12`), so it lines up under the amounts. No migration.

## Milestones count EMI purchases, 6 Dec 2026

- The owner's banks count EMI purchases toward milestones on every card. Each card EMI now
  counts at its full amount in the period it was bought (a month before the first EMI), and its
  monthly instalments inside logged bills are taken out so nothing counts twice
  (`milestoneState` in `lib/cards.ts`, `Card.emiPurchases` from the card's EMI loans).
- An instalment belongs to the bill of its month, or the next month's when it falls after the
  statement day.
- The milestone note reads "Counted from N bills, ₹X unbilled and ₹Y in EMI purchases."
- SBI PhonePe: the ₹25,899 EMI (bought about 25 Oct) adds ₹25,899 and takes the ₹4,509
  November instalment out, so both its milestones go up by ₹21,390.

## Card page: lounges by type, bills and milestones tidy-up, 6 Dec 2026

- Lounges: each card has free visits for Domestic and International, each with its own count
  and reset (a month, a quarter or a year; a year is the card year when its start is set, else
  Jan to Dec). The card page shows what's left per type with a "+ Visit" button and a History
  link to `/cards/[id]/lounges` (allowances with Edit, every visit, remove with a cross). The
  lounge fields left Edit card.
- Migration `20261206100000_lounge_allowances.sql`: `credit_cards.lounge_allowances` jsonb
  (null not added, `{}` no access). The old quarterly number moved into Domestic and visits
  with rule `quarter` became `domestic`. `lounges_per_quarter` stays in the table, unused.
- Bills on the card page: newest 5, then "Show older bills (N)" adds 5 at a time.
- Milestones on the card page: "+ Add" sits on the heading (the old full-width row had clipped
  rounded corners); an empty list says so.

## Card page: tidier spends list, 6 Dec 2026

- "Spends since your update" rows: amounts line up on the right, a small cross replaces the
  Remove text, and each spend shows when ("Today, 11:43 am", "Yesterday, 7:05 pm", "4 Dec, ...").
- Bank merchant names are made readable for display (`merchantLabel` in `lib/card-alerts.ts`):
  "AMAZON PAY INDIA PRIVA" shows as "Amazon Pay India", "PYU MYNTRA DESIGNS PRI" as "Myntra
  Designs". The saved name is unchanged.
- e2e adds two email spends to a card, checks the list, then removes them with the cross.

## Card outstanding: time when updated today, 6 Dec 2026

- The card face and the card page show "Updated 11:43 am" when the outstanding changed today
  (an email spend or a typed amount), and the date as before otherwise (`updatedWhen` and
  `timeIST` in `lib/format.ts`, `Card.outstandingAt` from `lib/data.ts`).
- Amounts typed before email spends (before 3 Dec) only have a stand-in midnight time, so they
  show the date. No database change.

## Debit and Credit: Add on each heading, 6 Dec 2026

- Debit and Credit each have an "Add" button on their heading (like "Add a card"). They open the
  same forms as the To pay and Credit round buttons. Checked: no add had reached the hosted
  database, and the hosted `runway_items` table, grants and policy are fine, so the missing
  button in the list itself was the gap.

## + menu: Something to pay and Money owed to you, 6 Dec 2026

- The + menu now has "Something to pay" (Debit) and "Money owed to you" (Credit). They open the
  same forms as the To pay and Credit buttons on Status (`/cards?do=to_pay`, `/cards?do=credit`).

## Card EMIs, 6 Dec 2026

- Each card's page has an EMIs section: + EMI takes the amount, EMI, months and first EMI date
  from the bank's EMI screen, and shows how many are billed and the principal not billed yet.
- Status: Overall leaves out card EMIs not billed yet; under it, "₹X short with future EMIs".
  The card's total outstanding line says how much is EMIs. ("+ ₹X EMIs ahead" under Total O/S
  was removed the same day at the owner's request.)
- Unbilled spend (milestones) leaves them out too. Net worth counts them as debt, and the budget
  shows each as an EMI. Each one drops off once its last EMI is billed.
- No database change: card EMIs use the `loans` table's card columns.
- The SBI EMI (₹25,899, ₹4,509 for 6 months, first EMI 25 Nov 2026) is saved on SBI PhonePe in
  the hosted database (6 Dec, owner asked). The one on its last EMI was skipped on purpose.

## Card face: days under the bill, 6 Dec 2026

- On each credit card face, "Bill on ... · Due on ..." now sits right under the bill amount, and
  the outstanding with its updated date moved to the bottom of the card (`components/card-face.tsx`).

## Launch screen, 6 Dec 2026

- Opening the installed app shows the wallet logo centred on a plain #f4f4f6 background (the
  White theme's page colour) instead of a blank screen.
- iPhone: `apple-touch-startup-image` links from `appleWebApp.startupImage` in `app/layout.tsx`,
  one PNG per screen size in `public/splash`. Sizes live in `lib/splash-sizes.json`; after
  changing the logo or adding a size, run `node scripts/make-splash.mjs`. iOS reads these when the
  app is added to the Home Screen, so remove and add it again once to see it.
- Android: draws its own launch screen from the manifest icon and `background_color` (now
  #f4f4f6 in `app/manifest.ts`).

## Warning when card spends stop, 5 Dec 2026 (removed 10 Dec 2026)

- Status shows the amber sync line (same place as "script stopped" and "unknown card", which come
  first) when a card had at least 3 email spends in the 30 days up to its last one, and that last
  one is more than 5 days old: "No spends from SBI Card emails since 30 Nov. Check its alert
  emails still arrive." It taps through to Settings and goes away when a spend arrives. Cards you
  rarely use never trigger it. Only shows once the Gmail script is set up.
- `quietCards` and `quietWarning` in `lib/card-sync-health.ts` (pure, unit tested).
  `loadCards` adds `emailSpendDays` (IST days of email spends in the last 120 days) to each card.
  No database changes.

## Fund values from today's prices, 5 Dec 2026

- Update amounts (Net worth, or + then Update) has a "Fill funds with today's prices" button when
  any holding has units and an ISIN (both come from a CAS import). It fills those rows with units ×
  AMFI's latest NAV, marked "From price · Was ₹X", and a line says how many were filled, the price
  date, and how many couldn't be priced. Nothing saves until Save, as before.
- `latestPrices` in `lib/actions.ts` reads the owner's holdings, fetches AMFI's NAV file
  (`NAV_SOURCE`, or `AMFI_NAV_URL` in tests) and runs the existing `priceUpdates` from
  `lib/prices.ts`. It only reads. No database changes.
- e2e: the fake server serves a one-line NAV file at `/nav`; the test fills one fund and checks
  nothing is saved. Screenshot `test-results/prices-375.png`.
- Not covered: stocks (no free price file), FDs, cash, EPF/NPS. Holdings typed by hand without
  units and ISIN stay manual; a fresh CAS import fills them in.

## Holdings: no sort, 5 Dec 2026

- `components/portfolio-holdings.tsx`: removed the "Largest value / Name A to Z" sort and the "All
  asset classes" note beside it. Holdings always list largest value first. Search still shows from
  8 holdings, and the asset filter chip shows whenever a filter is on.

## Budget: plainer rows, 5 Dec 2026

- `components/simple-budget.tsx`: removed "What's left" under Personal, "From your loan" under
  EMIs ("Changed by you" still shows when you edit one), and everything under Mutual funds: the
  note and the per-fund split. The row is just "Mutual funds" and its amount. Tapping it still
  opens the fund picker.

## Goals top card: no attention count, 5 Dec 2026

- `components/goals-hero.tsx`: removed "N need attention" from the counts line. It now shows only
  "X on track · Y reached". The monthly gap line still shows what's short.

## Net worth: clearer "Where your money is", 5 Dec 2026

- `components/allocation-bar.tsx`: the legend under the bar is one full-width row per item, largest
  first, with its amount and share (was a two-column grid with only the share). Rows still filter
  the holdings. The Instrument view uses the same rows.
- `components/portfolio-overview.tsx`: the "Asset | Instrument" switch sits on the heading's line
  instead of its own row ("Asset type" shortened to "Asset" so it fits at 375px).

## Goals top card: monthly gap and status counts, 5 Dec 2026

- `components/goals-hero.tsx`: under the bar, a line shows what goes in each month and, in amber,
  how much more a month is needed ("Enough for every goal" when nothing is short). It opens Budget.
- "N goals · M reached" is replaced by "X on track · Y need attention · Z reached" (zeros left
  out, attention in amber). It scrolls down to the goal list. The loans line stays.
- `lib/goal-summary.ts`: `monthlyShortfall` (the same "more a month" number each goal's line shows)
  and `goalsPulse` (counts and monthly totals). Counts cover saving goals; the money covers every
  goal not finished. A goal whose date has passed needs attention but adds nothing to the gap.

## Status page: Debit and Credit headings, 5 Dec 2026

- `components/money-board.tsx`: removed the "What you have to pay" and "What you have" notes next
  to the Debit and Credit headings. The Debit total now sits at the right edge of the card.

## Card face: outstanding under the bill, 5 Dec 2026

- `components/card-face.tsx`: the outstanding (with its updated date) now sits right under the
  billed amount. The "Bill due ..." line under the amount is gone, since "Due on ..." already shows
  beside the bill day at the bottom. That bottom line turns red once an unpaid bill is due or late.

## Net worth headings aligned, 5 Dec 2026

What you owe now has its heading above the card, like What you own, Debit, Credit and Not
linked to a goal, so the two columns line up on a laptop. Section headings on Net worth share
one size, and their totals are muted.

## Status card: this month and overall, 5 Dec 2026

Owner asked, from a mockup.

- The card leads with two statuses in words: This month ("₹30,281 left", what you have minus
  everything due now, EMIs and other dues included) and Overall ("₹61,009 short", after
  everything outstanding). Green for left, red for short; the word is smaller than the amount.
- This month and Overall are the same size. No bills line under them: Debit shows what's due
  and when (owner, 5 Dec 2026).
- Due now and Total O/S appear once, below the statuses. Nothing else: the "After everything
  outstanding" and "You have" lines were removed to keep the card tight (owner, 5 Dec 2026).
- Overall and Total O/S show only once a card has an outstanding typed (as before).
- Laptop: This month, Overall and the two totals in one row.

## Laptop layout, second pass, 5 Dec 2026

Owner found the first laptop layout empty on the left and unplanned. Pages now read top to
bottom in the order you use them:

- Page title on the left, that page's quick actions as small buttons on the right (Status,
  Goals). The round action row is phone only.
- The dark summary card runs across the full width, with the main number on the left and its
  details on the right.
- Below it, related sections side by side: Status has Debit beside Credit, then all cards;
  Budget has Each month beside Save and invest; Net worth has What you own on the left and
  What you owe and Not linked on the right; Goals has the full list.
- Card pages keep the summary column (`Split`), since that column is full there. Skeletons
  match the new shape. Phones are unchanged.

## Editable amounts, aligned totals, card updated date, 5 Dec 2026

Owner asked.

- Amounts you can tap to change have a soft dotted underline (`EDITABLE` in `lib/utils.ts`):
  every Budget line, Debit bills and items (not EMIs), Credit rows, and a card's bills. Totals,
  worked-out amounts (Mutual funds) and EMIs stay plain. Credit rows lost their arrows.
- Totals line up under the amounts above them. Debit keeps the tick's space in the Total row;
  an EMI that can't be marked paid yet shows "Mark paid from 1 Jan" under its name instead of
  in the tick's place.
- Card faces show "Updated 5 Dec" under the outstanding: the last change, typed or from an
  alert email (`outstandingOn`).
- A card with no lounge access (0 visits a quarter) has no Lounge visits section. A card where
  it isn't set yet still shows the prompt to add it.
- Email spends stay as they are: listed on the card page under "Spends since your update", each
  with Remove; typing the outstanding again starts the count fresh. No edit form for now
  (recommended to the owner on 5 Dec 2026; waiting on their answer).

## Laptop and desktop layout, 5 Dec 2026

Owner asked for the app to work well on a laptop and desktop, not only a phone.

- From 1024px wide a left sidebar replaces the phone header, bottom tab bar and floating +. It is
  an icon rail at 1024px and shows labels from 1280px: logo, "Add or update" (the same + menu,
  on every page), Status, Goals, Net worth, Budget, and Settings at the bottom. Phones and
  tablets below 1024px look exactly as before.
- Content goes up to 1152px wide. Status, Goals, Net worth, Budget, a card's page and Settings
  use two columns: the hero card and quick actions stay in view on the left, lists on the right
  (`components/split.tsx`). Net worth puts What you owe and Not linked to a goal under the hero
  and the holdings on the right. Settings shows its cards in two columns. Other pages (new goal,
  import, withdrawal, Ask) stay at the phone reading width, centred.
- Status shows card faces in a grid on a laptop instead of a swipe row.
- Loading skeletons for the two-column tabs match the loaded layout, so nothing jumps.
- Sheets were already centred dialogs on wide screens; no change.

Verification: screenshots at 375, 768, 1024, 1280 and 1440px; all checks pass; e2e now also
checks the sidebar, the + menu from it and the two columns on Status at 1280px.

## Card spends from email: ICICI, 4 Dec 2026

- ICICI credit card alerts are read (`credit_cards@icici.bank.in`, "Your ICICI Bank Credit Card
  XX1234 has been used for a transaction of INR ... Info: <merchant>. The Available ..."). The
  statement email from the same sender is ignored. The pattern comes from a real alert.
- The Gmail script searches the new sender, so the owner has to copy a new script for it.

Verification: unit test from the real alert text (card ending changed), all checks pass.

## Card spends from email: Sync now, 4 Dec 2026

Owner asked.

- The Gmail script can be published as a web app (Deploy, Web app, Execute as Me, access Anyone).
  Its `doPost` checks a token (the SHA-256 hex of the script's key, which only Tracker's database
  holds as `key_hash`), takes a script lock, runs `syncCardAlerts` and returns the counts.
- Settings, "Card spends from email", Sync now: steps, a Web app URL field (`saveScriptUrl`), and
  a Sync now button. Only `https://script.google.com/macros/s/<id>/exec` links are accepted, in
  code (`lib/sync-now.ts`) and by a check on the new `card_alert_keys.script_url` column. A new
  script keeps the saved link.
- Sync now (`components/sync-now-button.tsx`, server action `syncNow`) shows on Status beside
  "Your cards" and on each card page once a link is saved. It says "2 new spends added." or what
  went wrong (not a web app, old key, busy, timeout), then refreshes the amounts.
- The script's schedule is now every 4 hours (`setUp`), matching how the owner runs it.
- Sync now always says something: "Checking Gmail. This can take up to 20 seconds." while it
  runs, then the result, or "Couldn't sync. Refresh the page and try again." when the request
  itself fails (offline, or the app updated while the page was open). Owner saw no message once.
- Migrations `20261204000000_card_sync_health.sql` and `20261204010000_card_sync_now.sql` are
  applied to the hosted database (4 Dec 2026).

Verification: lint, typecheck, unit tests (`sync-now.test.ts`: link check, replies, the token
the script computes matches Tracker's hash), Python tests, RLS test (only the owner saves the
link, bad links rejected), full e2e pass, and screenshots at 375px of Status, a card page and
Settings with a link saved. Not tested against Google itself: needs the owner's deployment.

## Card spends from email: sync health, 4 Dec 2026

Owner asked.

- Each sync run now records what it did on `card_alert_keys`: `last_added` (spends saved) and
  `last_unmatched` (card endings in alert emails that match no card), next to `last_used_at`.
  `ingest_card_alerts` sets all three at the end of each run.
- Settings, "Card spends from email": a status box with "Last check today, 11:42 pm" (IST),
  spends saved on that check, the newest spend from email (card and time), and what to fix.
- Status page: one amber line linking to Settings when the script hasn't checked in for 12
  hours (`STALE_HOURS`; counted from turning on if it never ran), or when an alert names a card
  ending that matches no card. Nothing shows when all is well.
- `lib/card-sync-health.ts` (pure, takes `now`), `loadSyncHealth` in `lib/data.ts` (tolerates the
  new columns missing). Settings copy says "every few hours" (the owner runs it every 4).
- Migration `20261204000000_card_sync_health.sql` (applied to the hosted database, 4 Dec 2026).

Verification: lint, typecheck, unit tests (`card-sync-health.test.ts`), Python tests, RLS test
(the key row records the last run), full e2e pass, and screenshots of Status and Settings at
375px with a stale sync and an unknown card ending.

## Cards: busiest first, and swipe between cards, 3 Dec 2026

Owner asked.

- Cards are sorted by recent use everywhere (`recentUse` in `lib/cards.ts`, applied in
  `loadCards`): bills from this month and the two before, plus alert email spends after the
  latest bill (earlier ones are inside a bill). Ties keep the order you added them. No manual
  order.
- A card without a picked colour keeps the colour from the order you added it, so colours don't
  jump when the order changes.
- On a card's page, swipe the card left for the next card and right for the previous one
  (`components/card-swipe.tsx`). Short or mostly up-down drags are ignored, so the page scrolls.

Verification: lint, typecheck, unit tests (`card-order.test.ts`), Python tests, full e2e pass,
and a touch browser check at 375px (order, colours, swipe both ways, short drag, Back).

## Card page: previous and next card, 3 Dec 2026

Owner asked.

- With two or more cards, each card page has round previous and next buttons beside Back, with
  "2 of 3" between them (`components/card-switcher.tsx`). They wrap round at the ends.
- Switching replaces the history entry, and `NavHistory` treats card to card as one screen, so
  Back still goes to Status, not to the card before.

Verification: lint, typecheck, unit and Python tests, full e2e pass, and a browser check with
three cards (next, wrap both ways, no sideways scroll at 375px, Back returns to Status).

## Card spends from alert emails, 3 Dec 2026

Owner asked.

- A Google Apps Script in the owner's Google account (Settings, "Card spends from email", Turn
  on, copy the script) runs every hour. It sends card alert emails from the last 3 days, Trash
  included, to `POST /sync/card-alerts` with a private key, and labels the ones read with
  `Tracker/Card alerts`.
- `lib/card-alerts.ts` reads them with fixed patterns, no AI: SBI Card
  (`onlinesbicard@sbicard.com`), HDFC (`alerts@hdfcbank.bank.in`) and HSBC (`hsbc@hsbc.bank.in`).
  The sender must match the bank. Anything else is skipped. ICICI added 4 Dec (see above).
- `ingest_card_alerts` (security definer, takes the key, keeps only its SHA-256 in
  `card_alert_keys`) matches cards by the new `credit_cards.last4` and saves to
  `card_transactions`, skipping repeats by Gmail message id. Unknown endings are reported back.
- Outstanding shown = what you typed + spends after `outstanding_at` (new, saved with the
  outstanding). Typing it again starts fresh. The card page lists "Spends since your update" with
  Remove, and a "From alert emails" line. Payments and refunds aren't read: update the
  outstanding after paying.
- Edit card has "Last 4 digits". `/sync` is a public path; the route checks the key.
- Migration `20261203020000_card_alert_emails.sql` is applied to the hosted database (3 Dec 2026).

Verification: lint, typecheck, unit tests (`card-alerts.test.ts` from real alert texts), Python
tests, RLS test for keys, spends and the function, full e2e pass, and a live POST of real alert
texts to a local build.

## Card milestones count unbilled spend and card EMIs, 3 Dec 2026

Owner asked.

- Unbilled = the Outstanding you typed minus unpaid bills, never below 0 (`unbilledSpend` in
  `lib/cards.ts`). It counts toward a milestone only when Outstanding was updated on or after the
  latest bill's statement date and inside the milestone's period, otherwise it would be stale.
- On the card page, Bills starts with an "Unbilled" line (amount, "Since your last bill · date").
  When Outstanding is older than the latest bill it says "Update your outstanding to count it".
  Tapping it opens Outstanding. Milestone details say "Counted from N bills and ₹X unbilled".
- EMIs on the card (purchases turned into EMI) now count toward milestones; they're no longer
  taken off each bill. `emiPerBill` and `cardEmis` are gone; `cardMilestones` no longer takes
  loans. Separate personal loans aren't on a card and never counted.

Verification: lint, typecheck, unit tests (new unbilled cases in `cards.test.ts`), Python tests,
full e2e pass (checks the Unbilled line).

## Goals looks like Status and Net worth, 3 Dec 2026

Owner asked for all six Goals layout ideas.

- Hero card (`components/goals-hero.tsx`): saved across open goals in big type, "of ₹Y · N%", a
  bar, then "N goals · M reached" and what's left on loans. Totals come from `goalsTotals` in
  the new `lib/goal-aim.ts` (with `goalAim` and `isReached`, moved out of goal-list). Finished
  goals are left out of the money. No SIP line or status chips.
- Quick actions (`components/goals-actions.tsx`): New goal, Extra money, Update (only with
  holdings) and Budget. Extra money and Update fire the existing `tracker:quick-action` events.
  `QuickButton` moved from money-board to `components/quick-button.tsx` and takes a link too.
  There's no Reorder button: there's no goal order screen to open.
- List: Goals and Loans to close each sit in one rounded card with dividers, a heading and a
  short note on the right ("What you're saving for", "What's left to repay").
- Rows: tinted square icon per goal type (`GoalIcon tinted`), name with % on the right, a bar,
  then one line: "₹X of ₹Y · By Mar 2028" or, for loans, "₹X paid off · ₹Y left · ends Nov 2036".
  The loan's close-by date moved into its open panel.
- Reached goals move to a "Reached N" group at the end, closed until tapped (opens by itself
  when `?open=` points at one). The Reached chip is gone.

Verification: lint, typecheck, unit tests (new `goal-aim.test.ts`), Python tests, full e2e pass
(e2e opens the Reached group before the bills fund).

## Status: no Card milestones link, 3 Dec 2026

- The Card milestones link at the bottom of Status is gone: milestones are on each card's page.
  The all-cards `/cards/milestones` page is removed and redirects to `/cards` (installed PWAs).
  `MilestoneSummary` and its loader in `app/(app)/cards/page.tsx` went with it.

## Credit and Debit rows: lighter controls, 3 Dec 2026

- "Owed to me" is now a generic **Credit** entry (quick action "Credit", sheet "Add to credit",
  field "What is it"), so it can hold a fund balance as well as money owed to you.
- Credit rows (Bank and the rest) are tappable with a small chevron instead of an Update button.
  The "Got it" button is gone: tap a line to change its amount, or Remove it in the sheet.
- Debit's Paid button is now a small round tick (`CreditPaymentButton`), same labels for screen
  readers and the same Undo toast.

## Status card: clearer bottom half, 3 Dec 2026

- Under the big card bills number, three rows instead of a 2x2 grid: You have, then After current
  dues (You have minus everything due now, shown under it as "₹X due now") and After total
  outstanding (You have minus all card outstanding and other dues, "₹X outstanding"). Red below
  zero, green otherwise. The last row only shows once a card has an outstanding typed.

## Cards: no lounge access, 3 Dec 2026

- Edit card has a "No lounge access on this card" tick box. It saves `lounges_per_quarter = 0`
  (no migration) and hides the visits field. The card page then says "No lounge access on this
  card." with no Log a visit button. Blank still means "not set yet".

## New app icon: a wallet, 3 Dec 2026

- Home screen and browser icons are a black leather wallet with a green card and a white card
  peeking out, on a warm off-white tile. No numbers or text. Files: `app/icon.svg`,
  `app/apple-icon.png` (180), `public/icon-192.png`, `public/icon-512.png` and
  `public/icon-maskable-512.png` (art scaled to the safe zone). The header `LogoMark` is a
  simplified wallet whose card follows the accent colour. Service worker cache bumped to v2.

## Status page redesign and card pages, 3 Dec 2026

- The first tab is now **Status** (route still `/cards`). The dark card shows this month's card
  bills big, with "N bills to pay · next due" or "Overdue", and small lines for You have, To pay,
  Left/Short after paying and, once any card has an outstanding amount, After all card dues.
- Quick actions under it: Add bill, Bank, Owed to me, To pay. The "+ Add" rows in Debit and Credit
  are gone. Rows have icons (card, loan, other, bank, owed).
- Your cards are a swipeable row of card faces in a colour you pick (Edit card, Card colour). Each
  face shows its unpaid bill and due date, bill and due days, and the outstanding you typed. Tap a
  face to open `/cards/[id]`: Edit card, + Bill, Outstanding, bill history, lounge visits left this
  quarter (from "Free lounge visits a quarter" on the card; nothing is filled in for you) with Log a
  visit, and that card's milestones.
- Card milestones link shows a bar for the closest open milestone.
- Migration `20261203010000_card_face.sql`: `credit_cards.color`, `outstanding_on`,
  `lounges_per_quarter` (`outstanding` already existed). `loadCards` tolerates the columns missing.
  Lounge rules the app filled from brochures (`feature_details.lounges`) are no longer shown;
  quarterly visits use `rule_id = 'quarter'`. `lib/card-face.ts` (label-based colours) removed.

## Budget: tap any line to edit, EMIs editable, 3 Dec 2026

- No pencil icons. Every line opens its editor on tap: Salary, fixed costs, each loan's EMI,
  Save and invest, Personal and Mutual funds (choose the funds).
- EMIs show one line per loan, "From your loan" or "Changed by you". A changed EMI only affects the
  budget (`emiOverrides` in the budget JSON; `addScheduledEmis` uses it) and has a "Use the loan's
  EMI" reset. The loan itself is untouched.
- Editing Personal sets Save and invest to match (it can't go below zero).

## No disclaimer footer, 3 Dec 2026

- The "Not investment advice · Read more" line is gone from every page (owner's call).
  `components/disclaimer.tsx` is removed; the disclaimer text stays on `/privacy` (Settings links it).

## Budget is now the owner's sheet, 3 Dec 2026

- Budget shows a Personal hero (what's left), then Each month: Salary, your fixed costs, EMIs from
  your loans, Save and invest and Personal. Tap any line to edit it; "+ Add a fixed cost".
- Save and invest lists your fixed lines ("+ Add a line", name, amount, optional goal). Mutual
  funds take what's left, split equally across the funds you choose ("Choose funds to split this").
- Your saved salary, fixed costs and Save and invest carry over. The old SIP rows are not shown and
  are dropped on the next save. No migration.
- Removed: the old Budget page (`budget-experience`, `budget-guide`, `budget-hero`, `budget-sips`,
  `sip-split-sheet`), its dead libs (`budget-guide`, `budget-assist`, `budget-rebalance`,
  `budget-insights`, `budget-edit-preview`, `budget-ratio-actions`, `personal-budget`,
  `due-this-month`) and the card setup libs left over from the Cards change, with their tests.
  The + menu's SIPs item is now Budget.

## Cards: money you're owed and other things to pay, 3 Dec 2026

- Credit has "+ Add money you're owed" (a name, an amount and an optional expected date). Each line
  counts toward Status until you tap "Got it", which only removes the line.
- Debit has "+ Add something to pay" with the same form, marked Paid like a bill. Tap a line to edit
  or delete it.
- The hero shows "You have" (bank plus money owed to you) against "To pay".
- Stored in the existing `runway_items` table (kinds `owed_to_me` and `to_pay`), so no migration.

## Goals: your links, auto for the rest, status only, 3 Dec 2026

Owner asked for simpler, smarter Goals.

- Mapping (`lib/goal-map.ts`, `mapGoals`): goals with saved links (`goal_allocations`) are yours and
  never change. Every other goal is filled from what's left: soonest date first (no date last), each
  up to its target in today's money (a bills fund: what it should hold today), with money that suits
  its time (`poolsFor`: safe money under a year, low risk to 3 years, equity after; EPF, NPS and PPF
  only for retirement). Loans and finished goals get nothing automatically. Worked out on every load,
  never saved. Replaces the all-or-nothing switch between saved links and `autoAllocate`.
- Goal panel: "Picked by you" or "Picked by the app" with the holdings, and Choose investments
  (`setGoalHoldings` in lib/actions.ts): tick holdings, each goes wholly to the goal and moves off any
  other; "Let the app pick instead" clears them. New investments are added on Net worth.
- List: two groups, Goals and Loans to close, one row each. Goals show saved of target in today's
  money, a bar, the % and a Reached chip. Loans show paid off and what's left (or just what's left
  when the amount borrowed isn't known), plus anything saved to close early.
- Removed from Goals: Focus goals and Other goals, the dark summary card (`goals-summary.tsx`), the
  SIP line, Behind/On track, Add investment and investment editing inside goals (`GoalInvestments`,
  `InvestmentRow` and their test). Budget is unchanged, though its numbers now see the auto links too.

Verification: lint, typecheck, unit tests (new `goal-map.test.ts`), Python tests, full e2e pass.

## Cards is the first page: Status, Debit and Credit, 3 Dec 2026

Owner asked for a first page like their Google Sheet, and to switch Home off.

- `/cards` (components/money-board.tsx): Status (bank minus what's to pay, red when short), Debit
  (unpaid card bills with due dates, and each loan's EMI due this month, soonest first, each with a
  Paid button), Credit (Bank, with Update), Your cards (bill day, due day, + Bill, tap to edit) and a
  Card milestones button. `lib/money-status.ts` has the logic. Card bills aren't debt and the bank
  isn't an asset.
- Bills are now added unpaid with a due date (`billDueDate` from the card's bill and due days) and
  leave Debit when marked paid; the bank balance isn't touched. The card form has Bill day and Due
  day; lounge allowances are gone from it.
- `/cards/milestones` (components/card-milestones.tsx): reached count, then each card as a card face
  with its next milestone, every milestone with its bar, Add a milestone, and Bills counted.
- Removed: the cheat sheet, lounges and the card faces row (`card-list`, `credit-overview`,
  `card-strategy`, `card-lounges`, and the unused `card-advisor`, `card-benefits`, `card-setup`,
  `card-features`, `card-reading-progress` components). Their lib files stay (Ask still reads them).
- Home is off: moved to `app/(app)/_home` (private, not routed). `/today`, `/help`, `/whats-new`,
  `/home`, `/overview` and `/dashboard` go to `/cards`; start URL, sign-in and the logo go there too.
  Tabs: Cards, Goals, Net worth, Budget. The + menu has Update bank balance and Add a card bill.
- Migration `20261203000000_bank_balance.sql`: `settings.bank_balance` and `bank_balance_on`.

## Simple emergency fund and I have extra money, 1 Dec 2026

- Emergency fund: one goal with one total. The 1/3/6/12/24 milestone stages, the "Next: 1 month" line and Home's "Covers N months" line are gone (`emergencyProgress` removed; `lib/emergency-progress.ts` keeps `emergencyMonthlyCost` and `withEmergencyTarget`). The goal form has "Months of fixed costs" (any whole number 1 to 36, schema widened from 1/3/6/12/24); the target is months × Budget fixed costs and EMIs a month, still rounded up to ₹10,000 a month, and follows the Budget on every load. Leave months blank to type an amount. Its Required a month in Your SIPs is the recommended saving.
- I have extra money is back on the + menu (`/goals?do=extra`, components/extra-money.tsx): an amount, One time or Every month, split with `splitAmount` in the Goals order, each goal up to what it needs next (`goalNeed`), with what's left over and what goals still need. Suggestion only, nothing saved, goal names only.

Verification: lint, typecheck, 755 unit tests, 40 Python tests, full e2e pass (opens I have extra money). Checked at 375px.

## Five references from the owner's UI picks, 1 Dec 2026

- Home: the net worth card shows "Up/Down ₹X since <date>" from `net_worth_history` (`loadNetWorthHistory`, `netWorthChange` in lib/home.ts): latest record against the last one on or before a month ago, or the oldest if at least a week old. History records only change when holdings or loans are saved, so the chip follows recorded updates.
- Budget: `BudgetHero` (components/budget-hero.tsx) is a dark card "For you this month" with Personal spending, about ₹X a day, and "How this is worked out" (take-home, fixed costs and EMIs, Save & invest, anything not given a place). `DueThisMonth` lists EMIs, unpaid card bills with a due date and bills fund payments from today to month end (`lib/due-this-month.ts`), with a total.
- Goals: `GoalsSummary` dark card, "Saved across N goals" and "₹X a month going in" (Budget SIPs when planned, else holding SIPs).
- Cards: each card is drawn as a card face (`lib/card-face.ts`: SBI/PhonePe navy, Amazon/ICICI black, Millennia light blue, HSBC/TravelOne grey, others the dark hero look) in a swipeable row; tapping selects it (`aria-pressed`) and its details show below: round Log bill, Milestone, Edit card and Cheat sheet (opens and scrolls to "Which card to use" when it has rows), milestones, statements and lounges. The cheat sheet moved below the details.

Verification: lint, typecheck, unit tests (new due-this-month and net worth change cases), Python tests, full e2e pass. Checked at 375px with sample data for four cards.

## One planner, 1 Dec 2026

All goal numbers now come from the tracker. New `lib/goal-split.ts`: `goalShort` (shortfall at the deadline at today's pace, bills funds use their own short), `goalNeed` (monthly: Required minus Budget SIPs or holding SIPs; once: today's amount that closes the shortfall; both rounded up to ₹500) and `splitAmount` (Goals order, each up to its need, with left over and still short).

- `readGoals` no longer runs the hybrid engine for saved links: `cover` is `{taken: current, short: goalShort, why}` for every goal; `allocation` left `GoalsData`. Withdrawal previews use `goalShort` before and after.
- Ask's "where should ₹X go?" uses `splitAmount` and describes amounts per goal code, no funds.
- Removed: `hybrid-engine`, `hybrid-plan`, `hybrid-mapping`, `allocate`, `sip-plan`, `investment-plan`, `sip-minimums`, `goal-sip-policy`, `sip-start`, `goal-suggestions` (`holdingLabel` moved to `lib/holding-label.ts`), `goalHint`, the `funding` field, and their tests. `lib/hybrid-data.ts` and `lib/hybrid-settings.ts` stay (they load and parse goal and holding settings).
- Home's status line ("X is ₹Y short by date") now uses `goalShort`, which counts the SIPs already going in. It can read lower than before.
- Docs: ARCHITECTURE has a "Current shape" section at the top; older dated sections are history.

Verification: lint, typecheck, 749 unit tests (new `goal-split.test.ts`; `real-plan.test.ts` checks the split for the anonymised real goal list), 40 Python tests, full e2e pass.

## Monthly check-in Home, 1 Dec 2026

Home is built for a once-a-month visit. Order: date and greeting, net worth card, status line, card bill nudge and This month, Your goals (every unfinished goal in Goals order, with an "At risk"/"Behind" style chip when its status is warning or danger), Your SIPs (one line from Budget's saved SIPs: "₹X a month into N goals" and left to allocate or over budget, with Edit SIPs to `/goals/budget#sips`), Card milestones (one open milestone per card, soonest deadline first: progress, reward, amount to go, days left), then the optional quarterly loan review.

- `updatesDue` now asks for "Update your balances" once a month (not optional), a month after the later of the last CAS import and the last holding edit. With funds it opens Import, otherwise Update amounts. Loan balance review stays optional and quarterly.
- `lib/home.ts`: `focusGoals` lists every unfinished goal; `cardMilestones` replaces `nextMilestone`/`closeMilestone`; `thisMonth` takes the updates list only. `lib/home-cues.ts` (unused fund setup cues) removed.
- Emergency fund and bills fund stay separate goals with their own holdings (owner's choice).

Verification: lint, typecheck, 863 unit tests, 40 Python tests, full e2e pass (checks Home's SIP line).

## Simpler, once-a-month app, 1 Dec 2026

Owner asked to remove guides, help, SIP strategy and other overhead, hide Ask, and drop Covered till salary and the no-salary option.

- Removed: `components/guides.tsx`, `tour.tsx`, `guide-settings.tsx`, `help-list.tsx`, `lib/guides.ts`, `help.ts`, `tour.ts`, `guide-actions.ts`, the `/help` and `/whats-new` pages (both redirect to `/today`), and every (i) guide button.
- Ask: header button removed; Settings' Ask card has "Open Ask". Card benefits' "Ask about my cards" link removed. `/ask` still works.
- Covered till salary: `lib/runway*.ts`, `components/runway-*.tsx`, `loadRunway`, `/goals/salary` (redirects to Budget) and the between-jobs `onHold` status are gone. Budget's guided setup and income sheet no longer offer "No salary right now"; saving income clears an old `noSalary` flag. The schema still reads it.
- Goals tab: no money plan card, extra money sheet, SIP strategy toggle, fund suggestion or Required line. Goals and Home load with `loadGoals` (same as Budget); `loadMoneyPlan` is removed. `?do=plan` and `?do=extra` go to Budget's SIPs; "I have extra money" left the + menu.
- Deleted code nothing used (some already dead): `money-plan`, `extra-money`, `plan-view`, `next-step`, `goal-details`, `investment-vehicles`, `budget-card`, `withdraw-question` components; `fund-goal`, `hybrid-actions`, `plan-review`, `sip-worksheet`, `sip-reset-actions`, `sip-minimums-actions`, `sip-minimums-data`, `sip-capacity`, `budget-actions` and their tests.
- Still dead but left for the owner to decide: `lib/radar/*`, unused card components (`card-benefits`, `card-setup`, `card-advisor`, `card-features`, `card-reading-progress`), `lib/hybrid-mapping.ts`, `lib/prices.ts`, `lib/statement/insights.ts`.
- No migration. `settings.seen_guides`, `whats_new_seen` and `runway_items` stay in the database, unused.

Verification: lint, typecheck, 873 unit tests, 40 Python tests, full e2e pass (updated for the removals).

## Rounder SIP amounts and employer-paid holdings, 1 Dec 2026

Owner asked for ₹500 rounding and for employer EPF to reduce what a goal needs.

- `goalRequiredSip` (goal cards' Required line and Budget's Required / Use required) rounds up to ₹500 (`roundUpToStep`, `SAVE_STEP` in lib/goal-required-sip.ts) and takes off `employerMonthly`: the linked share of monthly SIP on holdings marked `paidByEmployer`. Own SIPs are still not taken off. Never below zero.
- New holding planning flag `paidByEmployer` (planning_details JSON, no migration). The holding sheet shows "Paid by employer from salary" for EPF and NPS. Such holdings are left out of Budget SIP vehicles and the money plan's SIP candidates. Budget ratio goal shares (lib/budget-ratios.ts) also leave out employer money and round to ₹500.
- Budget SIP fund splits round up to ₹500 top to bottom in on-screen order; the last fund takes the rest so totals stay exact (`roundTopDown` in lib/sip-vehicle-split.ts). Scaled saved choices round the same way, with unchosen money last.
- The money plan (lib/allocate.ts, lib/sip-plan.ts) already used ₹500 steps and already took off all linked SIPs, so it is unchanged.
- Help and What's new updated.

Verification: lint, typecheck, unit tests (new cases for rounding, employer subtraction and top-down splits), Python tests.

## End-to-end test green again, 1 Dec 2026

The Playwright happy path was stale after the Ask and Budget redesigns. Ask: AI consent sits under "Enable AI for broader questions" (opened before consent and again after Ask is turned off); once on, the test taps My money and the starter "Where could I withdraw ₹10,000 from?" (the old skin treatment starter is gone). Budget: the SIP card reads "₹X of ₹Y allocated / month", the mix is "Investment mix", and the status is "remaining to allocate", "over budget" or "All saving allocated". Goal cards earlier in the test expect "Required: ₹X/month" and "100% saved". Test-only changes.

Verification: `npm run test:e2e:local` passes in full (1 passed, 1.3m).

## Home and Net worth tidy-up, 1 Dec 2026

Owner picked Home 4 and 5 and Net worth 1 to 6.

- Home: the date sits above a greeting by IST hour ("Good morning/afternoon/evening") as the h1. Optional quarterly review is one row per item (`row` on `UpdatesDue`): title, "Optional · quarterly", an alarm-clock snooze button (aria-label "Remind me next week: ...") and the action button.
- Net worth: the hero hides its "Net worth" label there (page title says it). What you own comes first, then What you owe, then Not linked to a goal. The overview drops the repeated Total value for one line ("4 holdings · ₹X a month going in"). `CompactAllocation` (also used on Budget's SIP mix) has a thicker bar and a two-column legend of label and %. Holdings show an icon per asset class in a soft tint of its series colour, with kind and SIP on one line and no share %. Search and sort show from 8 holdings; the asset filter chip still shows on short lists. The loan hint under What you owe is removed (the Net worth guide says it).
- Help, Net worth guide and What's new updated; e2e now expects no search or sort for its short list.

Verification: lint, typecheck, 935 unit tests, 40 Python tests. The e2e passes all Home and Net worth checks and still stops at the old Ask step (line 644).

## Calmer Home, 1 Dec 2026

Owner picked Home ideas 1 to 3. The status is one slim row (icon, text, "N to do" chip only when there's something to do). The Debt repayment card is removed (`HomeDebt` deleted); the Home net worth card ends with one line from `debtOverview`: "17% of loans repaid · debt-free by Jan 2037 (estimated)". Focus goals rows have the goal icon, % saved on the right (same rounding as Goals) and a thin bar. Help, Home guide and What's new updated.

Verification: lint, typecheck, 935 unit tests, 40 Python tests. The e2e passes all Home checks and still stops at the old Ask step (line 646).

## Simpler net worth card, no Simplify, 1 Dec 2026

Per the owner, the own vs owe chart and its projection are gone (lib/net-worth-projection.ts, its test and `loadNetWorth` removed). `NetWorthHero` (components/net-worth-hero.tsx) is now a server component: the dark accent card with net worth and one bar of own against owe, with the two amounts under it; on Home the whole card links to Net worth. Simplify your portfolio is removed (components/simplify-card.tsx, lib/simplify.ts and its test; `tidySuggestions` keeps only the equity-for-a-near-goal check). Money not assigned to goals became "Not linked to a goal" (components/unallocated-money.tsx): only holdings with no goal at all, name and value, and a Link button when coverage is confirmed. Help, guides and What's new updated.

Verification: lint, typecheck, 935 unit tests, 40 Python tests. The e2e passes Home and Net worth and still stops at the old Ask step (line 646, a starter question that no longer exists after the Ask redesign).

## Fresh look and the own vs owe chart, 1 Dec 2026

Per the owner (style: the dark hero card from one reference with clean lists from another, no stat tiles). Home and Net worth open with `NetWorthHero` (components/net-worth-hero.tsx): a dark card in every theme with the accent's bright shade (`--primary-bright`, `--hero-*` tokens in app/globals.css), net worth, change since the first recorded day, You own / You owe, and one chart of both. Solid lines are `net_worth_history`; dotted lines are `projectNetWorth` (lib/net-worth-projection.ts): own grows only by monthly SIPs (Budget SIP rows, else holdings' SIP amounts), no returns; loans follow their EMIs from today's balance. The crossing month is marked. Window: a year past the crossing when behind, a year past debt-free when ahead, five years when it never crosses. 1Y / 5Y / All chips; tap to read a point. Rose and terracotta accents get a lavender owe line. White theme page is off-white (#f4f4f6) with white cards; tab bar is frosted; + is round; Home's Focus goals and Debt repayment have titles above their cards with a See all link. Removed unused components/net-worth-card.tsx and components/trend-chart.tsx; `loadNetWorth` now returns the projection. No migration.

Verification: lint, typecheck, unit tests (PGlite tests need a longer timeout while Docker runs), 40 Python tests, full e2e pass. Checked at 375px in White, Black and Beige.

## Use required SIP amount, 27 Nov 2026

Edit SIPs shows a small dotted-underlined Use required link beside each required-monthly line when its input differs. Fills only that goal’s draft amount, updates live balance feedback and disappears when matched. Unknown requirements have no shortcut; zero remains valid. No auto-save, redistribution or inclusion-switch changes.

## Emergency milestones and goal review, 27 Nov 2026

Emergency goals show overall saving progress and progress to the next 1/3/6/12/24-month milestone, with all stages visible when opened. Costs come from saved Budget fixed expenses, rounded up to the next ₹10,000. Expense-linked goals store a month count and derive their main amount before goal tracking and allocation, so changing expenses updates both projections and milestone bars without background writes. A stored amount remains a fallback when Budget is unavailable. Six months is the main target; 12/24 are labelled stretch and do not increase allocation needs. Manual emergency goals are preserved.

Owner-confirmed review updates are applied separately after deployment with a private backup and optimistic guards: emergency six-month target and September 2028 deadline, HDFC 1 then HDFC 2 closure in December 2027/2028, Marriage at end-2029, and retirement spending with ₹1 lakh/month in today’s buying power for 20 years. The retirement corpus calculator uses monthly inflation-adjusted withdrawals with 6% inflation and 5% return after tax during retirement: ₹2.6415298 crore today, rounded to a ₹2.7 crore today-value goal. Existing 6% pre-retirement inflation is applied once to 2059. Assumptions are visible and survive goal edits. Travel, SIP draft state, holdings and existing allocations are unchanged.

Verification: 49 targeted unit/integration tests, lint, TypeScript and production build pass. Browser checks cover main/next progress, all five stages, stretch labels and 320/375/768px widths. The exact five-row hosted-data transaction passed an in-memory PostgreSQL check for guarded updates, unchanged Travel and stale reapplication rejection. No hosted writes were used for testing.

## Small goal progress precision, 26 Nov 2026

Goal cards show positive progress below 1% with two decimal places. Positive values below 0.01% show <0.01% rather than falsely appearing as zero. Zero and progress at or above 1% retain whole percentages. Presentation only, no finance changes.

## Monthly foreclosure saving on goal cards, 26 Nov 2026

Loan payoff cards now show the quiet Save to foreclose: ₹X/month line for dated early-closure goals. Reuses goalRequiredSip and the existing loan projection: future EMIs reduce the closing balance, configured foreclosure fees/GST are included, and assigned savings reduce the monthly need. This is saving separately from the EMI. Omits the line when ordinary EMIs close the loan first or no target date supports a monthly estimate. No balance or transaction changes.

## Quiet monthly goal requirement, 26 Nov 2026

Goal cards show one small muted Required: ₹X/month line beneath the progress figures. Reuses the same goalRequiredSip calculator as Budget, showing total monthly need after existing coverage rather than an additional gap or saved contribution. Omits the line for loan cards, fully funded goals and goals without a viable deadline. No calculation or data changes.

## SIP projection inclusion switch, 26 Nov 2026

Budget SIPs has an Include SIPs in goals switch. Stores optional sipsIncluded in existing budget JSON, with legacy inclusion preserved unless explicitly disabled. Off retains all draft amounts and splits, hides planned contribution figures and gates future monthly allocation in older saved hybrid projections to zero. Existing holdings, actual recorded contributions, one-time allocations and historical plans are unchanged. Saving uses the existing authenticated budget action and layout revalidation. No migration. Verification: 27 targeted unit/action/integration tests, lint, TypeScript and production build pass; real-component checks cover toggle state, draft copy, keyboard access, retained amounts and 320/375/768px layouts.

## Live SIP edit balance, 26 Nov 2026

Edit SIPs keeps a live allocated-total and remaining/over-limit summary at the top while goal amounts scroll. Uses Save & invest when available, including an explicitly saved zero; a no-salary budget compares against the saved SIP total with an explicit label. A new plan without either reference says so instead of claiming a budget. No automatic redistribution or persistence changes. Nine unit tests, lint, TypeScript and mobile real-component checks cover under/over/equal/blank input, fallback and cancel preservation.

## Collapsible card cheat sheet, 25 Nov 2026

The compact cheat sheet now starts collapsed behind a keyboard-accessible disclosure. Uses owner-requested tag colours: ICICI black, HSBC dark grey, SBI navy and Millennia light blue, with contrasting text. No reward, persistence or ordering changes.

## One-view card cheat sheet, 25 Nov 2026

Replaces repeated spend-group headings and descriptions with an always-visible seven-row Spend / Card / Value table. Short card labels have consistent colour badges and accessible full names. HSBC redemption context appears once under the rows; caps remain collapsed. Reward choices and calculations are unchanged. Lint, TypeScript and production build pass. Real-component browser checks at 320/375/768px confirm all seven rows fit within a 520px-tall panel, no horizontal overflow, accessible labels and expandable conditions.

## Compact card reference additions, 25 Nov 2026

Adds owner-requested HSBC offline/big-purchase and SBI PhonePe merchant-UPI reminders when matching saved reward buckets exist. HSBC travel displays estimated 7.2% redemption value and base spends 3.6%, based on 4/2 points per ₹100 at the owner-selected ₹1.80 per Accor point. Labels distinguish redemption value from cashback; conditions retain caps, exclusions and forex-charge caveats. Tightens strategy and card-panel padding, gaps and milestone spacing, preserving touch controls. No data changes. Verification: 10 targeted unit tests, lint, TypeScript and production build pass; browser checks confirm six groups, seven choices, HSBC percentages and no overflow at 320/375/768px.

## Spend-type card reference, 25 Nov 2026

Replaces the long per-card strategy notes and editor with four intentional spend groups: online shopping (Amazon and other online), utilities/recharges, food delivery, and travel/forex. Each use has one matching confirmed card and a brief reward line. Caps/conditions stay under one collapsed details section. Unsupported categories such as fuel are omitted. Retains saved personal notes and existing storage without modifying hosted records. No live comparisons, AI or transaction tracking. Verification: 16 targeted unit tests, lint, TypeScript and production build pass; real-component browser checks cover four groups, five choices, collapsed caps and no overflow at 320/375/768px.

## No-milestone card ordering, 25 Nov 2026

Cards without milestones now appear after unfinished and fully reached milestone cards. Empty milestone panels and add prompts stay hidden until opened; bill logging, settings and lounges remain available. No manual no-milestone flag or data changes.

## Card strategy and visual refresh, 25 Nov 2026

Adds an expandable personal-reference panel with editable per-card reminders and starting notes for recognized, matching saved terms. No purchase comparison, AI, transaction sync or cap-usage calculation. Saves only optional strategy JSON within existing feature_details with owner checks and a stale-write guard, preserving issuer review timestamps, benefit IDs, logs and milestone data. An empty saved heading intentionally hides a card. Card panels have softer headers, more space, explicit spend/target totals and lighter Log bill actions. No schema or hosted data changes. Verification includes unit checks for scoped persistence, concurrent-change rejection, custom notes and hiding, plus real-component mobile checks at 320/375/768px covering defaults, editing, failed-save retention and hiding. Targeted 48 unit tests, lint, TypeScript and production build pass.

## Cards essentials, 25 Nov 2026

Cards now shows only milestones, fee-waiver spend progress, bill logging and lounge allowances with visit logs. Replaces the reward wizard with a short card/settings form. Existing reward data is retained but no longer surfaced on Cards; existing milestones, bills and lounge log IDs are preserved. No database migration. Verification: lint, TypeScript, 923 unit tests, 40 Python tests and production build pass. Real-component mobile checks at 320/375/768px cover lounge logging, settings and preservation of existing reward fields. A repeated database-unit run hit its five-second timeout; isolated rerun with a longer runner timeout passed. Full signed-in E2E remains unavailable because the local database stack could not be installed in this workspace.

## Home shortfall deadlines, 25 Nov 2026

Home shortfall messages now show the full deadline including its year, for both goal targets and upcoming bills. Reuses the existing date formatter. Goal cards on Goals and Home no longer show status tags; amounts and progress bars remain.

## Compact Cards and confirmed card terms, 25 Nov 2026

Simplifies the benefits hub to one purchase form, a leading estimate, short alternatives and collapsed limits. A single Edit benefits chooser replaces the repeated terms list and category grid. Comparisons now accept store/app and payment method, keep merchant/app-specific rates from applying to unrelated purchases, and choose the most specific applicable bucket before calculating its cap. Multi-category rules share one stated cap group without stacking base rewards or switching to base after a cap. Insurance, gift cards and common excluded spend types are explicit categories. Ask detects payment context and avoids reading a card nickname as its payment method. Lounge rules can retain a separate annual limit with an unknown reset, and conditional voucher-or-lounge choices are not shown as unconditional visits available. No new schema.

Four owner-confirmed card configurations are applied separately after matching production code is ready, with a private backup and optimistic transaction guards. HSBC uses the owner-selected ₹1.80 per point for Accor hotels; up-to-6X portal promotions are descriptive, not assumed. HDFC’s ₹50 redemption fee is recorded per redemption, not deducted from every purchase. Existing annual fees, card-year starts, statements and unrelated benefits are preserved. Verification: lint, TypeScript, 923 unit tests, 40 Python tests and production build pass. Real-component mobile checks at 320/375/768px use the exact proposed terms and cover merchant/payment scoping, distinct insurance caps, chosen hotel-point values, conditional lounge choices, unknown annual reset, compact editing, comma-separated merchants and Ask. The exact private data-write SQL passed an in-memory PostgreSQL check for stale-data rollback and owner isolation. Full local E2E could not start because Docker image unpacking ran out of space; retries were stopped. No hosted records were used for testing.

## Guided cards, spend guide and card questions, 25 Nov 2026

Reuses existing card, reviewed-benefit JSON, milestone and lounge-log models. One guided setup replaces the long card form, detailed term editor and separate AI review form: basics, rewards, optional benefits, review. PDF/text reading prefills the same questions; ungrounded legacy extracted benefit lines are excluded. Supports cashback and points with explicit earning steps, optional point value/redemption, caps and reset periods. Known point values are compared with exact integer-paise ranking; unknowns are excluded. Existing lounge IDs, metadata, statement reminders and milestones are preserved. Confirmation uses existing actions; partial milestone failures are disclosed and retries reuse stable client-generated card/child IDs through the existing owner-scoped primary-key upsert, including ambiguous network failures. No schema change or hosted finance edits.

Cards adds a compact category guide and an Ask link. Ask has money/card starters, new-chat and retained-question retry. Common comparisons, lounge quotas, fees, point values and caps are answered deterministically from current saved terms without requiring AI consent, model setup or consuming its quota. Broader money/AI questions retain the existing consent requirement. Missing amounts/categories prompt clarification, and amount-only card follow-ups stay in the card workflow. More open questions retain coded AI context with points metadata. General retail rates do not establish fuel, bills, UPI or international eligibility; those need explicit category rates. Other merchant eligibility and cap usage remain unverified; remaining lounge visits do not imply eligibility. Verification: lint, TypeScript, 918 unit tests, 40 Python tests and production build pass. Real-component browser checks at 320/375/768px cover manual creation, decimal point values, points cash-value caps, category comparison, existing-card edits, PDF/text prefill, partial milestone-save retry without duplicate cards, Ask request retry without duplicate turns and local-only card chat. Existing happy-path E2E selectors are updated, but the full signed-in local E2E was not run. No hosted financial records were modified.

## Card reading progress, 25 Nov 2026

Card brochure/text reading now replaces the form with an animated progress screen during the request. It shows real permission, PDF extraction and feature-reading phases, followed by the existing review. No simulated percentages or timed completion claims. Reduced motion is respected, with a live status announcement and a reminder that nothing is saved. Errors return to the retained input and password/consent handling remains intact. The original form stays mounted while hidden, preserving native file selection. TypeScript, targeted lint and production build pass. Real-component browser checks at 320/375/768px verify text and PDF stages, retry with retained text, no save before review, reduced motion and no horizontal overflow.

## Reviewed card benefits and lounge visits, 25 Nov 2026

Paste features also accepts typed text or external AI research, with a generic copyable research prompt requesting official links and quotes. Clipboard failure exposes selectable text; no private card labels are copied. Human source review remains required. Extends the existing brochure reader and review sheet with editable cashback rules, supporting quotes, detailed terms and lounge allowances. Explicit human confirmation is required before structured terms enter comparisons or Ask. Ordinary card edits preserve reviewed terms. Cards has a compact Which card?/Lounges section; detailed terms stay collapsed. Cashback comparisons use integer basis points and exact arithmetic, display conditional published upper bounds and do not infer point values, cap usage or merchant eligibility. Lounge counts come from user-confirmed visit logs, with calendar/card-year periods and visible eligibility conditions. Card-year allowances require a known anniversary. Guest/shared quota conditions remain detailed terms. No bank sync or automatic lounge eligibility claims. Ask receives coded current reviewed card facts and locally computed lounge counts; no raw PDF or private card labels. Additive feature_details on credit_cards and owner/parent-scoped card_lounge_visits with no update permission. Verification: lint, TypeScript, 900 unit tests, 40 Python tests and production build pass. Real-component checks at 320/375/768px cover comparison, decimal input, source review, failed-save retry, clipboard success/failure and lounge log add/remove. PostgreSQL tests cover RLS, spoofed parents, update denial and deletion cascade. Hosted schema, grants, policies and unchanged security advisors verified. Full signed-in E2E was not run; affected selectors are updated. No hosted financial records were modified for testing.

## Small required-SIP labels, 25 Nov 2026

Budget now passes a goal’s total required monthly SIP to Your SIPs and shows one muted Required: ₹X/month line under the goal. Reuses requiredSip with existing target, corpus, return and horizon; bills use their existing monthlyNeed. Missing or elapsed deadlines omit the estimate rather than displaying a misleading zero. No extra analysis or controls. Planned amounts, custom splits and financial records are unchanged. Verification: lint, TypeScript, 883 unit tests, 40 Python tests and production build pass. Regression cases verify total versus extra funding, existing corpus, bills, funded goals and missing/elapsed dates. Mobile checks at 320/375/768px verify one muted 12px line in saved/edit views, omission when unavailable and no extra controls or overflow.

## Custom per-goal SIP vehicle splits, 25 Nov 2026

Added underlined Adjust split to saved multi-fund goal breakdowns. A single sheet shows the fixed goal total, vehicle amount fields and sticky Save split/Cancel. Changed amounts stay exact within the sheet; untouched funds share the remainder, with deterministic integer rounding. Oversubscribed or all-fixed incomplete splits cannot be saved and never create negative automatic amounts. Cancel and failed saves retain confirmed data. Goal totals and all other goal rows stay unchanged.

Optional vehicleAmounts on existing SIP rows stores only explicit choices in the current budget JSON. No new table or migration. Goal-total and budget changes scale the saved choices proportionally, preserving existing scaling behaviour; equal split remains the default. The asset mix uses resolved custom amounts. Holding IDs are supplied from current goal vehicles, and confirmation verifies ownership of both goals and holdings. Stale vehicles require review. No goal ownership, actual contributions, balances or provider SIPs are changed. Verification: lint, TypeScript, 880 unit tests, 40 Python tests and production build pass. Cases cover the ₹6,000/₹500/₹2,750 example, sequential choices, exact zero, oversubscription, stale IDs, retrieval-order stability, large integer rounding, proportional scaling, ownership rejection and custom asset mix. Browser checks at 320/375/768px verify unchanged goal/other-goal totals, cancel/save/reopen, goal-total scaling, invalid split blocking, no duplicate dialogs, pending/error/retry handling, keyboard-sized controls and no overflow. Full signed-in E2E remains unverified; no hosted financial records changed for tests.

## Budget UI and editing flow, 25 Nov 2026

Implemented the agreed review: Your SIPs starts with allocated/available totals and the exact remaining or over-budget amount. Saved goal/fund amounts are read-only; Edit SIPs opens a keyboard-aware sheet with a draft, unsaved indication and sticky Save/Cancel controls. Cancel discards edits and failed saves keep the draft. All goals and positive fund breakdowns remain visible. Existing manual amounts, equal fund split, asset mix and proportional budget scaling are unchanged.

Budget options is beside the heading, with distinct Clear SIP amounts and Reset entire budget confirmations. SIP-only clearing saves an empty sips array while retaining Budget; full reset reuses the existing atomic RPC. Summary and expense edit controls now use consistent Edit labels, with tighter rows and padding. Income, personal, saving and cost edits preview resulting saving/SIP totals using prepareBudgetEdit, extracted from the existing save path to keep calculations identical. Setup has always-visible optional blank cost fields instead of inclusion checkboxes, and explains missing required input before Review allocation. No new schema or hosted financial records changed. Verification: lint, TypeScript, 866 unit tests, 40 Python tests and production build pass. Real-component checks at 320/375/768px cover all eight changes, confirmation/cancellation, preview-to-save totals, both reset scopes, setup validation and no horizontal overflow. A keyboard-sized viewport keeps Save/Cancel visible while scrolling fields. Pending-save/error/retry checks verify locked fields and retained drafts. Full signed-in E2E remains unverified; its selectors were updated for the editor sheet.

## Not adding new money, and the SIP split as a list, 25 Nov 2026

Holdings can be marked "Not adding new money" (checkbox in components/investment-sheet.tsx, stored as `noNewMoney` in `holdings.planning_details`, no migration). Such holdings are left out of the Budget SIP split and the SIP vehicle candidates in lib/sip-plan.ts, but still count in net worth and goal coverage. The form now always sends planning details, keeping existing availability fields. The split under each goal on Your SIPs is now a small list (name left, amount right).

## Where your SIPs go, 25 Nov 2026

The owner wanted a single bar of the SIP total by asset type, not stat tiles (tiles were tried on Net worth, then on Your SIPs, and removed). Your SIPs (components/budget-sips.tsx) now opens with "₹X a month into investments · Y% of what you save" and a CompactAllocation bar with legend. `sipMix` (lib/budget-sips.ts) splits each goal's live amount equally across its funds (asset type from `assetClassOf`) and sums by type; goals with no fund count as "No fund yet". Net worth is unchanged.

## Not adding new money, and the SIP split as a list, 25 Nov 2026

Holdings can be marked "Not adding new money" (checkbox in components/investment-sheet.tsx, stored as `noNewMoney` in `holdings.planning_details`, no migration). Such holdings are left out of the Budget SIP split and the SIP vehicle candidates in lib/sip-plan.ts, but still count in net worth and goal coverage. The form now always sends planning details, keeping existing availability fields. The split under each goal on Your SIPs is now a small list (name left, amount right).

## Saving and investing stats on Your SIPs, 25 Nov 2026

The owner wanted these by the SIP section, not on Net worth (first placed there, then removed). Your SIPs on Budget (components/budget-sips.tsx) opens with two tiles: Saved a month (Save & invest, % of take-home) and Into investments (the live SIP total, % of what you save). They replace the old header line and total.

## SIP split across a goal's funds, 25 Nov 2026

Your SIPs shows a muted line under each goal with an amount, splitting it equally (whole rupees, `equalSplit` in lib/budget-sips.ts) across the holdings covering that goal, excluding FDs and EPF. The Budget page passes each goal's vehicles from `lines`. Display only: saved rows stay one per goal. Unit test and e2e cover it.

## Tighter goal details, 25 Nov 2026

Open goal on Goals: "Covered by" header carries a small Add investment action (replacing the full-width button); holdings rows are tighter; Delete goal and Edit share one footer row; less spacing. Removed "Change what covers this goal" (GoalMappingControl) and the now-unused components/goal-suggestions.tsx.

## SIPs: one amount box per goal, 25 Nov 2026

Per the owner, removed Suggest amounts, Reset to suggested amounts, Clear all, the fund picker and locks. components/budget-sips.tsx now lists active goals (Goals order) with an empty MoneyInput each, under Fixed spending; Save SIPs writes one row per goal (`goal-<id>`, no holding) into the budget sheet; Undo restores saved values. Older rows are shown summed per goal. lib/sip-suggest.ts removed. Scaling with Save & invest stays.

## Emergency fund paced to its date, 25 Nov 2026

The owner's 6-month emergency goal (₹4.5L by Jun 2028, ₹10,046 saved, fixed costs ₹68,015) was getting ₹48,322 a month instead of about ₹23,000. Two causes: `prepareSafetyStages` (lib/goal-sip-policy.ts) raised the requirement to the whole 3-months-of-costs gap, and the engine used a 1-in-3 plus 3-in-6 pace and then topped the fund up with leftover money. Now the emergency fund gets max(date pace, 1 month of essentials within 3 months), capped there in every pass, so leftovers go to other goals or stay unassigned. Real case now suggests ₹23,156. Existing SIP rows don't change by themselves; Reset to suggested amounts picks up the new split.

## Reset and clear SIPs, 25 Nov 2026

On Your SIPs, the suggestion button reads "Reset to suggested amounts" once rows exist, and "Clear all SIPs" removes every row. Both confirm first and save to the budget. The e2e test covers both.

## SIPs on Budget, set by hand, 25 Nov 2026

The owner asked for manual SIPs under Budget instead of the automatic planner. SIP rows (`sips` in the budget sheet JSON, lib/budget-sips.ts: fund/holding, label, amount, goal, locked) are edited in components/budget-sips.tsx on the Budget page and saved with the budget (no migration). When Save & invest changes, `persist` in budget-experience scales unlocked rows with `scaleSips`. "Suggest amounts" fills rows once from `suggestSipRows` (lib/sip-suggest.ts, the existing safety_deadline engine with budget essentials). `readGoals` sets `plannedMonthly` per goal from the rows; Goals shows "₹X a month from your SIPs" against the goal's monthly need. /goals/sip redirects to /goals/budget#sips; quick-add, money plan, next step, Ask and unallocated-money links point there. Removed the standalone planner, saved-plan summary, reset button and lib/budget-sip.ts. Existing confirmed hybrid plans and goal_allocations stay untouched and still drive coverage.

Verification: npm run check (859 unit tests, 40 Python) and the full e2e pass; the e2e now adds a SIP on Budget and checks Goals shows it.

## Removed Home goal-date reminder, 24 Nov 2026

Home no longer generates the Add dates to plan your goals card or includes it in the monthly task count. This removes its Review goals and Remind me tomorrow controls. Other monthly reminders and goal date fields remain unchanged. No financial calculations or stored records changed. Verification: lint, TypeScript, 876 unit tests, 40 Python tests and production build pass. Home passes no goal-planning cues to the reminder list; the empty list renders no card.

## SIP planning matches Budget and Goals, 24 Nov 2026

Checked the Budget → SIP plan → Goals chain with the owner's real data (read-only). Fixed:

- Emergency pace in the safety_deadline engine (lib/hybrid-engine.ts): with fixed costs, each month funds a third of the gap to 1 month of costs plus a sixth of the gap to 3 months (stage cap, not the fund's slower pace). Fixed costs come from the saved budget's Essentials via `budgetEssentials` (lib/budget-sip-amount.ts) on the SIP page and again in `confirmHybridPlan`, so the preview and the saved plan match. No saved budget means 0 and the fund's own pace, as before.
- After emergency: bills funds, then `PROGRESS_MINIMUM` (₹500) to every other live goal when the amount covers all of them (not loans the EMIs close), then nearest deadline first.
- goal_first vehicle split: one holding per goal, two from ₹5,000 (lib/sip-plan.ts).
- Goals page order (`orderGoals`): emergency fund, then bills funds, like the plan.
- Owner's data (with their go-ahead): Marriage dated 2029-11-24, House 2036-11-24, all plan_rank cleared. Undated goals had been getting ₹0 in the plan.
- Removed unused lib/simple-sip.ts, components/hybrid-planner.tsx, components/budget-sip-planner.tsx.
- E2E updated for owner UI changes (compact ₹4L goal card, removed View monthly plan link, new no-salary budget header). Verification: npm run check (863 unit tests) and the full e2e pass.

## Consistent budget edits and planning reset, 24 Nov 2026

Income and cost edits now use rebalanceBudgetEdit: keep the user’s chosen personal amount and calculate Save & invest as the remaining income. Dedicated personal/saving edits retain their existing behaviour. Negative room stays visible as overspending rather than negative saving. The shared Budget/SIP available target follows the recalculated amount.

Reset Budget explicitly clears Budget and monthly SIP planning in one invoker-rights database transaction. Reset SIP plan is also available on Budget and the planner, with confirmation, while retaining Budget. An append-only reset marker hides the prior active plan, so an old profile default or saved snapshot cannot resurrect ₹71,000. Existing goal ownership, investments, actual SIP records and plan history stay unchanged. Empty planning has a clear Create SIP plan entry. Resetting the editor remounts only its amount form to clear stale local inputs; a new confirmation supersedes the reset marker. No new tables or columns.

Migration reset_monthly_planning is installed on the hosted project. The CLI migration generator failed because its telemetry writes to a read-only home path; the SQL migration was created in the existing series and tested with PGlite before installation. Hosted verification confirms SECURITY INVOKER and authenticated-only execution. No reset was executed on hosted user records for testing. Verification: lint, TypeScript, 876 unit tests, 40 Python tests and production build pass. PGlite tests exercise invoker/RLS isolation across two owners and transactional rollback; action tests check explicit confirmation and error handling. Real-component mobile tests at 320/375/768px cover income/personal/fixed edits, updated shared targets, both reset flows, cancellation and the fresh-plan entry. Full signed-in E2E remains unverified.

## Budget-linked SIP starting amount, 24 Nov 2026

Per the owner’s latest request, saved income-budget Save & invest is now the shared available amount on Budget and the SIP editor, using budgetSipAmount and the existing sheet normalization. This supersedes the earlier editor default that always restored the older standalone total. Missing/no-salary budgets retain the last manual SIP amount; explicit saved zero remains zero. The editor stays editable and confirmation remains standalone, without a Budget ceiling or any change to actual holdings, contributions or budget records.

Saved SIP goal/vehicle allocations stay immutable until confirmation. Budget shows the live available amount, the confirmed allocated amount and the exact remaining or over-budget difference, with Review plan. This avoids passing off unconfirmed money as already allocated. Opening Review starts with the updated Save & invest amount while preserving start month and existing choices. No new schema or hosted writes on page load. Verification: lint, TypeScript, 867 unit tests, 40 Python tests and production build pass. Tests cover shared targets, rule-row double-counting, explicit zero, manual fallback, read failures and both remaining/over-budget amounts. Mobile checks at 320/375/768px verify the exact ₹91,985/₹71,000/₹20,985 case, editable planning and the confirmed target. Full signed-in E2E remains unverified; no hosted financial records changed for testing.

## Clear monthly SIP allocation cards, 24 Nov 2026

Replaced corpus projections and percentages on SIP cards with monthly allocation bars from ₹0 to calculated requiredMonthly. The allocated amount appears once above the bar; colour compares monthly allocated versus required, not future corpus. Removed duplicate header totals, per-row ownership labels, goal/vehicle suggestion buttons and reset CTAs. Bills use Scheduled payments rather than No target date. Amount inputs, priority ordering, start month, confirmation and saved snapshots remain.

A held-vehicle edit now checks for another suitable unpinned linked vehicle before retaining the goal total. If none exists, lowering that vehicle lowers the goal total, so automatic fallback cannot introduce another holding just to fill the previous total. Other suitable linked vehicles can still absorb within-goal changes. Existing saved snapshots are not rewritten. No holdings, actual contributions or Budget changes. Verification: lint, TypeScript, 861 unit tests, 40 Python tests and production build pass. Browser checks at 320/375/768px verify monthly percentage, no duplicate labels/buttons/totals, sole-vehicle edits, save/reopen and no overflow. No hosted financial data changed for tests.

## SIP start month and review reminder, 24 Nov 2026

Added Start contributions from to the standalone SIP planner. The month is validated, sent to confirmation, recomputed server-side and stored in the existing immutable plan inputs. Reopening restores it. Engine hybrid-1.5.0 keeps valuation/inflation/goal deadlines on today’s horizon and reduces only future monthly contribution periods; it retains the existing full-month convention, so January skips December’s normal period when planning on 24 November. Existing corpus and one-time growth are not delayed. Bill cash-flow checks exclude deferred contributions and expose pre-start cash gaps. No feasible contribution periods produces an underfunded outcome with an immediate-gap warning, rather than inventing investments.

Budget shows the start month beside the unchanged saved snapshot. A calendar-month review prompt appears after the save month, no earlier than the chosen start month. It links to the existing editor; no recalculation, auto-save, provider change or balance increase occurs from the reminder. Old plans without a month retain previous calculations. No schema changes, actual transactions or hosted records changed. Verification: lint, TypeScript, 860 unit tests, 40 Python tests and production build pass. New cases cover deferred requirements, unchanged inflation/existing growth, no feasible periods, pre-start bill cash gaps, invalid months, reminder timing and immutable snapshots. Real-component browser checks at 320/375/768px verify start-month save/reopen, no early reminder, review links, unchanged saved totals and no overflow. Full signed-in E2E remains unverified.

## Removed goal completion option, 23 Nov 2026

Removed the Goal completed, stop planning new contributions checkbox from GoalForm. Delete goal remains the way to remove an unwanted goal. Existing completion values and historical plans are preserved; no hosted goals or investment balances changed. Verification: lint, TypeScript, 853 unit tests, 40 Python tests and production build pass.

## Saved SIP summary on Budget, 23 Nov 2026

SIP confirmation now redirects to /goals/budget. Budget loads the owner’s latest confirmed safety_deadline snapshot and shows its allocated monthly total, priority-ordered goals and per-vehicle amounts with Edit plan. No new recommendation is calculated and nothing is written on page load. Zero plans remain editable; read errors are visible without blocking Budget. Budget and SIP fetching start independently. The existing budget summary has tighter spacing and a no-salary grid without the unused percentage gap; fixed costs have tighter rows without duplicate EMI labels. SIP planning stays independent of Budget and all actual balances/contributions remain unchanged. No schema changes. Verification: lint, TypeScript, 853 unit tests, 40 Python tests and production build pass. Browser checks at 320/375/768px cover salary/no-salary layouts, confirmed plan rendering, Budget edits, no overflow and the SIP save destination. Full signed-in E2E remains unverified; no hosted financial data changed for tests.

## Reallocate within SIP goals first, 23 Nov 2026

Held-vehicle edits retain the current goal total and use its unpinned automatic capacity first. Only when the sum of explicit vehicle choices exceeds that total does the goal grow and use lower-priority automatic goal capacity. Decreasing a vehicle also leaves room for automatic redistribution inside the same goal. Previous explicit vehicle choices remain exact. Class-only rows still directly edit the goal amount. Regression verifies a ₹25,000 goal becomes ₹24,000 automatic plus ₹1,000 chosen while Travel remains funded. No actual contributions, holdings or Budget changes. Verification: lint, TypeScript, 851 unit tests, 40 Python tests and production build pass. Browser checks at 320/375/768px verify within-goal redistribution, unchanged other goal totals and save/reopen.

## SIP priority waterfall edits, 23 Nov 2026

Reused the existing emergency-first, then nearest-deadline sequential allocator. Each goal is capped at its monthly requirement before funding the next. Vehicle edits now release previous whole-goal totals while retaining explicit vehicle choices as floors. This prevents stale derived totals from shielding lower-priority automatic allocations. Only the currently edited goal total is exact; remaining automatic capacity fills in priority order. Saved explicit vehicle amounts remain choices, not actual contributions. No Budget, holding, goal or transaction changes. Regression fixture verifies a ₹71,000 plan fills emergency, upcoming payment and Travel before Marriage; a ₹5,000 later edit comes from Marriage, and a larger edit exhausts Marriage before reducing Travel. Retrieval order does not change the result. Verification: lint, TypeScript, 849 unit tests, 40 Python tests and production build pass. Mobile real-component checks at 320/375/768px cover editable vehicles, derived totals, zero entry, saving/reopening and no overflow. No hosted financial data changed for testing.

## Removed SIP Plan details, 23 Nov 2026

Removed the entire Plan details disclosure from every goal in the monthly SIP planner, including its breakdown, assumptions and explanatory paragraphs. Goal totals, coverage colours, vehicle amount inputs and saving remain unchanged. No financial calculations or stored records changed. Verification: lint, TypeScript, 847 unit tests, 40 Python tests and production build pass. Browser checks at 320/375/768px confirm the section and breakdown are absent.

## SIP totals are read-only; estimate option removed, 23 Nov 2026

Removed the emergency-cover disclosure, cost input and prior-value restoration from the active SIP page. Confirmation uses zero monthlyEssentials for standalone SIP plans, so hidden old estimate values cannot affect new plans. Emergency priority uses the goal's existing monthly requirement. Historical snapshots remain unchanged.

Goal headers now show a read-only monthly total. Only vehicles have editable amount boxes, and vehicle edits still update the total and remaining goals. Goal-level restore actions remain available. The top monthly SIP amount stays editable and independent of Budget. The shared MoneyInput now keeps a local focused draft, so clearing a value remains blank while editing even when its parent normalises empty input to zero. Focusing zero selects it for replacement, typing keeps Indian grouping, and blur restores the controlled value. Focus alone does not change stored values. SIP editing now defers projections behind immediate text updates and reuses unchanged baseline recommendations. Vehicle selection reuses one prepared money plan rather than rebuilding full projections per goal. Live previews skip unused deadline-extension searches; server confirmation still calculates complete results. Save is disabled while calculations are catching up, and live displayed projections match full calculations in regression tests. No holding, transaction or budget changes.

Verification: lint, TypeScript, 847 unit tests, 40 Python tests and production build pass. Real-component browser checks at 320/375/768px cover zero clearing, typing and blur, read-only goal totals, removed estimate controls, save/reopen and overflow. With a large retirement target and 4x CPU throttling, input-to-frame samples were 30–54 ms. No hosted financial records changed; full signed-in E2E remains unverified.

## Goal and vehicle SIP worksheet, 23 Nov 2026

The standalone SIP screen now leads with a large editable monthly total. Each priority-ordered goal has its own total, projected coverage colour/bar and every linked monthly vehicle, including zero suggestions. Existing suitability sorting is extracted as goalFirstCandidates and reused. Goal edits resplit that goal's vehicles; vehicle edits adjust the parent goal total and redistribute the remaining capacity across unfixed goals. Dotted restore links release individual choices, while Reset amounts clears all choices. Invalid/over-budget edits remain visible and cannot be saved; their projections are neutral until corrected.

sipWorksheet composes existing funding and vehicle calculations with goal-scoped exact vehicle choices, without changing current corpus ownership or balances. Shared holdings aggregate once in the saved vehicle list with separate goal parts. Explicit goal overrides may exceed calculated need within the entered total; automatic recommendations remain capped. The existing atomic action validates/recomputes scoped choices from owner data and persists vehicleOverrides in immutable plan input JSON, plus derived vehicles in results. Reopening restores zero and positive choices. No schema changes, Budget dependency, provider actions or transaction updates. Engine version is hybrid-1.4.0. Verification: lint, TypeScript, 845 unit tests, 40 Python tests and production build pass. New regressions cover exact/zero vehicle choices, goal and total invariants, shared holdings, deterministic order, explicit overfunding, completed-goal protection, foreign/stale choices and server recomputation/persistence. Real-component browser checks at 320/375/768px verify large input sizing, all vehicles, vehicle-to-goal and remaining-goal recalculation, red/green projections, dotted restores, zero save/reopen and overcommit errors without overflow. No hosted financial records were changed for testing; full signed-in E2E remains unverified.

## Standalone SIP planning, 23 Nov 2026

The active goal-first SIP workflow is independent of Budget. The route loads goals and confirmed planning inputs only. The client uses the entered monthly amount as capacity; no budget default, ceiling, warning or edit link remains. Confirmation skips loadBudget for safety_deadline plans and records budgetSource standalone, declared capacity and null budget metadata. Existing non-SIP hybrid workflows retain their previous budget validation. loadMoneyPlan preserves standalone capacity after reopening even if the saved budget has zero or lower surplus. No budget, income, holding or actual contribution records are overwritten.

Monthly essential costs are optional and independent inputs. If present, the one- and three-month safety stages apply; if omitted, the emergency goal’s existing monthly requirement is funded before dated goals. No expense amount or runway estimate is invented. Historical plans remain immutable, and goal overrides still cannot exceed the chosen total or required contribution. Verification: lint, TypeScript, 832 unit tests, 40 Python tests and production build pass. Tests cover saving ₹71,000 while Budget cannot be read, preserving standalone capacity below a saved budget ceiling, and route reopening without a Budget query. Browser checks at 320/375/768px verify ₹71,000 planning/save/reopen with blank optional costs, no budget warnings or edit link, and existing safety/allocation/override flows. No hosted financial records changed for testing.

## Holdings assumed withdrawable, 23 Nov 2026

At the owner's request, ASSUME_HOLDINGS_WITHDRAWABLE enables one explicit planning assumption across coverage, emergency runway, unassigned money, mapping candidates, SIP access checks and withdrawal previews. Historical availability/access metadata is retained but no longer blocks use of a holding. ELSS existing value can cover a linked wedding goal without entering an unlock date. Removed Access and valuation details from InvestmentSheet; saved valuation metadata remains intact. Risk-based future contribution classes, goal ownership limits and reserve protection remain separate. Preview copy states the availability assumption, without claiming a provider has confirmed redemption. No trades, balance updates, unlock claims or schema changes. Verification: lint, TypeScript, 828 unit tests, 40 Python tests and production build pass. Regression cases verify ELSS coverage for a 2028 wedding, withdrawal preview eligibility, unassigned-share accounting and unchanged input holdings. Real-component browser checks verify removed controls, saving ELSS to its parent goal, and new/existing/edit link flows at 320/375/768px. No hosted financial records changed for testing.

## Aligned Budget allocation rows, 23 Nov 2026

Replaced the cramped three-column allocation tiles with three compact rows. Labels, amounts, percentages and edit icons have consistent columns; percentages no longer repeat or wrap “of income”, and icons have their own space. Income editing, fixed-cost editing and allocation calculations are unchanged. Verification: lint, TypeScript, 825 unit tests, 40 Python tests and production build pass. Mobile checks using the screenshot values at 320/375/430/768px verify aligned amount edges, non-overlapping percentages/edit icons and no horizontal overflow; existing Budget edits and no-salary checks pass.

## Quieter Home debt and net-worth cards, 23 Nov 2026

Home debt now shows only estimated percentage repaid, its progress bar and payoff timing, with View loans retained. Removed remaining-balance figures, EMI totals and explanatory paragraphs. Missing principal/payoff data produces concise unavailable states rather than invented progress. Net worth keeps its current positive/zero styling and uses a light red background when negative. Removed the Unassigned stat from the Home card and reduced it to two asset/liability columns. Goal expansion now shows linked investments, edit/delete controls and up to three scheduled payments, without forecasts, gap analysis, funding suggestions or a Show details layer. Cards show percentage saved instead of monthly-shortfall hints. Planning stays in the SIP planner, with optional Plan details showing monthly needs, coverage, gap, projections and assumptions under each goal. Budget now has a compact three-part summary, direct income/personal/saving edits, visible fixed-cost rows and Add cost without nested View and edit menus. Personal edits reuse personalBudget and existing rule normalization; named costs remain protected and no-salary budgets retain their existing flow. No debt calculations, recorded balances or investment mapping changed. Verification: full lint, TypeScript, 825 unit tests, 40 Python tests and production build pass. Mobile real-component checks at 320/375/768px cover negative/positive/zero net-worth colours, two summary values, compact debt and missing-principal states, simplified goal details, direct personal/save/fixed edits, adding a cost and no-salary budgets. SIP save/reopen and allocation checks also pass. No hosted financial records changed for testing; full signed-in E2E remains unverified.

## Removed goal Planning preferences panel, 23 Nov 2026

Removed the priority, funding category, minimum monthly contribution and return-assumption controls from GoalForm. The emergency-first/deadline SIP planner does not need those manual allocation preferences. Existing stored values remain in form state and save payloads; new goals keep existing defaults. Completion remains directly accessible when editing a goal. The existing inflation toggle now selects today/future target basis, and future-value goals initialize it off to avoid double inflation. No target, holding or historical plan is migrated or reset. Verification: lint, TypeScript, 825 unit tests, 40 Python tests and production build pass. Real-component browser checks at 320/375/768px verify the removed controls, direct completion, future-target inflation behavior and preservation of existing priority, minimum and return settings in save payloads. No hosted financial records were changed for tests.

## Removed plan and essential-order pages, 23 Nov 2026

Removed the Your plan header button, Order essentials control, monthly-plan detail link, both pages and their unused order editor/action and saved-summary renderer. SIP planning stays in +. Saving now confirms with a toast and returns to Goals; remaining legacy entry points use the SIP planner or Goals. Old /goals/plan, /goals/order and /goals/roadmap bookmarks redirect to Goals. Guides and Help no longer direct users to those pages. Historical allocation snapshots, goal ranks, holdings and actual contributions are retained; no hosted financial data is rewritten. Verification: lint, TypeScript, 825 unit tests, 40 Python tests and production build pass. Real-component mobile checks verify SIP save confirmation and return to Goals at 320/375/768px; built-server HTTP checks verify all three retired URLs redirect to Goals. Full signed-in E2E remains unverified.

## Goal-first SIP planning, 23 Nov 2026

The SIP route now uses a goal-first SimpleSipPlanner: monthly savings, essential monthly costs if no saved budget, then editable goal totals with automatic vehicle splits. Existing models, mapping, funding maths and atomic confirmation are reused. safety_deadline is an explicit versioned allocation mode: first reach one month and then three months of emergency runway from accessible recorded cash/liquid/overnight holdings, capped by user targets; then fill requirements by next bill date or goal deadline. Combined safety/bills ownership is counted once. Safety requirements can accelerate this month's reserve building. Goal edits consume capacity before automatic allocation and show a warning. Recalculate after confirmed emergency balance updates rather than assuming planned SIPs happened.

Suitable linked vehicles split each goal amount using as many ₹1,000 minimum slots as fit; smaller amounts remain in one vehicle and integer remainders are deterministic. Safety and lifestyle pools stay separate. Existing products are preferred; broad classes are used when none suits. Only the monthly SIP workflow uses this mode; older hybrid workflows and historical plan snapshots remain readable. Confirmation rechecks costs/capacity from the saved budget, or requires explicit manual essential costs, and stores mode, costs, overrides and vehicle/goal breakdown in existing immutable plan JSON. No schema changes or actual contribution/holding updates. Legacy holding minimums are not silently carried into the new goal-first recommendation; only Save confirms the replacement. Verification: full lint, TypeScript, 826 unit tests and 40 Python tests pass; production build passes. Real-component browser checks at 320/375/768px cover safety stages, dated allocation, five-vehicle splitting, manual edits/errors, save payloads, reopen, missing manual costs and selected-plan versus available-budget totals. No hosted financial records were changed for testing. Full signed-in E2E remains unverified.

## Goal display follows upcoming deadlines, 23 Nov 2026

Old plan ranks on flexible goals hid newer, nearer goals below distant goals. orderGoals now keeps essentials first, respects their saved order, and sorts flexible goals by deadline with deterministic ID ties. Covered goals remain at the bottom; unplaced loans already covered by EMIs remain after other active goals. Home uses the same focus order. The control is labelled Order essentials to match the existing essential-only editor. Legacy planOrder and all financial allocation calculations remain unchanged. No hosted goal ranks or saved plans are rewritten. Verification: lint, TypeScript, 804 unit tests, 40 Python tests and production build pass. Regression cases cover stale flexible ranks, essential order, equal deadlines, covered goals and matching Home focus.

## Investments added inside a goal stay linked, 23 Nov 2026

GoalInvestments had opened InvestmentSheet with goalId null, so saving created a portfolio holding without a goal allocation. It now passes the goal ID/name, existing linked IDs and the current share when editing. New and existing holding saves reuse saveInvestment's allocation persistence and 100% ownership validation. Portfolio-only entry points and pooled plan recording are unchanged. New component-context and save-action regressions pass. Full lint, TypeScript, unit/Python checks and production build pass. Real-component browser checks at 320/375/768px verify new-holding and existing-holding goal IDs in save payloads and retention of a 35% share when editing. No hosted financial data was changed for testing. Full signed-in E2E remains unverified.

## Live SIP holding choices, 23 Nov 2026

Explicit holding edits are exact monthly choices, including zero. The remaining monthly capacity is recalculated using the existing hybrid engine and vehicle picker; edited holdings are excluded from automatic contribution destinations without removing their existing goal coverage. Confirmation stores only explicit choices with exactHoldings and the full monthly limit in immutable plan inputs. Legacy minimum-only plans retain their existing semantics. Reset clears choices; overcommitted plans cannot be saved. No holdings, provider SIPs or actual contributions are changed. Verification: full check passed (795 unit tests and 40 Python tests), with the additional coverage regression and server cases passing targeted checks. Lint, TypeScript and production build pass. Real-component browser checks at 320/375/768px cover live redistribution, exact-choice save payloads, reopen, reset and overcommit prevention without overflow or page errors. Full signed-in hosted E2E remains unverified.

## Editable SIP capacity without mandatory budget setup, 23 Nov 2026

SimpleSipPlanner now leads with an editable How much can you invest each month? field. A missing saved budget is distinct from a budget with zero surplus. Without a saved budget, users explicitly enter available monthly savings after expenses/EMIs; changing the amount refreshes suggestions and each destination stays editable. Before an amount is entered, the planner shows an input prompt rather than a wall of zero recommendations. A saved budget supplies the default and remains an enforced ceiling.

Confirmation accepts manualSavings only without a saved budget, records budgetSource/declaredMonthlySavings in the immutable plan inputs and flags that income/costs are not budget-verified. It never invents income or updates budgets/holdings. The shared capacity resolver preserves that confirmed assumption when Goals and the SIP editor reopen, so it does not collapse to zero on reload. Recorded contributions remain separate. Tests distinguish missing versus zero budgets, reject manual bypass of a known budget and exercise actual loaders on reload. No schema changes. Verification: lint, TypeScript, 789 unit tests, 40 Python tests and production build pass. Mobile checks at 320/375/768px cover a genuinely missing budget, editable blank monthly input, live suggestions after entering an amount, editable holding amounts, save payload, reopening with the declared amount and choices retained, and enforcement of a known budget ceiling. Actual loader tests verify that confirmed manual capacity does not collapse to zero on reload. No hosted plan or investment records were changed for testing; full signed-in E2E remains unverified.

## Budget setup in two screens, 23 Nov 2026

BudgetGuide now shows income, known EMIs and costs, blank optional Rent/Utilities prompts, and the personal spending amount together. Review allocation leads to the second screen with the three totals, then explicit Save. No separate income, cost-selection or personal-allocation screens and no SIP handoff. Editing a cost or income keeps the chosen personal amount. Blank prompts never become saved expenses. Existing personal totals are retained when rerunning setup; no-salary setup can record a personal amount without inventing income or contributions. Financial records change only when Save is pressed. Verification: lint, TypeScript, 784 unit tests, 40 Python tests and production build pass. Mobile browser checks at 320/375/768px confirm two screens, prefilled EMI, blank optional costs, no transport/day-to-day defaults, preserved personal choice on expense edits, review/back/save amounts and no-salary personal totals, without overflow or runtime errors. Full signed-in E2E remains unverified due to the previously documented local database download limitation.

## Stop old personal-cost imports in budget setup, 23 Nov 2026

The preset buttons had been removed, but guideCosts still pulled Transport and Day-to-day spending from old expense records. New setup now excludes those record categories, including Daily commute, while preserving expenses explicitly present in an existing budget/draft. Removed the same two suggestions from the legacy cost-entry presets. No stored expense or financial record is deleted. Personal spending stays the single user-chosen amount and Save & invest remains the remainder. Regression coverage includes the actual old-record inputs and preservation of a manually entered Transport row. Verification: lint, TypeScript, 782 unit tests, 40 Python tests and production build pass. Browser checks at 320/375/768px supply old Transport and Day-to-day spending records, confirm neither is auto-added, allow a smaller personal amount, and verify the correct savings/save payload without overflow or runtime errors. No hosted expense records were deleted.

## One emergency and sinking goal, 23 Nov 2026

Supports one bills_fund goal with emergencyReserve and emergencyReserveDate in existing planning_settings. No competing goal type or new tables. Bills keep their amounts, cycles and due dates. The shared corpus is counted once; scheduled bills use only the balance above the reserve. Monthly funding builds a missing reserve by the earlier of its original deadline and 12 months, alongside bill funding. Reserve assumptions exclude projected investment returns. The existing goal editor preserves and edits both reserve fields, and saving includes the reserve in the stored target.

Withdrawal previews protect the reserve when the combined goal is selected, unless Use the emergency reserve too is explicitly selected. Home still derives emergency coverage from the combined goal, capped at the reserve target. A parameterized owner-requested maintenance script atomically keeps the sinking goal ID, groups ownership shares by holding, reassigns any bills, preserves the emergency deadline, then removes the redundant emergency goal. Immutable plan history, holding balances and provider SIPs remain unchanged. A private pre-merge backup is outside the repository. Verification: lint, TypeScript, 781 unit tests, 40 Python tests and production build pass. PostgreSQL/PGlite verifies the actual maintenance script preserves bill counts and pooled shares and refuses a foreign-owner pair. Mobile checks at 320/375/768px preserve reserve, deadline and bills on edit, and verify protected withdrawal previews plus explicit emergency access without overflow or runtime errors. The owner-scoped backend merge was applied after the compatible production release and verified: one combined goal, all five bill records and original deadline preserved, pooled investment ownership unchanged. Historical plans remain unchanged and require a one-time review to use the combined goal. The initially interrupted database call was verified not to have applied before retrying.

## SIP capacity uses the saved guided budget, 23 Nov 2026

Fixed loadBudget ignoring current standalone guided budgets, which made SIP capacity fall back to old income/expense records and show zero or incorrect savings. savedBudgetInputs reads the same versioned/legacy budget format as Budget, includes its personal spending, counts included loan rows once, respects excluded loans and no-salary plans, and excludes planned investments from expenses. The same loader feeds the SIP page and server confirmation. Read failures now surface instead of silently switching financial sources. Saved investment plans remain frozen until explicitly reconfirmed; no income records, holdings or loans are overwritten. Client calculation and connection errors now remain visible with a reload action and entered amounts retained. Regression tests cover the actual data loader and confirmation boundary with empty old income records. Verification: lint, TypeScript, 775 unit tests, 40 Python tests and production build pass. Mobile component checks at 320/375/768px show the saved guided budget capacity and nonzero suggestions, verify the save payload and retain entered amounts on simulated connection failure. Full signed-in E2E remains unverified because the local Supabase database image is unavailable. No hosted financial records were used for write tests.

## Lower-maintenance reviews and visible debt, 23 Nov 2026

Saved plan review flags now depend on source inputs, mapping or engine changes, not merely a new calendar day. Date validation when confirming an open draft is retained. Monthly card-statement generation, logging and reminders are unchanged. Loan and CAS reviews become optional three-month checks after the last known balance/import, with stable reminder keys and a next-week snooze using the existing seven-day RPC limit. Optional reviews appear below focus goals on Home and do not add to its task count.

Home adds a compact Debt repayment card with schedule-only expected balance, progress when original borrowing is known, EMI and expected payoff timing. Last recorded balances remain separate, actual balances/payment records/net worth are unchanged, missing data produces no invented payoff date, and scheduled payoff asks for lender closure confirmation. Existing loan management stays in Net worth. No schema changes. Verification: lint, TypeScript, 770 unit tests, 40 Python tests and production build pass. Mobile component checks at 320/375/768px verify estimated versus recorded debt, quarterly-review presentation, next-week snoozing and unchanged next-day card snoozing, without overflow or runtime errors. Full signed-in E2E remains unverified due to the documented local database download limitation.

## Budget without presets or planning prompts, 23 Nov 2026

Budget setup keeps income, known-cost review and the user's personal amount with Save & invest as the remainder. Removed preset cost buttons, including day-to-day spending and transport; new costs use a name and amount. Existing entered/recorded costs are preserved. The Budget entry is Create budget. Removed the SIP handoff CTA from the saved Budget view. The summary shows Fixed spending, Personal spending and Save & invest, with item editing in collapsed View and edit disclosures. SIP planning remains available elsewhere in the app. No schema or saved financial data changes. Verification: lint, TypeScript, 767 unit tests, 40 Python tests and production build pass. Real-component browser checks at 320/375/768px verify manual expense entry, personal-first calculation, all three saved totals, collapsed editing and absence of SIP links, without overflow or runtime errors. Full signed-in E2E remains unverified because of the previously documented local database download limitation.

## Personal-first budget setup, 23 Nov 2026

BudgetGuide keeps income and cost review, then asks how much to keep for Personal spending. Save & invest is the exact remainder after essentials and this amount, without rounding away user choices. Listed personal costs count within the amount, not twice; amounts below these costs or above available income cannot save. Existing SIPs are informational with a warning if the remainder is lower; no SIP is changed. No-salary cost setup is unchanged. Existing saved budgets are untouched until confirmed. Verification: lint, TypeScript, 767 unit tests, 40 Python tests and production build pass. Browser checks at 320/375/768px verify the personal input, exact remainder, overspend blocking and saved budget payload without overflow or runtime errors. Full signed-in E2E remains unverified due to the previously documented local database download limitation.

## Named unassigned money and actions, 23 Nov 2026

Net worth replaces the vague spare-money simplification hint with a separate per-holding list, derived from current ownership with decimal arithmetic. Each row shows the unassigned value/share and holding total. Assign to a goal reviews a goal, amount and rounded proportional share, then uses the existing transactional coverage save without reducing other goals. Unconfirmed calculated coverage must first be reviewed in the monthly plan. Saved manual mappings now count as confirmed ownership for withdrawal previews, even before a monthly plan exists. Restricted assets are visible but not called cash. Plan a withdrawal prefills that holding and amount; a source selector restricts the preview to the chosen holding with no silent substitution. It never trades or updates balances. No schema changes. Verification: lint, TypeScript, 765 unit tests, 40 Python tests and production build pass. Isolated browser checks at 320/375/768px pass for named holding values, goal/amount confirmation payload, targeted withdrawal links and source selection without overflow or runtime errors. Full signed-in E2E remains unverified because the local database image download is blocked, as recorded in the previous entry.

## One monthly planning flow, 23 Nov 2026

Your monthly SIPs uses hybridPlan/hybridVehicles, exactly as confirmation and goal projections do. Removed the separate step-allocation engine and automatic ₹500 per goal. Zero savings means zero new contributions. Both UI and server reject monthly totals above available savings; capacity is never inflated to fit a proposed plan. Budget is the source of available money, not URL parameters.

Goals no longer has a mapping/tidy approval inbox. Covered by remains inside each goal with an optional manual Change what covers this goal sheet. Normal planning preserves current mappings and fills free suitable ownership; no automatic refresh that trims confirmed shares. Emergency/essential vehicles remain separate from lifestyle vehicles. Removed mergeMapping's newest-choice-wins shrinking. save_goal_coverage is an authenticated invoker RPC using existing owner RLS and 100% trigger, locking the owner's profile, goals and holdings in the same order as confirmation. It edits one goal in a transaction, preserves all other goals and rolls back failure. No new tables or financial data changes on deployment. Applied migration 20261123034826_safe_goal_coverage; RPC invoker rights and denied anonymous execution verified.

Your plan is a compact read-only confirmed vehicle list with one Edit plan entry point to Your monthly SIPs. Goal math and frozen prior plans are secondary disclosures. Recommendations, confirmed plans and actual provider contributions remain separate. Existing investments and transactions are unchanged.

Verification: lint, TypeScript, 761 unit tests, 40 Python tests and production build pass. Isolated real-component browser checks at 320/375/768px verify editable amounts, over-budget prevention, zero capacity, save payload and fractional coverage edits without overflow or runtime errors. PostgreSQL/PGlite verifies atomic coverage rollback, unchanged other-goal shares, foreign-owner rejection and denied anonymous access. Full signed-in E2E could not start within the bounded attempt because local Supabase's database image download did not finish. No hosted financial records were mutated for testing.

What's live, what's open and the known gaps. Update this at the end of every task.
Last updated: 23 Nov 2026.

## Accepting a mapping makes room, 24 Nov 2026

Accepting one goal's suggestion failed with "more than fully used" when other goals already used part of the holding. `mergeMapping` (lib/mapping-merge.ts) now replaces the accepted goals' rows and scales down other goals' shares of any holding that would go over 100%. Save, Accept and Accept all all go through `replaceMapping`, which restores the old rows if the insert fails.

## Stepped SIP split, 24 Nov 2026

`lib/step-allocation.ts` decides each goal's monthly amount for Your monthly SIPs: emergency floor (1 month of essentials within 3 months, then 3 months within 6, net of what's saved), bills funds' `monthlyNeed`, ₹500 for every other live goal when the budget stretches to all of them, then closest goals first up to each goal's pace, then the rest of the emergency fund's pace. Without a budget it shows the full need. `sipSuggestions` now uses it and `sipPlan` (pooled) to place amounts in held funds; the hybrid engine is no longer used for these suggestions. Essentials come from the saved budget's non-personal rows (or records). AI does not calculate amounts (rule 2). Note: a bill due very soon can take most of a month's budget before the ₹500 minimums.

## Suggestions on Goals, 24 Nov 2026

`components/goal-suggestions.tsx` at the top of Goals. Mapping suggestions (`mappingSuggestions` in lib/goal-suggestions.ts) compare `proposeGoalMapping(..., [], ...)` with the current links per goal; Accept/Accept all/Change save via `saveGoalMapping`/`saveAllMappings` (lib/goal-suggestion-actions.ts), replacing that goal's goal_allocations rows (the DB trigger enforces 100% per holding; on failure the old rows are restored). `readGoals` now uses saved goal_allocations when a hybrid plan exists or any rows exist. Tidy suggestions reuse `simplifyHints` with spare money computed from the saved mapping, plus equity covering money needed within a year. "Not now" snoozes a suggestion for 7 days via `snooze_update` (its maximum). The app never buys or sells.

## Bank accounts only first for money due within a year, 24 Nov 2026

Pooled picking (lib/sip-plan.ts) no longer adds or prefers a savings account for 1 to 3 year goals; a held debt, arbitrage or liquid fund comes first, with the bank account as the NEARBY last resort. Goals under a year still prefer a bank account.

## SIP plan shows where the budget goes, 24 Nov 2026

The top card on Your monthly SIPs now splits the suggested amount (budget Save & invest, capped at what goals need) into: your holdings, funds you don't hold yet, and any part not suggested anywhere (`inHoldings`, `inNewFunds`, `unplaced` from `sipSuggestions`). "Total a month" is labelled as the amounts you've set.

## SIP suggestions reuse your closest fund, 23 Nov 2026

`splitForGoal` pooled path (lib/sip-plan.ts) falls back to a `NEARBY` list per category when nothing fits exactly, so a held flexi-cap fund takes a 3 to 5 year goal's money instead of "a new balanced advantage fund". Liquid and short-debt needs never fall back to equity. A new fund is suggested only when nothing held is close.

## SIP plan as one list, 23 Nov 2026

`/goals/sip` now renders `components/simple-sip-planner.tsx`: every holding you can add monthly money to (not FDs or EPF), each with a suggested amount from `sipSuggestions` (lib/simple-sip.ts, built on hybridPlan/hybridVehicles; basis is what goals need, capped at the budget's Save & invest when it has one) and an editable amount, plus "Suggested, but you don't hold one" kinds of fund. Save writes a confirmed hybrid plan with the typed amounts as per-holding minimums and monthly = their total. `confirmHybridPlan` no longer rejects plans above the budget (monthlySavings = max(capacity, monthly)); the screen shows a note instead. HybridPlanner stays for the Your plan view.

## Home stops suggesting new funds, 23 Nov 2026

Home's This month keeps only the "Add dates to plan your goals" cue from `missingVehicleCues`; "Set up a liquid fund" style cues are left out (they ignore bank accounts and don't suit the owner with no salary). The snooze button reads "Remind me tomorrow" everywhere.

## SIP planner with nothing to invest, 23 Nov 2026

`components/hybrid-planner.tsx`: when the budget leaves ₹0 a month (no salary or a deficit), the ₹0 / ₹0 figures, deficit line, recorded SIPs line and the Monthly plan amount field are replaced by "Nothing to invest each month right now" with a link to Budget. The starting monthly amount is capped at what the budget allows, so a stale saved amount no longer shows a red error. Validation copy is plain. After Confirm plan, Your plan replaces the planner in history, so Back no longer returns to the planner.

Verification: npm run check and the full e2e pass. The e2e now reflects the hybrid design: after a plan is confirmed, new holdings and goals are covered once the plan is confirmed again.

## Budget setup fixed, 23 Nov 2026

Walked the budget flow in the browser and fixed what lost information. `components/budget-guide.tsx` is now three steps: income with "No salary right now", one costs list prefilled from every recorded cost and loan EMI (groceries and day-to-day spending included; personal-like names count as Personal spending) with one-tap common costs, then review. `recommendBudget` (lib/budget-guide.ts) rounds Save & invest down to ₹500, gives the rounding to Personal spending, and counts existing SIPs inside Save & invest. Budget sheets can be saved with `noSalary: true` and salary 0 (schema refine), meaning monthly costs only; loadBudget then reports income 0 and the costs. `components/budget-experience.tsx`: every row is tappable (edit, move between Essentials and Personal spending, remove), income and Save & invest open their own sheets, each Save writes the budget, "Use ₹X for Your plan" links to the SIP planner, options are Run setup again and Reset. Removed unused components/budget-sheet.tsx and budget-targets.tsx.

Verification: npm run check passes; the e2e budget steps pass against a fresh user. The full e2e currently stops earlier, at the hybrid plan section from d74419c (line ~370: after Confirm plan, the Goals link leads back to the SIP planner, so House isn't on screen). It fails identically without these changes.

## Hybrid goal allocation engine, 22 Nov 2026

Hybrid is the default in the existing SIP planner, Your plan, goal summaries and local Ask amount calculations. funding-math shares effective annual-to-monthly conversion and end-of-month contributions with tracker. hybrid-engine uses decimal.js-light with integer INR outputs, deterministic capped water filling, essential minimums then essential needs, flexible minimums then weighted remaining needs. Policy contains priority 3/2/1, urgency 1.5/1.25/1, return defaults, a 10% of monthly capacity At Risk threshold, 45-day stale valuation checks and a visible 12-month undated emergency build period. Missing risk uses balanced long-term defaults. User assumptions remain intact and are flagged when optimistic. Expired/current-month goals report immediate cash needs, not an invented monthly requirement. The existing bills schedule supplies dates to hybridBillsForecast; it checks first-cycle cash gaps and later month-end contributions without assuming returns. Scheduled loan EMIs reduce foreclosure targets through the existing loan model and are counted once in expenses.

hybrid-mapping reuses proportional goal_allocations. Confirmed ownership is unchanged until approval. Normal mapping preserves pinned shares; an explicit reviewed refresh can trim excess projected coverage and propose reusing the released share. Essentials first choose a suitable dedicated held vehicle; flexible goals cannot take that holding's spare share. Two-decimal percentages are validated against 100% totals. Locked/pledged/restricted assets and valuation uncertainty are visible. Units and live NAV feeds are not required; CAS/manual balances remain the valuation workflow. Undated ordinary goals do not get an invented date or automatic coverage, though explicit monthly preferences are supported.

Goal planning_settings holds target basis, priority, essential/flexible category, minimum monthly amount, contribution return and completion. holdings.planning_details holds availability, access date and valuation date, separate from updated_at. No existing amounts or assumptions are backfilled or overwritten. Goal forms and holding forms expose these under secondary preferences. Completing a goal releases its mapping; deleting already cascades mappings without deleting holdings.

allocation_plans is append-only under owner RLS. Each confirmation recomputes server-side, verifies budget and source revision, then atomically saves profile preferences, validated percentage ownership and a timestamped input/result snapshot with engine version, policy, manual overrides and vehicle recommendations. Historical results and vehicles are frozen, not recomputed under newer rules. Source revisions cover goals, holdings, budget, recurring income/expenses, loans/payments, bills and risk. New data produces a recommendation and stale-plan banner; confirmation stays explicit. Old save entry points cannot bypass history. Ask and extra-money previews do not directly modify confirmed plans. No actual contributions or balances are changed by recommendations or plan confirmation.

UI reuses existing routes and vehicle rows. Available/required savings lead; vehicle amounts remain primary. Goal calculations, manual overrides, policy, ownership and recent historical plans sit in disclosures. Essential order includes bills; flexible order uses weights. Explicit holding destination amounts and goal overrides are manual choices within the same budget; essential-minimum tradeoffs are flagged rather than silently overwriting those choices. Provider setup and actual investment updates remain separate. One-time existing-savings inputs are capped by unallocated recorded liquidity; the extra-money tool separately previews hypothetical new cash, which must be recorded before being treated as actual holdings.

Applied migrations: 20261122161904_hybrid_goal_allocation and 20261122163637_hybrid_risk_revision. Generated Supabase types refreshed. The CLI migration generator was attempted but its telemetry path was read-only, so committed filenames match hosted migration versions instead. RLS and atomic rollback/history behavior are tested using real PostgreSQL in PGlite. No hosted financial records were used for write tests.

Verification: 748 unit tests across 88 files and 40 Python tests pass, plus lint, TypeScript and production build. Focused mapping tests passed again after the final zero-target release guard. Browser component edit/save/reopen/stale-review/history flows passed at 320px, 375px (beige and black), and 768px (white), with no overflow or runtime errors. Real PostgreSQL/PGlite tests verify owner isolation, immutable snapshots, stale-input rejection and atomic rollback. Hosted read-only checks under an unrelated authenticated identity verified revision functions and empty history isolation; invoker rights and denied anonymous confirmation/history updates were checked. Full signed-in Playwright was attempted but local Supabase startup could not download its Postgres image (registry Forbidden); no hosted finance records were mutated for testing. CAS review now records a valid per-row NAV valuation date, falling back to the statement date, while preserving access metadata and explicit zero-unit redemptions.

## Remove retired category minimums, 22 Nov 2026

The owner requested removal of all Previous category minimum inputs. Only named holding inputs remain. Preference parsing and reservation calculations discard old type keys, so these amounts do not silently consume the budget. Saving writes only holding keys to the existing preference column. No change to recorded SIPs or holdings. Verification: lint, TypeScript, 712 unit tests, 40 Python tests and production build passed. Mobile component check confirms legacy rows and save payload keys are removed while named amounts remain.

## Named holding minimums and separate essentials, 22 Nov 2026

Monthly minimum inputs list every named holding rather than only types. Store owner-held `inv:<holding ID>` keys in the existing plan preference JSON. Server validation checks ownership against loaded holdings. That holding’s current SIP counts once; reserve only the shortfall before goal recommendations. Add the reservation to its provider setup instruction. No automatic financial-record edits. Legacy type minimums remain editable and count named reservations toward their totals, avoiding double reservation. Deleted holding preferences are omitted when editing.

Pooled SIP recommendations reserve suitable essential holdings first, preferring their linked vehicle. Other goals cannot reuse those holdings. Near-term lifestyle contributions prefer an available bank account, then another suitable liquid fund. Missing essential and other vehicles have separate placeholder keys, including lump-sum setup steps. Existing recorded SIPs are not silently moved. No schema migration is needed.

Verification: 711 unit tests and 40 Python tests pass. Named-holding edit, save, reload and setup-instruction component flows pass at 320, 375 and 768px without overflow or runtime errors. Lint, TypeScript and production build checked. Signed-in hosted data was not mutated for testing.

## Separate SIP purposes and quieter Home, 22 Nov 2026

Home leads with net worth, followed by status, the aggregate card logging nudge, useful actions and focus goals. The upcoming EMI card is removed. Existing preferences to omit payment lists and plan steps remain intact.

Monthly recommendations show Safety & essentials (emergency, bills, loan payoff), Lifestyle goals (other goals under five years or undated) and Long-term goals (five years or retirement). The same held vehicle can appear in multiple purposes. Display totals conserve the original contributions; provider setup remains one instruction per holding. Custom or unmapped contributions remain visible separately. Your plan shows purpose amounts beneath shared vehicles without a goal breakdown accordion.

Withdrawal previews use the selected goal before unassigned money. Other-goal permission cannot consume emergency or bill reserves unless that protected goal is explicitly selected. Additional protected-goal shortfalls are flagged. No financial records or mandates change automatically.

Verification: lint, TypeScript, 703 unit tests, 40 Python tests and production build passed. Isolated Home and SIP component browser checks passed at 320, 375 and 768px with no overflow or runtime errors. Signed-in end-to-end checks were not run because local Supabase is not running.

## Plan reuses what you hold, 22 Nov 2026

`pickFund` and `splitForGoal` (lib/sip-plan.ts) now fall back to any suitable fund or bank account that goals don't fully use (free share above 0), instead of only ones no goal touches. With automatic coverage almost every holding is partly used, so the old rule kept suggesting a new liquid fund. A new fund is named only when everything suitable is fully used.

## Home without payments or plan steps, 22 Nov 2026

The owner is between salaries and doesn't track card bills as paid or unpaid. Home no longer shows plan steps or card bill payments (and Mark paid is gone). `cardBillNudge` (lib/home.ts) shows one line from the 1st of each month, linking to Cards, until every card has a bill for last month; per-card "Log statement" reminders are left out of This month. The coming-up row counts EMIs of loans not on a card only. Your plan still lists its steps.

## Calmer Home, 22 Nov 2026

Home (`app/(app)/today/page.tsx`, `components/home-sections.tsx`) now reads: status line (green, amber or red from `homeStatus` in lib/home.ts: an overdue card bill, then a focus goal that's behind or short, else on track) with the count of things to do; This month (`thisMonth`: payments due within 10 days, update reminders and setup cues, plan steps from `planSteps`, and a card milestone only when within ₹10,000 or 30 days), rendered by `UpdatesDue` with a title and no Tomorrow button for payments and steps; the total going out in 30 days (`upcomingPayments`: unpaid card bills plus EMIs of loans not on a card); Focus goals with the emergency fund in months of essential costs and EMIs; and Your money (own, owe, spare, net worth). `home-balance.tsx` and `home-overview.tsx` are removed; `data-guide` targets `home-focus` and `net-worth` are kept.

Verification: npm run check passes. The e2e passes through the new Home step and up to Ask. Open: the Ask part of the e2e fails from b2c1e62 (withdrawal previews answer the skin treatment question directly, while the test expects a follow-up question). That test needs updating for the new Ask behaviour.

## Home setup cues and next actions, 21 Nov 2026

Home now merges missing-vehicle setup cues with card statement, loan-balance and CAS reminders under Next up. It shows three actions, keeps a setup cue visible among routine updates and offers Show more for all remaining actions. Goals needing one category share a cue; suitable owned vehicles, reached goals, EMI-completed loans and adequately funded on-track goals do not generate a new-fund prompt. Undated purchases ask for timing first. Record fund uses an allowlisted category to open the existing Net worth add form with blank amounts and no scheme name. fromPlan=false prevents the record flow from deducting one-time planning money. Closing the sheet clears the category. Tomorrow reuses existing owner-scoped snoozes. No database changes or hosted financial writes.

Verification: lint, TypeScript, 691 unit tests, 40 Python tests and production build passed. Twelve responsive fixture flows cover four widths and three themes, setup-cue visibility, Show more, tomorrow snoozing, category handoff, clearing the prefill, and the actual investment form saving only after confirmation with fromPlan=false. Suitable-held and empty states are checked separately. Local signed-in integration remains unavailable without the database image.

## Monthly minimums and fewer details, 21 Nov 2026

Removed Goal breakdown from every vehicle row, leaving the monthly amount and Covers line. SIP creation lists every held investment type with an optional minimum, default zero. Existing SIPs satisfy minimums before any additional amount is reserved; the remaining budget is recalculated by the existing goal planner. Chosen minimums persist in profiles.plan_sip_minimums and reload when editing. Create plan saves the monthly total, preserved one-time amount and minimums atomically after owner-scoped validation, without changing holdings or mandates. Custom allocations are separate from goal recommendations; their forecast benefit starts once actual contributions are recorded. Net worth shows at most three simplification hints and reviews more than two bank accounts without inferring inactivity from balances. Applied hosted migration 20261121142356_sip_monthly_minimums; verified column, object/size constraint and existing profile RLS.

Verification: lint, TypeScript, 682 unit tests, 40 Python tests and production build passed. Twelve responsive browser flows cover 320/375/768/1024 pixels and three themes, zero defaults, three ₹500 minimums, recalculated recommendations, over-budget blocking, explicit save with preserved one-time money, reload and Your plan display. A failed-save fixture retains the choices. Hosted metadata confirms the preference column, constraint and RLS. No financial records were changed; full signed-in local integration remains unavailable without the database image.

## Vehicle-first planning and withdrawal previews, 21 Nov 2026

SIP preview now groups monthly contributions by vehicle and includes existing SIPs once. The pooled strategy reuses one suitable holding per horizon, preferring recorded contributions, or uses a category placeholder; near-term money cannot silently use equity or gold. Your plan shows full vehicle amounts, covered goals and optional dated breakdowns, plus explicit setup actions and running contributions. A read-only withdrawal planner is available through + and Your plan. It uses unassigned eligible money before selected-goal money, requires opt-in for other goals, protects emergency reserves unless selected and excludes unverified locked/maturity-dependent assets. It recomputes automatic coverage after lower balances with targets unchanged, showing additional dated shortfalls. Amount-based withdrawal questions in Ask use this same deterministic calculation without a provider call; follow-up AI history codes known typed names and masks identifiers. No SQL, hosted financial writes, orders or mandates.

Verification: lint, TypeScript, 672 unit tests, 40 Python tests and production build passed. Twelve responsive browser flows cover four widths and three themes for pooled preview totals, save confirmation and preserved one-time amounts, vehicle-first monthly steps, direct withdrawal previews, goal impacts and no unsaved writes. New tests cover reserve protection, locked-asset exclusion, rupee conservation, compatible owned vehicles, avoiding double-counted SIPs, coded chat history and provider-free withdrawal answers. Full signed-in local integration is unavailable because the local database image is absent; no hosted account data was changed.

## Compact asset summary, 21 Nov 2026

Total value and the holdings count now share one line. Removed Last edited from the portfolio overview and every holding row. A recorded CAS import date remains visible; an unknown import date no longer adds placeholder text. No financial data or calculations changed.

Verification: npm run check and production build passed on the latest branch. Browser checks at 320, 375, 768 and 1024 pixels confirm a single-line header, no edit dates, working allocation tabs/search and no horizontal overflow. Full signed-in local integration was not rerun for this presentation-only change.

## Automatic goal coverage, 21 Nov 2026

Goals no longer use hand-made links. `readGoals` (lib/data.ts) tracks each goal with no links to learn what it needs, then `autoAllocate` (lib/auto-allocate.ts) splits holdings like a waterfall: emergency fund up to a third, bills funds and goals due within a year (soonest first), the rest of the emergency fund, then plan order (must haves first unless a custom order is set). Each goal draws only from pools that suit its horizon (cash-like, debt, hybrid, equity, gold, retirement accounts); goals over a year away get growth credit at the holding's return. A no-date loan payoff goal needs what closing costs today. New SIPs with no value go to the first goal they suit. Each goal carries `cover.why`, shown under "Covered by". The `goal_allocations` rows are left in the database untouched but ignored; the share field, Link buttons, Remove from goal and the import goal picker are gone. Net worth has a read-only Simplify your portfolio card (lib/simplify.ts): same-type funds, tiny holdings, money no goal needs. The This month checklist stays mounted after the last tick so Undo works. No migration.

Verification: npm run check and the e2e happy path pass (e2e numbers updated to the automatic split).

## Focused actions and editable spending, 21 Nov 2026

Implemented the owner-requested Cards, Your plan, quick-menu and Net worth cleanup. Cards keep milestones visible with optional pace details and one Log bill action; Which card to use is removed. Your plan puts the complete checklist before folded allocation details and avoids repeated budget totals. Extra money and SIP plan live in +; SIP planning can start with the saved Save & invest amount. Net worth top update/import actions are removed, loan rows open management, loan updates return to Net worth and closed loans are hidden. Budget Personal spending is editable and adjusts Save & invest; invalid totals and named-item target gaps prevent saving. Removed Rebuild with guide and salary-coverage UI; old salary URLs redirect to Budget. No database migration or hosted financial write.

Verification: lint, TypeScript, 648 unit tests, 40 Python tests and production build passed. Twelve Cards fixtures and twelve combined responsive fixtures cover four widths and three themes, statement forms, editable Personal spending, reciprocal allocation changes, named-item minimums, unsaved previews, loan management and + shortcuts. Full signed-in local integration remains blocked by the previously confirmed database-image extraction limit.

## Simpler Goals and Budget pages, 21 Nov 2026

Goals no longer repeats Home reminders or an extra Next step card beside the plan link. The existing money-plan form remains available through a single Plan monthly contributions entry when no plan exists, or Your plan when saved. Goal cards use smaller icons and shorter statuses; exact amounts/inflation move behind Show details, alongside existing management access. Focus goals contains only the first three unfinished goals, Other goals the rest, and Covered is separate at the bottom. Budget removes the filler subtitle and balanced-plan reassurance, uses Edit in the income header and a single primary SIP action. Rebuild and Reset move into Budget options. Only itemised buckets expand, eliminating accordions that repeated the same amount. The inactive salary-coverage prompt is now a quiet link; active warnings remain visible. A shared useDayRefresh hook preserves midnight/wake refresh after reminders move off Goals. No calculations or saved data are changed.

Verification: lint, TypeScript, 648 unit tests, 40 Python tests and production build passed. Twelve responsive fixtures cover four widths and three themes for both pages, covered-goal grouping, real monthly-plan form opening, detail toggles, quick budget editing, SIP links, rebuild cancellation and reset confirmation. Additional checks cover between-jobs suppression and the empty budget entry. Nested goal-action bodies are mocked in the layout fixture; existing action/finance tests cover their unchanged logic. Full signed-in local integration remains blocked by the previously confirmed database-image extraction limit.

## Simpler Home, 21 Nov 2026

Home now uses one balance card with current net worth, compact asset/debt totals, direct holdings navigation and the extra-money shortcut in its footer. Removed the repeated holdings link, standalone extra-money card, filler subtitle and asset/debt ratio bar. Focus-goal rows are shorter without changing the first-three order or between-jobs status. The closest milestone is one tappable card with amount left, progress and deadline, without duplicate navigation or repeated spend totals. Empty milestone cards are hidden; no-goal and all-covered states stay concise. Home uses a compact UpdatesDue variant while other tabs retain the existing reminder layout. No financial calculations or data writes changed.

Verification: lint, TypeScript, 648 unit tests, 40 Python tests and production build passed. Twelve responsive browser fixtures cover four widths and three themes, single holdings/extra-money navigation, three focus goals, milestone links and snoozing. Additional checks cover empty/covered states, long labels and negative net worth. Full signed-in local integration remains blocked by the previously confirmed database-image extraction limit.

## Loan foreclosure and extra-money access, 21 Nov 2026

Found a loan with an outstanding balance but no payoff goal, while Portfolio linked orphaned loans back to Goals and exposed no independent management controls. Added Manage loan in Net worth for all active loans and a folded Closed loans history. Explicit closure zeroes and confirms the balance, retaining EMI/payment history; deletion requires confirmation and blocks while a payoff goal remains linked to avoid stale legacy loan fields. Standalone budget reads drop EMI rows for closed/deleted loans without adding unapproved new ones. Goal deletion now explains that the loan remains separate. Restored I have extra money in the global + menu, added a Home action and mounted the existing preview for empty-goal pages with a useful empty state. No schema change. On the owner's foreclosure report, repaired the uniquely matched IDFC loan to a confirmed zero balance; verified its existing payment record remains.

Verification: lint, TypeScript, 648 unit tests, 40 Python tests and production build passed. Twelve responsive loan-management fixtures cover four widths and three themes, explicit closure, cancellation, closed history and permanent deletion. Additional browser checks cover linked-goal protection, failed closure, extra-money shortcuts on Home/Net worth/Goals/Cards and the no-goal preview. Production SQL verification confirms the IDFC balance is zero and the prior payment record is retained. Full local signed-in integration remains blocked by the previously confirmed database-image extraction limit.

## All monthly steps visible, 19 Nov 2026

This month now renders all visible SIP checklist steps without a two-item limit or Show all/Show fewer toggle. Ticking, the 10-second Undo window and plan details remain as before. No calculation or database changes. Verification: lint, TypeScript, real-plan regression tests and production build passed. Updated the existing end-to-end expectation to require no Show all/Show fewer controls.

## Optional budget-to-SIP planning, 19 Nov 2026

Removed the personal estimate option from guided setup and quick edits. Added Save & create SIP plan after budget calculation and Create a SIP plan on the saved overview. /goals/sip prefills a validated positive monthly amount and previews the existing goal allocation engine. The owner can reduce the amount to retain accessible savings, sees existing SIPs counted once, and explicitly saves the monthly plan through the existing owner-scoped action. Recorded SIPs above the selected amount block saving. Existing one-time planning money is preserved and included in preview. Saving a budget alone remains independent. No investment records, bank mandates, trades or SQL migrations are created.

Verification: lint, TypeScript, 642 unit tests, 40 Python tests and production build passed. Twelve responsive SIP-preview fixtures cover four widths and three themes, validated prefills, source-amount limits, recorded-SIP shortfalls, preserving existing one-time input and explicit save. Additional browser checks cover failed saves, the budget-save handoff, saved-budget links and removal of the estimate option. Full signed-in local integration remains blocked by the previously confirmed database-image extraction limit.

## Personal estimate option removed, 19 Nov 2026

Removed the Help me estimate calculator from guided setup and monthly editing at the owner's request. The optional manual Personal spending field and standard recommendation remain. No budget amounts or stored records are changed.

## Paired questions and fewer prefilled costs, 19 Nov 2026

The initial known-cost list now excludes groceries, day-to-day expenses and transport; loan-linked rows remain available even when their names mention transport. Grocery amounts are entered later without a default, and personal transport/day-to-day spending stay in the Personal step/calculator. Missing essential questions appear in pairs with one Continue action; blank/zero means not applicable. Back navigation preserves entered amounts and stable row identities avoid duplicates. Other custom commitments have their own short add step. No saved budget or financial record is rewritten until explicit Save.

Verification: lint, TypeScript, 641 unit tests, 40 Python CAS tests and production build passed. Twelve responsive browser flows cover four widths and three themes, deferred initial costs, two labelled questions, empty defaults, Back preservation, no duplicate rows and explicit save. A separate empty-record flow verifies two pairs, blank/zero omission and stable totals. The signed-in local Supabase check remains blocked by the previously confirmed database-image extraction limit.

## Personal bucket and routine calculator, 19 Nov 2026

Renamed the active guilt-free bucket to Personal spending, covering personal transport, day-to-day spending and fun. Added an optional calculator in guided setup and quick edits, with monthly transport, daily spending, days per month and fun money. The transparent estimated total is checked against income left after Essentials and includes named personal costs as a minimum, not an extra charge. Applying an estimate changes only the proposal and visibly changes Save & invest; explicit Save remains required. Recognisable non-loan commute/transport expenses are grouped into Personal in the client view without a hosted write, and stay within the combined envelope when a guided plan is created. No annual contribution or goal linkage is added. Quick edits also allow moving non-loan costs between Essentials and Personal. An optional JSON marker makes the initial grouping one-time and preserves subsequent manual choices.

Verification: lint, TypeScript, full unit suite, targeted personal-calculator regressions, 40 Python tests and production build passed. Twelve responsive browser flows cover four widths and three themes, daily/day-count validation, guide estimates, explicit save, quick edits and combined-target adjustment. The local signed-in Supabase check remains blocked by the previously confirmed database image extraction limit.

## Three-bucket budget, 19 Nov 2026

Combined Savings and Investing into Save & invest throughout guided setup, recommendations, overview and quick edits. Removed annual-contribution and emergency-buffer questions. Recommendations reserve optional/default spending room and allocate the remainder to one future-money target; no internal savings/investing ratio is chosen. Existing rows are grouped without a write; optional rules.future supports an aggregate target while older separate targets remain readable. Combined target gaps count existing named saving/investment items once. Annual goal contributions are not imported or created. Existing annual provision rows are preserved until explicit edit or replacement. No SQL migration.

Verification: lint, TypeScript, unit suite, combined-target action regressions, 40 Python tests and production build passed. Twelve responsive guided flows cover four widths and three themes, one recommended target, no annual/buffer steps, explicit Save/reload and expense removal into guilt-free spending. Additional browser verification covers legacy combined totals, named-item preservation, aggregate minimums and rebuilding without annual provisions. The signed-in local Supabase check remains blocked by the previously confirmed Postgres image extraction limit.

## Guided budget and compact overview, 19 Nov 2026

Replaced the live Budget entry with Plan my budget for new users and a compact four-bucket overview for saved budgets. The guide confirms income and known costs, asks only about missing essential categories, collects annual provisions, emergency-buffer status and an optional guilt-free preference, then offers editable rupee recommendations and one explicit Save. Recommendations are deterministic and explain their starter assumptions. No external AI, goal linkage, SIP import or new table is required. Optional standalone metadata prevents guided plans from feeding existing goal/runway money calculations and prevents automatic loan insertion during read. Legacy budgets remain visible and unchanged until explicit rebuild/save. Edit monthly amounts supports quick cost/target changes and removal; future amounts stay fixed and spending receives the remainder. Reset returns to the clean entry screen.

Verification: lint, TypeScript, 636 unit tests, 40 Python CAS tests and production build passed. Twelve responsive browser fixtures cover four widths and three themes, full guided creation, known costs, annual provisions, editable recommendations, explicit save, compact collapsed overview, reload, quick cost removal and rebuild cancellation. Extra browser cases cover unaffordable costs, no intermediate writes, failed-save answer retention, load-error blocking and confirmed/cancelled reset. The signed-in e2e flow is updated; local Supabase remains blocked by the unavailable Postgres image. No hosted user budget was changed during verification.

## Stable budget targets and Personal spending, 19 Nov 2026

Budget now offers explicitly confirmed savings and investing targets, defaulted from current category amounts, with percentage or fixed-rupee basis. Existing budgets keep manual allocations until opt-in. Targets include existing SIPs and named rows; derived rows fill only target gaps. After commitments and targets, all remaining money goes to Personal spending. Named personal costs use this balance and Free to spend updates automatically. Deleting a commitment no longer redistributes money into future targets. Named allocations above targets block saving until reconciled; income shortfalls remain visible without silently cutting targets or costs. Rules are optional fields in the existing owner-scoped JSON document, normalised on server save and downstream reads. No SQL migration or hosted financial-data rewrite.

Verification: lint, TypeScript, 628 unit tests, 40 Python CAS tests and production build passed. Twelve responsive component fixtures cover four widths and three themes, including explicit target adoption, delete-to-personal allocation, earmarking personal costs, Save/reload, income-linked percentages, cancellation and Undo. Extra browser checks cover fixed rupees, below-item target conflicts and failed-save preservation. The signed-in e2e flow is updated; a full local Supabase-backed run remains unavailable in this environment.

## Suggested remainder split, 19 Nov 2026

Reviewed and retained the latest single-source Budget simplification (ed6cc5f). Unassigned money now shows an editable savings, investing and guilt-free proposal using the current category proportions, or a disclosed 40/40/20 starter mix if none exist. Integer rounding accounts for every rupee. Use this split changes only the draft, followed by explicit Save. Existing commitments and loan exclusions are preserved. No database change.

Verification: lint, TypeScript, 618 unit tests, 40 Python tests and production build passed. Twelve responsive browser fixtures cover four widths and three themes, including deletion, editable proposals, over-allocation blocking, explicit acceptance, Undo and final Save. The signed-in end-to-end test was updated; the local Supabase stack remains unavailable in this environment. No hosted financial records were changed during checks.

## One simple budget, 19 Nov 2026

Budget is now the single source of truth for monthly income and costs. `loadBudget` (lib/data.ts) reads the saved budget sheet when there is one, so Your plan, Covered till salary, Ask and the goal calculator use it; without one it falls back to income and expense records. `/goals/budget/records` redirects to Budget. The Help me build assistant, the allocation and planner components are removed. A new budget starts as an unsaved draft filled from recorded costs, loan EMIs and SIPs (`fillFromRecords` in lib/budget-assist.ts); "Fill from my records" adds anything missing later. The top card shows income, the bar, what's not assigned (To savings / To investing), over-budget help, and the goals line with "Use ₹X for Your plan" (`applySheetToPlan` sets profiles.plan_monthly to savings plus investing). Rows are compact and tap to edit. A sticky bar holds Undo and Save, with a leave warning while unsaved. No migration.

Verification: npm run check and the e2e happy path pass. The e2e also drops two assertions made stale by the owner's 18 Nov removals (holdings gain line, "What you owe on loans" region name).

## Assisted budget option implemented (superseded), 19 Nov 2026

Added the working Help me build my budget entry below income. It reviews known costs/current draft items/EMIs/SIPs, collects missing expenses and presents editable additional savings, investing and guilt-free amounts. Known source identities and names prevent common duplicate entries; uncertain EMI overlaps and previously excluded loans are not silently included. Existing future allocations can be kept or explicitly rebuilt. Recorded SIPs are offered without automatically stacking them over existing saving/investing allocations. Only the final save writes the existing budget document; cancellation and failures leave the manual draft unchanged. The manual sheet and reset remain available.

Verification: lint, TypeScript, 612 unit tests, 40 Python CAS tests and production build passed. Twelve responsive assisted flows cover four widths and three themes. Browser checks verify known costs, missing expenses, editable proposals, explicit final save, cancellation, loan exclusion persistence, income shortfalls, over-allocation and failed-save isolation. Additional scenarios cover known SIPs, repeated-use de-duplication, already-complete plan reassurance and rebuilding existing allocations. Model regressions also ensure combined SIP capacity is not counted twice across goal types. No SQL migration, external AI call or hosted record rewrite is needed.

## Confirmed reset budget, 19 Nov 2026

Added Reset budget at the bottom of the Budget sheet with an explicit confirmation panel. The action deletes only the signed-in owner's budget document and starts the client sheet with income records and current EMIs. Other financial records are untouched. Cancelling leaves saved and unsaved data intact; failed resets show an error in the panel and preserve the visible draft. The server checks explicit confirmation before authentication/deletion and filters deletion by the authenticated owner. Existing RLS and grants support the action without SQL changes. No hosted budget was reset from the workspace.

Verification: lint, TypeScript, 605 unit tests, 40 Python CAS tests and production build passed. Twelve responsive reset cases cover four widths and three themes. Browser checks confirm no request before confirmation or after cancellation, preservation of unsaved edits on cancel, fresh recorded-income/EMI defaults, reset persistence after reload, no old-budget undo and preserved draft on failure. Embedded PostgreSQL now also exercises owner deletion while preserving the other owner's budget, alongside existing RLS/cascade checks. No hosted user budget was reset during verification.

## Expense presets and fixed-cost grouping, 19 Nov 2026

Added common expense choices including Rent, Utilities, EMI, Insurance, Subscriptions and Custom. Fixed presets fill the name/category with fewer inputs; Custom exposes the manual name/type fields and defaults to fixed. Groceries and transport remain variable. Expenses now separates Fixed costs from Variable & other expenses with subtotals. The EMI preset is marked already included and disabled while tracked EMI rows exist, avoiding accidental duplicate entry. Existing categories and amounts remain unchanged.

Verification: lint, TypeScript, 602 unit tests, 40 Python CAS tests and production build passed. Twelve responsive grouped-budget cases passed across four widths and three themes. Additional browser checks cover Utilities, Custom fixed defaults, variable presets, fixed subtotals, tracked-EMI duplicate prevention and an untracked manual EMI. No SQL migration is needed. Assisted budget creation was discussed as an optional future flow, not implemented in this release.

## Grouped budget list and typed adding, 19 Nov 2026

Budget rows are grouped into Expenses, Savings and Investments with section totals, income shares and contextual Add buttons. Full names are readable, expense subtypes remain visible and amount/percentage editing stays inline. An add/edit panel handles names, types and removal; changing category moves rows between groups. Savings/investment adds preset their category and omit an unnecessary category picker. Closing a panel leaves the draft unchanged. Existing rows and JSON storage are preserved, with no migration or hosted record rewrite.

Verification: lint, TypeScript, 602 unit tests, 40 Python CAS tests and production build passed. Twelve Chromium cases cover four widths and three themes. Browser flows exercise section-specific adds, direct amount/percentage editing, correct categories, moving edited items between groups, cancellation without blank rows, save/reload, EMI removal/restore and undo. No hosted financial records were modified from the workspace.

## Budget allocation and balanced review, 19 Nov 2026

Added a top category allocation bar with rupee amounts, income percentages and unassigned money. A compact draft review recognises affordability, goal capacity and existing progress as well as relevant gaps. The review never rewrites amounts, applies an ideal ratio or claims that savings are assigned to goals. It excludes reached/loan goals and discloses unknown goal pace in comparisons. Over-budget bars are explicitly scaled to planned spending; percentages still refer to income.

Verification: lint, TypeScript, 602 unit tests, 40 Python CAS tests and production build passed. Twelve Chromium cases cover four widths and three themes with the live allocation card. Additional checks verify live goal reassurance, completed emergency context, over-budget scale labels and zero-income guidance. Calculation regressions cover unassigned money, honest overspending warnings, unknown goal pace, no double-counting of goal SIPs and positive recognition without an imposed ratio. No schema or hosted financial-record changes are needed.

## Manual budget sheet, 19 Nov 2026

Replaced the ratio wizard and suggestion UI with a manual sheet. Each row has name, category, amount and percentage, with instant two-way conversion. Last-edited rupee values remain fixed when salary changes; percentage values resize. Totals allow partial allocation and clearly flag overspending. Active EMIs default to fixed-expense rows once; manual edits and removals persist. Older saved plans flatten into reviewable rows, with old debt allocations covering scheduled EMIs before any extra amount is added. No automatic save or hosted data rewrite occurs.

The existing JSON table stores version 2; no schema migration is required. Server validation protects row size, amounts, categories, unique loan rows and loan ownership. Separate goal-plan income/cost tools remain at `/goals/budget/records`. Verification: lint, TypeScript, 596 unit tests, 40 Python CAS tests and production build passed. Twelve Chromium cases cover four widths and three themes, including two-way amount/percentage edits, income changes, categories and saving. Additional cases verify removed EMI persistence and restoration, undo, over-budget plans and failed saves. Compatibility tests cover old nested budgets and prevention of duplicate debt. No hosted financial records were written from the workspace.

## Budget UX and optional EMIs, 19 Nov 2026

Prepared a three-step Salary/Split/Review editor with compact main-bucket rows and a separate panel for optional smaller allocations. EMIs are now explicitly selected per loan. No EMI is included by default; only selected loans affect ratio suggestions, debt detail suggestions, warnings and the Budget tab's recorded commitment summary. New loans are not silently opted in. Existing saved allocations remain intact and editable. The server checks ownership of selected loan IDs. The existing JSON storage supports this without SQL changes.

Verification: lint, TypeScript, 588 unit tests and production build passed. Twelve Chromium cases cover the three-step flow across four widths and three themes. Additional browser scenarios verify unchecked EMI defaults, cancellation of the chooser, a selected subset, saved selections after reload, opting out, cancellation of edits and nested percentage validation. Older plans default to no approved EMIs and keep their saved amounts. No hosted financial records are modified by this release.

## Ratio budget release, 19 Nov 2026

Supabase access recovered. Applied the budget table migration as recorded version `20261119061828` and aligned the repository filename with that hosted version. Existing balances, income, SIPs and loan records were untouched. Hosted metadata confirms owner-only RLS policies, authenticated CRUD grants and no anonymous access. No budget-table security advisories were reported. The previously tested feature is ready for production deployment.

## Ratio budget planner prepared, 18 Nov 2026

Implemented Plan my budget in the Budget tab: salary, editable main percentage buckets, nested parent-share ratios, goal links, custom labels, suggested main/detail splits and explicit Save budget. Recorded income and commitments remain available below. Warnings disclose underfunded costs, EMIs and SIPs. The planner does not execute payments or change recorded income, SIPs, expenses or goals.

New migration `20261119061828_budget_ratio_plan.sql` creates one owner-scoped document per user with RLS and account-deletion cascade. No hosted DDL or user-data writes have been applied. Two Supabase metadata calls never returned and were aborted; the CLI fallback reports AccessTokenRequiredError. Release is pending this migration, so the feature has not been pushed to the production branch.

Verification: lint, TypeScript, 585 unit tests including actual embedded PostgreSQL owner CRUD/anonymous/cascade checks, 40 Python CAS tests and production build passed. Twelve Chromium cases cover four widths and three themes; manual scenarios cover custom main buckets, main and child totals, salary-to-child amounts, save/reload, cancel and failed saves. Full local signed-in/RLS API tests remain blocked by the previously confirmed Supabase Docker image-download restriction. The new integration regression is prepared. No external AI calls or production secret retrieval occurred.

## Home milestone priority, 18 Nov 2026

Home now chooses the unfinished milestone with the smallest rupee amount left, across all cards. Deadline is only a tie-breaker after equal remaining amounts and progress. Completed, expired and invalid targets stay excluded; card-loan EMIs still do not count. This replaces deadline-first selection at the owner's request. Verified: lint, TypeScript, 19 Home/card unit tests and production build passed. No schema or stored data changes.

## Home and simpler portfolio, 18 Nov 2026

Home (`/today`) replaces Radar and is the default after sign-in and in the PWA manifest. It shows recorded net worth, three focus goals, the next unfinished card milestone and updates due. Goals use the same priority order as the detail page; reached goals are excluded. Milestones exclude completed/expired targets and loan EMI spending. Empty states link to the relevant section. The sticky plus remains above five navigation tabs.

Portfolio now offers Upload CAS and Update amounts. Invested/gain-loss summaries, manual units/ISIN fields, price-refresh controls, performance charts and post-import performance commentary are removed. CAS review-before-save and stored metadata remain. Radar routes redirect to Portfolio and archived server actions deny access. No tables or financial records were deleted. Earlier Radar work below is historical and is no longer an active goal.

Validation: lint, TypeScript, 572 unit tests, 40 Python CAS-reader tests and production build passed. Chromium fixtures passed 24 Home checks across four widths and three themes with populated/empty states; four responsive Portfolio edit/update form checks, six production-build legacy redirects and the PWA start URL passed. Full signed-in end-to-end checks remain unrun because local Supabase image downloads are blocked by Forbidden responses. No hosted financial data was changed.

## Experimental Radar reliability and migration replay, 18 Nov 2026

Experimental insights, suggested levels and dip orders now use the caller's current IST date and verified exchange calendar. Outdated, future, malformed, missing and nonpositive prices cannot produce an actionable lean or levels, receive no dip budget and cannot trigger reached prompts or take-profit suggestions. Saved close/date remains visible. Weekends, holidays and the verified special session use the completed-session calendar rather than a 24-hour age rule. A client day subscription rechecks on focus/foreground and while left open; it does not change the pure finance functions. Refresh all no longer declares every price current merely because requests succeeded or cooldown skipped a read. The owner's experimental approach is preserved.

The CAS reader retains explicit zero-balance fund entries so review can clear existing units/value by exact ISIN, but ignores closed funds not already tracked. An active folio/account position supersedes a closed entry for the same ISIN. Unknown raw balances are not treated as explicit redemptions. An action regression covers review, owner-scoped save and a subsequent NAV check, preventing stale units from restoring a redeemed value. Unknown/invalid units remain null. The existing dated holding-review migration skips an absent table, and foundation creates the matching column/constraint/comment. Versions and hosted migration history remain unchanged; no hosted migration or user-record mutation is needed. A pinned development-only PGlite dependency runs actual PostgreSQL migration/constraint/RLS regression cases for sorted fresh replay and existing-table/idempotent application without touching hosted data. Verification passed: lint, TypeScript, 567 unit tests, 40 Python tests and production build. The PostgreSQL cases exercise sorted Radar replay, existing-table/idempotent review application, size/object constraints and actual cross-owner updates under authenticated roles. Chromium fixtures passed 24 responsive detail/watchlist cases across four widths and three themes, plus focus and automatic IST-midnight rechecks, with no page errors. The current full signed-in e2e attempt was blocked before app testing by a PostgreSQL Docker image download returning Forbidden; its retrying child was stopped. Vercel deployment of 50d293d succeeded. No hosted migration or holding update was applied by the workspace.

## Invested, gains and Update prices, 18 Nov 2026

Net worth shows Invested and Gain/Loss (₹ and %) over holdings with a known invested amount, and how many are left out. Amount invested sits next to value in the holding sheet. New `holdings.units` (migration `20261128000000_holding_units.sql`, snapshot now carries `isin` and `units`) is saved by CAS imports and editable (with ISIN) for funds, stocks and gold. Update prices fetches AMFI's NAV file once, values units × NAV by ISIN (funds and ETFs, including gold ETFs) and shows old vs new for review; only ticked rows are saved. Stocks aren't priced yet. Code: `lib/prices.ts`, `lib/price-actions.ts`, `components/update-prices.tsx`; tests: `tests/unit/prices.test.ts`.

## Today's dip plan and Refresh all, 18 Nov 2026

The Radar page now opens with "Today's dip plan": one Refresh all button (refreshes each item in turn; "just refreshed" counts as up to date), a "Money for dips" budget (default ₹5,000, remembered on the device) split evenly across the watchlist, and for each item two buy orders (price, whole quantity, amount): the saved buy price or nearest suggested dip, then a deeper one (falling back to the one-year low). Held items also get a take-profit price. Reached steps are highlighted. The app never places orders. The watchlist is capped at 10 items. Code: `lib/radar/dip-plan.ts`, `components/radar-dip-plan.tsx`; tests: `tests/unit/radar-dip-plan.test.ts`.

## Experimental Radar insight and level suggestions, 18 Nov 2026

The owner chose the faster route to Buy/Hold/Sell insight. Radar items now show an "Experimental insight" lean with every reason listed (trend, 50/200-day averages, RSI, one-year range, NAV premium for funds, and the paper stock score once complete), on the list and at the top of each item. The automatic research result stays gated beneath it. The price-alert form explains how to choose levels and offers suggestions from the item's own year of prices (200-day average, typical three-month swing, one-year high and low); tapping fills the field, Save stores it. NIFTYIETF's type was corrected to index ETF in the hosted watchlist at the owner's request; its next refresh uses the ETF checks. Unit tests: `tests/unit/radar-insight.test.ts`.

## Local Radar checks run, 18 Nov 2026

The local stack started (Docker restarted, `SUPABASE_TELEMETRY_DISABLED=1`). The three Radar migrations apply locally; `20261118063622_radar_holding_review.sql` sorts before the table it alters, so a fresh local `migration up` needs `--include-all` (the file name matches hosted history, so it was not renamed). The Radar RLS block ran after the account-deletion test, which removes user A; it now runs before "row level security". Verified: lint, TypeScript, 534 unit tests, 37 Python tests, 68 RLS tests (including Radar) and the Playwright happy path.

## INDstocks support-confirmed partial history policy, 18 Nov 2026

The owner supplied a written support confirmation: OHLC is split/bonus-adjusted with two-decimal rounding, volume is raw, consolidations depend on split classification, and dividends/rights/mergers/demergers are not adjusted. The public API has no action endpoint or per-candle adjustment flag. This resolves the provider-policy question for split/bonus handling, not an independent event audit or full model readiness. The raw correspondence and personal identifiers are not committed. See investment-radar/INDSTOCKS_HISTORY_POLICY.md.

New explicit refreshes record policy and collection-time provenance in hashed snapshot inputs; old snapshots are unchanged. The history view/source checks now distinguish provider-confirmed partial coverage from complete relevant event/EPS coverage. Prices are never adjusted a second time. Turnover estimates from adjusted price times raw volume are withheld, including old estimates in live research, and the Gold paper model requires an explicit compatible turnover basis. Missing dividends mean price returns, not total returns; they do not alone prohibit price-only charts or correctly based P/E. No new schema, provider access, account read, private-data AI call or live recommendation is introduced. Verification passed: lint, TypeScript, 534 unit tests, 37 Python tests and production build. Chromium fixtures passed 24 new policy views plus 168 regression views across four widths and three themes, with no page errors; legacy snapshots retain the unverified label. The refresh-action test confirms a new history read, provenance capture, unchanged legacy snapshot and null turnover. Gold paper version 2 requires compatible turnover explicitly. Signed-in e2e remains unrun due to the previously verified local image-download Forbidden blocker. Vercel deployment of 76882b0 succeeded. Refreshing a selected instrument is required to save the new policy; no hosted record was rewritten from the workspace.

## Optional saved holding review, 18 Nov 2026

Added an optional holding-review form for confirmed stock holdings with an exact ISIN. The owner enters allocation target/band, thesis status and estimated exit costs, explicitly confirms ownership/context and presses Save. No defaults, recommendation, personal free text, provider request or AI payload is added. The review can be removed. The server derives ISIN and review time, validates input strictly and scopes all writes by authenticated owner plus Radar entitlement. Recorded allocation is derived from current matched Tracker values, never accepted from the browser. Saved context remains subject to the paper model's freshness checks and never bypasses source/model gates.

A nullable holding_review JSON column is applied under existing watchlist RLS, with object/size constraints and no changes to existing reviews or records. Save/remove action tests check auth, owner scope, server metadata, missing holdings, invalid values and failures. Local-only RLS regression now covers cross-owner review updates. Hosted schema inspection confirmed the JSON column, its constraint and unchanged enabled owner RLS. Generated hosted types confirmed the nullable/optional JSON field used in the checked-in types; unrelated generated differences were excluded. The migration file version matches hosted migration history (20261118063622). Security advisors reported no Radar-specific finding; existing unrelated admin-function and auth advisories are unchanged. Verification passed: lint, TypeScript, 525 unit tests, 37 Python tests and production build. Chromium fixtures passed 12 responsive save flows across four widths/three themes, plus saved-review date, removal, failure and no-longer-held removal checks. No page errors occurred. The local-only RLS regression is added but unrun because the local image-download Forbidden blocker remains; schema/policy inspection and action mocks do not substitute for signed-in e2e. Old reviews remain removable after a position disappears, while new saves require a current confirmed stock holding. Vercel deployment of 62f33d7 succeeded. Source verification and real historical validation still block live Buy/Hold/Sell. No hosted user review is written by the workspace.

## Paper holding and exit assessment, 18 Nov 2026

Added stock-position-paper-1 and integrated it into automatic research for owned stocks. It requires the entry model's complete verified inputs plus same-ISIN positive ownership, a confirmed allocation target/band, reviewed thesis and exit-cost context. Missing data never defaults to Hold. Complete inputs yield paper Hold candidate, Review holding or Review selling. A failed entry screen alone never becomes a sell instruction; over-allocation is a rebalancing review, not a full exit. Context freshness is a declared experimental 90-day limit.

Live research remains Research not ready with a null score, including when a synthetic paper exit case passes. The app does not yet collect/save reviewed target/thesis/cost context, and no current portfolio values are promoted to those facts. This work has no hosted mutation, migration or provider dependency. Verification passed: lint, TypeScript, 509 unit tests, 37 Python tests, production build and 168 responsive Chromium fixture cases with no page errors. Signed-in e2e remains blocked by the previously verified Docker image-download Forbidden response. Vercel deployment of ffa4bfa succeeded. Full recommendation release remains blocked on source verification and real historical entry/exit validation.

## Holding context independent of adjusted prices, 18 Nov 2026

Radar now carries read-only exact-ISIN holding context alongside the existing ownership flag. It combines matching recorded positions and shows recorded value plus share of all tracked investments in a folded Your holding panel. Holdings without ISIN remain in the denominator; no names or fuzzy matches establish ownership. These saved values are not a live broker balance, target allocation, confirmed thesis or a Hold/Sell release. Manual ownership without a matched value is explicitly distinct. Invalid/negative/fractional/nonfinite values and unsafe sums withhold affected amounts or percentages instead of producing misleading context. No schema, provider call, AI payload or hosted-record mutation is introduced. Verification passed: lint, TypeScript, 491 unit tests, 37 Python tests, production build and 24 responsive Chromium views across four widths and three themes. Signed-in e2e remains blocked by the previously verified local image-download Forbidden response; fixture checks are not a live signed-in test. Vercel deployment of 5310e77 succeeded. Buy/Hold/Sell remains unreleased while required source verification and model validation are incomplete.

## Source-contract review and test-runner recovery, 18 Nov 2026

Rechecked current primary provider documentation. INDstocks' changelog mentions a new adjusted-price field, but its history contract still documents only ts/o/h/l/c/v without the adjusted field name or split/bonus/distribution rules. This is a clarification lead, not verified adjustment coverage. IndianAPI's public historical-stat examples still do not settle the reported EPS definition or provider total-assets discrepancy. The live research gate remains unchanged. No provider was contacted and no paid service or credential was acquired.

Recovered the Supabase CLI telemetry failure using its documented SUPABASE_TELEMETRY_DISABLED=1 override. The local stack is absent; starting it reaches an image-download Forbidden response, so signed-in e2e remains unrun. Stopped that task's retrying start process. scripts/e2e.sh now opts out of telemetry and checks actual status variables because this CLI can return exit 0 with a JSON error. Missing/incompatible variables fail with a clear message before building or running Playwright. Bash syntax and controlled success/error-response shell checks passed. No app, schema, production key or hosted data changed.

## Stock valuation provenance and replay, 18 Nov 2026

The stock-paper-3 contract requires the price and underlying annual EPS behind every historical and peer valuation. It derives P/E itself, rejects earnings published after that valuation session, stale or impossible annual periods, missing adjustment verification and nonfinite ratios. Opaque provider multiples cannot unlock scoring. No adapter is promoted to verified and the live recommendation gate stays closed.

Added an offline forward-outcome audit using dated source snapshots and price prefixes only. It labels a caller-declared holdout and measures eligible future adjusted-price outcomes from the next session close, with explicit two-sided costs. Missing evidence or future prices produce no fabricated outcome. This is not a portfolio backtester, performance claim or proof of survivorship-free coverage. Synthetic regression cases cover leakage, costs, timing, missing data and invalid inputs. The uploaded filing still leaves provider total assets and EPS definitions unresolved; no guessed reconciliation or model eligibility is introduced. Verification passed: lint, TypeScript, 479 unit tests, 37 Python tests and production build. The local signed-in e2e attempt failed before app testing because the Supabase CLI telemetry path is read-only. No schema or hosted-record mutation is needed. Vercel deployment of 2efb5e0 succeeded. The recommendation release remains gated on independently verified financial definitions, price adjustments and real point-in-time evaluation data.

## Reviewed filing comparison, 18 Nov 2026

The real public source CI run 44230631531 passed: the HTML parser extracted 14 facts with no issues and passed the six initially audited sample assertions. The reviewed copy now supplies a small public reference catalog for the selected ISIN, with all 14 facts checked by CI before this stage is considered verified. This is limited explicit reference coverage, not automatic filing discovery for every stock.

A generic source-comparison helper matches exact ISIN, fiscal date and statement rows. The Company reports detail now has a folded Annual filing comparison. Agreements remain conditional on an explicitly assumed crore scale; total assets need review and unspecified EPS is never equated with diluted EPS. Missing/duplicate dates or rows, conflicting dimensions and inconsistent normalized amounts cannot produce a match. All provider/model verification flags remain unchanged. The comparison uses existing collected reports and needs no new refresh, SQL migration or hosted record change. Local verification passed: lint, TypeScript, 458 unit tests, 37 Python tests and the production build. Chromium fixtures passed 180 responsive cases, including 12 filing-comparison views. Full signed-in local e2e remains blocked by the Supabase CLI telemetry write to a read-only home. Deployed successfully on Vercel from 8f14907. Public-source CI run 44232751696 passed the expanded assertions against all 14 catalog facts. The stock recommendation release remains unfinished.

## Uploaded annual filing parser, 18 Nov 2026

The owner supplied an approved local PDF copy of the selected official annual filing. This unblocks direct document review without changing the workspace network policy. The new deterministic \_radarfiling.py parser extracted 14 facts from the real 23-page copy with no row issues. It verifies the selected ISIN, dates, currency/scale and reporting basis, chooses the audited full-year column by start/end dates, separates balance/cash-flow sections and normalizes monetary values with Decimal while leaving EPS unscaled. It does not use print/board dates as publication times, execute HTML, send data to AI, retain raw names or enable investment recommendations.

Revenue, net profit and operating cash flow agree with the saved provider rows if the provider's monetary scale is crore. That does not verify its whole dataset or all periods. Reported EPS definitions remain unresolved, and total assets do not reconcile under that same scale assumption. The parser retains issues and accounting warnings; source authenticity, publication, recurring-earnings, accounting-comparability and valuation-readiness flags remain false. The original uploaded PDF/text is not committed. A synthetic fixture covers its logical structure.

The same core has a bounded HTML reader. The public source CI workflow now runs it against the real source and checks selected facts against the reviewed PDF sample, retaining only parsed public evidence in its one-day artifact. Local verification: lint, TypeScript, 449 unit tests, 37 Python tests and production build passed. The real PDF produced 14 facts with no row issues; CI run 44230631531 also passed on the real HTML source, extracting 14 facts with no issues and passing the audited assertions. No new HTTP endpoint, source key or hosted-data mutation is introduced. See investment-radar/STOCK_SOURCE_AUDIT.md.

## Public filing sample verification, 17 Nov 2026

Added a bounded, credential-free public-source probe and a separate GitHub Actions workflow. It only reads an allowlisted NSE integrated-filing URL from a reviewed sample manifest, refuses redirects and unexpected document types, caps the response at 4 MB/15 seconds and checks for the expected public security identifier. The workflow has read-only repository permissions, does not persist checkout credentials and stores only its public sample/diagnostics for one day. It does not read environment variables, production keys, private portfolio records or Supabase data.

This is a source-format inspection tool, not a filing parser or a verification flag. Metadata retains a byte hash and explicitly leaves publication/parser verification false. The CI source read succeeded in run 44157374922 and created public-filing-source-sample artifact 14362820070. The artifact reference was returned, but its download and direct NSE retrieval are blocked by this workspace's enforced network policy (revision 5, package-manager preset only). A network-access request was interrupted; a subsequent status check confirms the source/artifact hosts remain excluded. Do not repeat the interrupted Vercel sandbox route or claim that the raw filing has been inspected locally. The next step requires source download access or an approved local copy of the public artifact. Local verification: lint, TypeScript, 449 unit tests, 18 Python tests and production build passed. Focused probe tests cover permitted source reads, rejected hosts/credentials/query strings, HTML challenges, document types, size limits and safe upstream errors. The previous local signed-in e2e failure remains a tooling blocker, not a reported pass. See investment-radar/STOCK_SOURCE_AUDIT.md.

## Annual filing definition review, 17 Nov 2026

Located the selected stock's official consolidated FY26 exchange filing in readable page form. The nearby standalone filing is explicitly different and cannot be merged into consolidated data. Annual diluted EPS in the filing and the provider's reported EPS differ; their definitions/adjustment bases are unresolved, so no EPS comparison or valuation is promoted to verified. The monetary reconciliation helper now compares declared decimal rounding intervals with exact integer arithmetic while still rejecting different metric definitions and values beyond that boundary. No source flag or live recommendation is enabled. See investment-radar/STOCK_SOURCE_AUDIT.md. Verification: lint, TypeScript, 441 unit tests, 18 Python tests and production build passed. The focused reconciliation tests cover decimal boundaries, large amounts, incompatible EPS definitions and genuine mismatches. The prior full signed-in e2e attempt remains blocked by local Supabase tooling. No live research release is claimed.

## Live stock reports and comparability checks, 17 Nov 2026

The owner refreshed successfully: ETERNAL engine 0.9 collected nine annual, ten balance and seven cash-flow periods with an exact source-profile ISIN match and no errors. Latest annual/cash-flow dates are March 2026; the latest balance is September 2026. Seven year ends overlap. No source key was retrieved. This closes the first live collection blocker for this stock only.

Added generic structural coverage checks for shared annual periods and absent, incomplete or ambiguous financial rows. The UI explains those gaps inside Company reports. Cash balance, capital spending and explicitly defined EBITDA are absent from the current tables and are never inferred from other assets, investing cash flow, FCF or Operating Profit. Raw coverage never unlocks valuation.

Primary issuer and exchange reporting documents a move to inventory-led revenue recognition. The paper model now requires independent positive accounting-comparability and recurring-earnings review before scoring; reported revenue expansion alone cannot pass. A new reconciliation helper handles explicitly verified same-security/period/basis facts, INR/lakh/crore scaling, unscaled EPS/percentages and declared rounding. No primary-filing adapter or independent full audit is claimed. See investment-radar/STOCK_SOURCE_AUDIT.md. Verification: lint, TypeScript, 439 unit tests, 18 Python tests and production build passed. Chromium fixtures passed 168 responsive cases plus 12 report-coverage views. Full signed-in e2e remains blocked by the Supabase CLI telemetry write to a read-only home. Public filing downloads were limited by workspace access and a large-PDF tool cap; the Vercel Sandbox attempt was interrupted and returned no filing files. No full automated primary-filing audit is claimed.

## Source-profile ISIN and identity diagnostics, 17 Nov 2026

The owner's refreshed ETERNAL snapshot reached engine 0.8 but returned no usable tickerId, so reports were not requested. The adapter now accepts an optional valid profile ISIN only when it exactly matches the selected instrument's ISIN. Conflicting or malformed ISIN stops collection even if a ticker matches. Existing ticker and directory paths remain available without ISIN proof. Reused ISIN-matched evidence must retain the same expected ISIN. This establishes a cross-source match, not independent filing identity or verified financial metadata.

Failed identity checks retain only allowlisted field types, never field values, arbitrary field names, raw profiles or credentials. That shape is included in a future explicitly refreshed snapshot and its input hash. No existing hosted record is rewritten and no schema migration is needed. Source ISIN presence and report coverage remain unverified live until refresh. The paper model and production recommendation lock remain unchanged. Validation: lint, TypeScript, 412 unit tests, 18 Python tests and production build passed. Chromium component fixtures passed 168 responsive cases plus 12 cross-source ISIN collection views. Full signed-in local e2e remains blocked by the Supabase CLI telemetry write to a read-only home. No fixture is claimed as live provider coverage.

## First stock paper assessment, 17 Nov 2026

Implemented lib/radar/stock-model.ts for a limited profitable non-financial model. Its strict canonical input contract requires matching ISIN, verified eligibility/units/currency/basis, normalized recurring diluted adjusted EPS, actual report/valuation availability times, ordered annual periods, current comparable peers and dated historical P/E. Corporate-action verification, session/date freshness and financial calculations fail closed. Raw IndianAPI tables cannot satisfy this contract and are never silently promoted to canonical sources.

The paper screen implements the PRD 30/30/20/20 weights and transparent proposed risk gates for cash generation, leverage and relative valuation. All thresholds remain experimental. Financial/unsupported sectors and negative/nonpositive earnings need different models. The assessment is exposed only as missing-input/testing information in folded research details. A passing paper candidate cannot change the live Research not ready label or null score. Hold/exit assessment, validated source normalization, real historical evaluation including survivorship, and live monitoring remain unfinished.

Read-only hosted verification found ETERNAL still on the previous 0.6 snapshot with no reports. The 0.7 source fix has not yet been verified by an explicit owner refresh. No hosted user record was changed. Validation: lint, TypeScript, 403 unit tests, 18 Python tests and production build passed. Chromium component fixtures passed 168 responsive theme/width/state cases plus 12 expanded stock-model views. The signed-in local e2e remains blocked by Supabase CLI telemetry writes to a read-only home. All source/model fixtures are synthetic, not live coverage or performance evidence. See investment-radar/STOCK_MODEL.md.

## Stock source identity correction, 17 Nov 2026

The adapter now sends the documented symbol query rather than a fuzzy name search. Direct exact ticker IDs still pass; internal S-prefixed numeric IDs require a documented industry_search directory response with one exact exchangeCodeNsi mapping back to the same ID. Names, stale symbols, missing or conflicting mappings never authorize report reads. Industry shape changes are separated from identity checks. Evidence records the identity method and internal ID, not raw company profiles. New collections use at most five reads. Reports, source errors and unfinished valuation/model work are distinguished in the automatic research card. No schema migration, background collection or hosted record mutation is added.

This corrects a source-contract assumption, not a claim that ETERNAL has now passed a live check. The production key stays in Vercel; the next explicit owner refresh must verify the source path. Financial metadata, stock and index models, Gold benchmark inputs, historical validation and live paper monitoring still block Buy/Hold/Sell. See investment-radar/FINANCIAL_SOURCE.md.

Verification: lint, TypeScript, 381 unit tests, 18 Python tests and production build passed. Chromium component fixtures passed 168 responsive theme/width/state cases, plus the internal-ID directory-match collection view. Full signed-in local e2e remains blocked by the Supabase CLI telemetry write to a read-only home. These tests use synthetic source responses, not a live financial-source success.

## Bottom navigation isolation, 17 Nov 2026

The owner reported bottom controls covering expanded Radar company reports on an iPhone. AppTabs now portals its navigation and floating action to document.body after hydration, avoiding page-container fixed-position containing blocks. Its background is opaque and no longer uses a backdrop-filter layer. Existing safe-area spacing and content bottom padding are preserved. Failed company-report requests now distinguish a configured key from verified coverage rather than suggesting an immediate repeat refresh. No identity guard is relaxed.

The exact iPhone failure has not been reproduced. WebKit installation failed in this environment. Chromium passed 108 dock geometry checks across transformed ancestors, expanded reports, scrolling and viewport resizing. Lint, TypeScript, 371 unit tests, 18 Python tests and production build passed. Full signed-in e2e remains blocked by the Supabase CLI telemetry write to a read-only home. The live screenshot shows ETERNAL failing the financial-source identity contract; that source integration remains unresolved, and no Buy/Hold/Sell capability is claimed.

## Optional stock financial-report source, 17 Nov 2026

Prepared an IndianAPI starter-tier adapter for exact NSE ticker identity, annual results, balance sheets and cash flow. BSE instruments need one same-ISIN NSE counterpart. An explicit verified-stock refresh collects reports only when the separate INDIANAPI_KEY is configured server-side. It makes at most four source reads, retains partial report successes and reuses successful/partial collections under 24 hours with the original retrieval timestamp. Financial-source errors preserve the current market evidence. Raw profiles, peer/officer details, analyst recommendations and news are discarded. No paid plan is purchased, no secret is retrieved and no background collection or schema migration is added.

The folded Company reports UI shows table/period coverage, not unverified-unit financial figures. Source configuration alone does not establish access or coverage. Stock publication times, units/currency, consolidation basis, independent ISIN checks, peer valuations and sector models remain incomplete; reports never unlock valuation scoring or Buy/Hold/Sell. ETF benchmarks, price adjustments and book timestamp coverage remain separate blockers. The owner has configured the key and redeployed. The first live stock check failed identity validation; report coverage remains unverified. See investment-radar/FINANCIAL_SOURCE.md and docs/SETUP.md.

Verification: lint, TypeScript, 371 unit tests, 18 Python tests and production build passed. Browser component fixtures passed 168 responsive theme/width/state cases including collected, partial, rejected-key and unconfigured company reports. The full signed-in local e2e still fails on the Supabase CLI read-only telemetry path. No real IndianAPI response or paid-provider coverage is claimed from fixtures.

## Multi-asset source diagnostics, 17 Nov 2026

The live Gold snapshot was checked read-only: 374 price records and 373 NAV observations contain 371 matching dates, three price-only and two NAV-only dates. One NAV-only date precedes the price window. The expanded NAV history now exposes exact date reconciliation without changing existing records, filling gaps or pairing by row number. The screenshot plus hosted snapshot confirms this NAV-history data path, not every asset or source.

Shared dedicated depth reads now apply to stocks and ETFs. New snapshots distinguish no active two-sided book, invalid/crossed data, access denial, request limits and source failure. Old generic failures remain unknown. REST market timestamps are still unverified. Stocks collect depth without requesting NAV. Other ETFs retain available ETF data and a model-unavailable label, use other_etf analysis inputs, and cannot fall into stock/Gold models or bypass optional entry checks using a legacy stock tag. No schema migration or background mutation of existing hosted user records is needed.

The selected Gold ETF's published valuation policy identifies MCX polled spot prices as its designated source, rather than an automatically interchangeable NSE series. Matching archive payload/session metadata and historical methodology remain unverified. Stock fundamentals/sector models, index valuation/history, other ETF models, adjusted history, dated book coverage and validated Buy/Hold/Sell decisions remain unfinished. See investment-radar/ASSET_COVERAGE.md, DATA_REQUIREMENTS.md and the unsent provider question draft PROVIDER_QUESTIONS.md.

Validation: lint, TypeScript, 347 unit tests, 18 Python tests and production build passed. Browser fixtures passed 120 responsive theme/width/state cases, including stocks, index/Gold/unsupported ETFs, unmatched dates, empty books and denied access. The full signed-in local e2e remains blocked by the Supabase CLI telemetry write to a read-only home. No synthetic source test is represented as live coverage or investment-performance evidence.

## Historical NAV data path, 17 Nov 2026

Refresh research now attempts a free secondary NAV-history read from MFapi after obtaining official same-session AMFI NAV. Exact scheme code and ISIN must match; the latest historical point is reconciled with the official value. The optional Published NAV history chart labels provenance, coverage and unverified publication/adjustment status. A failed history request preserves the independent current-price, official-NAV and depth results. No extra key, schema change or background write to an existing user record is required.

This is an integrated source path, not proof of live retrieval or completed investment research. Direct source requests from this workspace returned proxy HTTP 403, so authenticated production/source coverage remains unverified. The secondary history has no publication times or adjustment assurance and never populates GoldSources. An official NSE spot-history page and the April 2026 valuation-method change were identified; the matching benchmark payload adapter, adjusted history and dated depth are still blocked. Buy/Hold/Sell and real-data model validation remain unfinished. See investment-radar/DATA_REQUIREMENTS.md.

Validation: lint, TypeScript, 319 unit tests, 18 Python tests and the production build passed. Browser component fixtures passed 72 responsive cases including historical-NAV expansion. The full signed-in local e2e remains blocked by Supabase CLI telemetry writes on a read-only home. No fixture or build is reported as proof of live market-data coverage.

## Gold paper work, 17 Nov 2026

Implemented a first deterministic Gold assessment model, source-contract validation and a point-in-time replay harness comparing model, monthly, immediate and simple-dip policies with equal cash availability and explicit costs. These are paper/testing tools, not production Buy/Hold/Sell recommendations. Real historical inputs, source adapters, out-of-sample evaluation and live paper monitoring remain incomplete. Hold and exit logic remain unfinished.

The readiness UI now separates missing source connections from model development and testing. Research not ready describes those blockers; missing latest-session prices remain Insufficient data. Refresh cannot finish model work. See [the exact data requirements](investment-radar/DATA_REQUIREMENTS.md) for source findings, proposed model parameters and remaining release checks. No new paid provider, schema migration or hosted user-record changes are included.

Checks: 298 unit tests, 18 Python tests, lint, TypeScript and production build passed. Browser component fixtures passed 60 responsive theme/width/state cases. Full local signed-in e2e remains blocked by the Supabase CLI telemetry write to a read-only home. Synthetic tests do not demonstrate investment performance or live API coverage.

## Radar update, 17 Nov 2026

Automatic research is now the primary detail and watchlist assessment. It runs without manual price rules. Optional manual alerts are folded separately and use entry/exit alert wording. Existing ETF classifications are corrected at read time from instrument metadata or exact AMFI ISIN evidence, without rewriting saved watchlist records. NSE and BSE completed-session checks cover the verified remainder of 2026.

This is an evidence readiness and risk review, not a finished recommendation model. Verified NAV premium or spread risks can produce Wait. Missing adjusted history, benchmark context, valuation and validated models continue to produce Insufficient data. Buy/Hold/Review selling are not yet generated by a validated production model. Undocumented broker quote timestamps never establish freshness. No schema migration is needed.

Verification: 711 unit tests and 40 Python tests pass. Named-holding edit, save, reload and setup-instruction component flows pass at 320, 375 and 768px without overflow or runtime errors. Lint, TypeScript and production build checked. Signed-in hosted data was not mutated for testing.

Validation: 275 unit tests, 18 Python tests and production build passed; 60 responsive fixture browser cases passed across three themes and four widths. Local signed-in end-to-end testing is blocked by the Supabase CLI attempting to write telemetry on a read-only filesystem. Live broker credentials were not used in fixture verification.

## Live (deployed from `claude/cool-davinci-9zjka6` to Vercel, region bom1)

- **Goals** (start page): summary card, one Next step card when there's something to do,
  goals grouped by when they're due with Must have / Nice to have, the goal calculator ("Not
  sure? Work it out", AI cost estimates), budget (plan only), and the money plan on its own page
  (`/goals/plan`) with where it goes and why, plus the This month SIP checklist. "I have extra
  money" from +.
- **Between jobs**: salary dates turn on "On hold till salary" for savings goals and the
  "Covered till salary" page (`/goals/salary`: money you can reach vs EMIs, living costs and
  bills till each salary date, weekly amount). Your plan (`/goals/plan`) shows the split, with
  Edit order (`/goals/order`). Budget is its own tab (`/goals/budget`), with Covered till salary at the top while between
  jobs and a calm note instead of a deficit while there's no income.
  Goals is just the goals. Every goal shows in one list in plan order (`lib/goal-order.ts`):
  "Focus on these first" (top three), then "Everything else". Nothing is folded. Loans are goals:
  monthly lender balance confirmations; confirmed balances stay until the next update. Older unconfirmed balances remain schedule estimates. Loan cards show repaid of
  withdrawn (or what's left) and the end date, plus a second bar when saving to close early.
- **Net worth** tab (`/assets`, was Assets and Portfolio): net worth today (holdings minus loans),
  What you owe (each loan with balance and repaid, linking to its goal, `components/owe-list.tsx`), linking to `/assets/net-worth` (three
  charts, own by asset type, owe by loan), allocation by asset type or instrument, holdings with
  search and sort, portfolio review (hidden for now, commented out in `app/(app)/assets/page.tsx`), CAS import with review, withdrawal check and insights.
- **Cards** (`/cards`): statements logged for milestones only, never as money owed, milestones,
  which card to use. Milestone targets, amounts left and deadlines are visible without expanding; cards with every milestone reached sort below the rest and return when their period resets. Liabilities was removed on 17 Nov 2026; old URLs redirect (`next.config.ts`).
- **Ask**: private Q&A (codes only to AI), amount questions split by the app's own planner.
- **Settings**: look, invites (admin), Ask on/off, Help and guides (Help page, What's new archive,
  Take the tour, show guides again), account and delete.
- **App shell**: bottom bar (Goals, Net worth, +, Budget, Cards), Ask and Settings in the header, Back to the exact previous screen,
  error screens with Try again, offline page via a service worker, toasts with Undo, drafts for
  new goals and loans, first-visit guides, What's new with "Show me around".
- **Checks**: GitHub Action runs lint, typecheck, unit and Python tests on every push.

## Open

- Card statement analysis (owner's idea, see DECISIONS "Later").
- "Request my CAS" via CAS Parser's CAS Generator: needs the owner's yes and an API key in Vercel
  (`CAS_PARSER_API_KEY`). It would send the registered email to a third party.
- Ideas offered, not built: export all data (CSV/JSON), soft delete with undo for deletes and
  imports, goal and loan progress charts, a feedback form, a /demo route, analytics.

## Known gaps

- The security (RLS) and end-to-end tests need a local Supabase stack, so CI doesn't run them;
  run them locally before pushing (AGENTS.md).
- Hosted migrations sometimes time out waiting for approval through the Supabase MCP; the owner
  then runs the SQL in the dashboard. The hosted migration history may lack those entries.
- Card bills still have `due_date` and `paid` columns; nothing reads them now.
- Deletes are permanent (no soft delete), and imports can't be undone as one unit.
- Net worth history starts on 6 Nov 2026 and only records days when something changed.

## Latest changes: monthly updates

- Goals shows one Updates due item at a time. Card statement dates are configurable in Edit card; reminders open the right card and month. Loans ask for monthly confirmation from the 2nd; mutual fund holders get a CAS reminder from the 5th. Legacy card payment flags and removed one-off payment records are ignored. Remind me tomorrow is stored per item across devices.
- Confirmed loan balances do not amortise automatically. Loan details show the confirmation date, optional borrowed amount and principal repaid. Schedule-based balances and future payoff figures are labelled estimates. A zero balance closes the monthly reminder.
- CAS confirmation includes invested-only changes and withdrawal adjustments. An unchanged import can still be confirmed to record a monthly refresh. Missing CAS cost preserves the existing cost.

- Verification: lint, TypeScript, unit and Python checks, production build and 36 component browser checks across 320/375/768/1024px and three themes. Hosted migration applied; new RPC and snapshot use invoker security, with an isolated foreign-subject query confirming no access to settings or loans. Full signed-in e2e and local type generation remain blocked by the Supabase CLI writing telemetry to a read-only home directory. Added two-user snooze isolation coverage for the next local RLS run.

## Investment Radar foundation (17 Nov 2026)

- Personal-only Radar tab with INDmoney instrument lookup, confirmed watchlist additions, daily price-history refresh, closing-price charts, provisional technical indicators and saved thresholds. Owner gets five tabs with a floating plus; other users keep their current navigation.
- Dedicated entitlement, watchlist and immutable snapshot tables have RLS and composite ownership checks. Hosted migration applied; rollback-only two-user SQL checks passed without persisted test records.
- Signals remain Insufficient Data, with no score. Exchange-calendar freshness, corporate-action adjustments, fundamentals, sector models, ETF NAV/tracking and index inputs need verification before balanced scoring. Scheduled monitoring, Telegram and backtesting are not enabled. This is the first foundation, not the full PRD.
- INDSTOCKS_ACCESS_TOKEN is server-only in Vercel. The owner configured it directly; development did not retrieve it. Live account/provider coverage has not yet been exercised. See docs/investment-radar/INTEGRATION.md and the supplied PRD for scope and remaining work.
- Verification: lint, TypeScript, 245 unit tests, 18 Python tests, production build and 48 responsive component-fixture cases passed. Full signed-in local e2e remains blocked by Supabase CLI telemetry writing to a read-only home directory. CLI type generation was also blocked; migration types were reconciled manually and typechecked.

## Radar price-rule signals and ETF evidence (17 Nov 2026)

- Explicitly enabled price rules show dated Buy/Hold/Sell/Wait/No signal cards on details and watchlist. Sell requires confirmed ownership plus a saved upper/lower exit. Exits take priority. Hold only means configured exit levels did not trigger. These are user rules, not full research recommendations. Existing records stay opted out.
- ETF refresh matches official AMFI NAV by exact ISIN and reads INDmoney full-quote depth. Same-session NAV premium and fetched spread are displayed. Quote fetch time is never treated as market time. ETF entries fail closed on missing/stale/mismatched NAV, unverified spread timestamps, spreads above 0.5%, premiums above 1% or discounts beyond 5%. The documented INDmoney payload lacks a quote timestamp, so a displayed spread can remain unverified and block ETF entry signals.
- NSE prior-completed-session calendar is verified only from 9 Nov through 31 Dec 2026 using NSE/CMTR/71775, including Muhurat on 8 Nov. Other exchanges/years pause signals. Raw drawdown triggers remain paused pending corporate-action adjustment verification. Asset type can be corrected in the saved rule form, followed by refresh.
- Full research scores, fundamentals/sector models, automated Gold valuation recommendations, scheduled checks, Telegram and backtesting are still incomplete. No missing data is replaced with a forced Buy/Sell label.

- Verification for this update: lint, typecheck, 262 unit tests, 18 Python tests, production build and 60 responsive signal-card fixtures passed. Hosted migration applied and constraint definitions verified. New local integration cases cover default opt-out and invalid exit rules, but local signed-in e2e/RLS remain blocked by the Supabase CLI read-only telemetry path. A repeat hosted rollback-only test required confirmation that expired, so it is not claimed as rerun. No new signal setting or ownership was enabled on the owner's records.
