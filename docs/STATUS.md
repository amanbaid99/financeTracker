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

## The Splitter, 1 Jan 2027

A shared ledger per person, like a split app (DECISIONS, 1 Jan 2027).

- `/split` (Status: Splitter beside Credit, and in the laptop sidebar): people as tabs, the
  balance, Add expense and Settle up, Type it, and History. Tap an entry to change or remove it.
- Give a person a login email and they get `/shared`: only that ledger, no tabs, Sign out.
- Tables `split_people` and `split_entries` with RLS; members come from the token's email.
  Migration `20270101100000_splitter.sql`, applied to hosted.
- Balances show on Status as Credit or Debit and count in Overall. Tagged spends count only your
  share on Spending. Backup includes both tables.
- Tests: `tests/unit/splitter.test.ts`, a Splitter case in the RLS tests, and
  `tests/e2e/splitter.spec.ts` (owner and member in two browsers, the fake AI reading text).

## Splitter: Add from your spends, 2 Jan 2027

Owner: a button on each ledger ("Add from your spends") opens `/split/spends`: your latest 50
card and UPI spends, newest first, 10 a page (Newer / Older). Tap to tick one or many (ticks
stay across pages), choose Half each or All theirs, then "Add N to Riya". Each becomes an
expense you paid, tagged to its spend (`addSpendsToSplitter`, `loadSpendPicker`,
`components/spend-picker.tsx`). Spends already in a ledger show "Added to …" and can't be
ticked. With more than one ledger, pick which at the top.

## Budget due days, undated goals on Budget, Splitter form fixes, 2 Jan 2027

- Budget lines can have a due day ("Due on day", 1 to 31), shown as "Due on the 5th". Something
  to pay on Status lists budget lines not in Debit yet ("From your budget"); a tap fills name,
  amount and the next due date (`nextDueDate`), so Debit sorts it. Loan EMI lines and Save or
  Personal lines aren't offered.
- A goal with no date is always on Budget's Save and invest (owner's Backup goal), at ₹0
  unless you type an amount, and never given what's left over (`fixed`).
- Splitter form: Equally and Unequally are a two-choice switch, and the Your share box is
  right-aligned with the other person's amount.
- The Splitter link beside Credit on Status is gone (the Splitter has its own tab).

## Status quick buttons removed, Every day at the bottom of Budget, 2 Jan 2027

Owner: removed Add bill, Bank and Extra money under the Status card (and `quick-button.tsx`).
Bills are still added from each card's page, the bank balance from "In your bank", and
`/cards?do=bill|bank|extra` still open their sheets. Budget's Every day (Least you need a day)
moved below Save and invest.

## Budget's Each month sorts itself, 2 Jan 2027

Owner: group and sort the list. After Salary: EMIs largest first, then expenses largest first,
then Family (new line type for money sent home, counted with Expenses in the bar), then Save and
invest and Personal (`sortLines` in `lib/simple-budget.ts`). Hosted budget: "ICICI EMI"
(₹34,000) changed from Expense to EMI, and "Mom" (₹10,000) from Expense to Family.

## Spending and the cashback strip removed, 2 Jan 2027

Owner: simplify. Removed the Spending page and all its code (`spending-view.tsx`,
`lib/spending*.ts`, `lib/paybacks.ts`, their tests), the Spending quick button on Status, "See
where it went" on Budget, the sidebar link and spend tagging in the Splitter. `/cards/spends`
redirects to `/cards`. Also removed the "5% cashback this month" strip on Status
(`cashback-caps.tsx`, `loadCashbackCaps`). Each card's Cashback page stays. Alert push
notifications open Status. Database tables and rows are untouched.

## Billed includes EMIs billed on a card statement, 1 Jan 2027

Owner: the HDFC jumbo loans (HDFC 1 ₹5,102 and HDFC 2 ₹9,913) are on the HDFC statement, so
Billed adds a loan's next EMI when the loan has a bill day and that statement is out
(`statementBefore` in `lib/money-status.ts`). They stay their own rows in Debit, so nothing is
counted twice. Billed now: ₹2,48,718 of card bills plus ₹15,015 = ₹2,63,733.

## Goal amount sheet says why recommended is under what it needs, 1 Jan 2027

Owner asked why "needs ₹11,000" and "Use recommended: ₹10,985" both show. Goals are filled in
Goals order; a later goal gets what's left. When recommended is less, a line under the button
now says so: "₹15 less than it needs: that's all Save and invest has left after the goals above
it."

## Status card: Billed in place of Overall, 1 Jan 2027

Owner: the bottom row shows Billed (card bills generated and not paid yet, `bills.total`) where
Overall was: In your bank, Cashflow, Billed, Outstanding. Overall still works out guilt-free.

## Splitter tab, split-app form, share link row, 1 Jan 2027

Owner: Splitter is a fifth tab in the bottom bar and sidebar (no longer under Status). The
expense form follows the owner's split-app reference: Title, Amount, Paid by and When side by
side, then Split with each person ticked and their amount (untick one and the other pays it
all; tap Equally to switch to Unequally and type your share), and one Add button. The share
link is a single small row under History.

## Splitter share links, no login, 1 Jan 2027

Owner: a link Riya can open and add to her home screen without logging in. On `/split`, each
person has a Share link card: Make a link, Share link (phone share sheet, or copy), Turn off.
`/s/<token>` is public in the proxy and shows the ledger from her side, with Add expense,
Settle up, Type it and History. Migration `20270101110000_splitter_links.sql` (applied to
hosted): `split_people.share_token` and `split_link_read`, `split_link_save`,
`split_link_delete` (security definer, token-checked, one ledger only). Tests: an RLS case and
the link steps in `tests/e2e/splitter.spec.ts`.

## Mom moves into the Splitter; loans from a person removed, 1 Jan 2027

Owner: keep money with people in one place. Hosted data: Splitter person Mom with "Loan from
Mom" ₹67,000 and the 16 things logged on her loan (₹14,674), balance −₹52,326 as before; the
Electrician entry is tagged to the ₹1,000 UPI spend (your share ₹500). The Mom loan, its 16
payments and the one "toward Mom" split were deleted (rows saved in the session's scratch
file). Code removed: the no-EMI payment log (`components/loan-repayments.tsx`, edit and remove
repayment, `loadRepayments`), "A person" in Add a loan, "Paid toward a loan?" and "Toward X" on
Spending (`loanMatches`, `setSpendsCategory`). EMI loans keep Log prepayment
(`components/log-prepayment.tsx`).

## Splitter form, simpler, 1 Jan 2027

Owner: "too complicated". Add expense is now Amount, What was it, then one list: You paid,
split equally / You paid, they owe it all / They paid, split equally / They paid, you owe it
all / Something else (who paid and your share). The date shows as Today with Change date.
A matching spend is one tick line.

## Status card: guilt-free a day and Cashflow, 1 Jan 2027

Owner: keep guilt-free, add it per day, and show Cashflow (bank less bills due) to know when to
move money in from a liquid fund. Under guilt-free: what's saved for food and travel (the per-day
line was tried and removed the same day, owner). The row below is a 2 by 2 grid on a phone: In your bank,
Cashflow (red when below zero), Overall, Outstanding.

## Paid back? stops asking about rupees left over, 1 Jan 2027

A yes records the spend's amount, which can be ₹1 less than the payment (₹22,959 of ₹22,960).
The ₹1 left stayed open and matched ₹3 and ₹1 spends, so the owner was asked again.
`openCredits` now closes an answered payment when what's left is within ₹10 or 1%.

## Guilt-free comes from Overall and stops at ₹0, 1 Jan 2027

Owner: Status should count Credit (the self loan and money owed to you), like Overall. Guilt-free
is now Overall (the bank plus Credit, less everything owed, card outstanding included) less the
least you need a day times the days to salary. With the owner's numbers: ₹30,361 − ₹22,400 =
₹7,961. Card spends since salary and the salary-day guess are gone (Overall already counts every
card's outstanding), and so are `lastSalaryDay` and `lastStatementDay`.

- Never below ₹0: it shows ₹0 in red, and the line under it says "−₹X short for food and travel".
  Otherwise "₹22,400 saved for food and travel" (owner, 1 Jan 2027: no "₹800 × 28 days").
- e2e reads the shortfall from that line.

## Status leads with guilt-free money until salary, 31 Dec 2026

Owner's idea, to make Status one calm number. The big number is now **Guilt-free until 29 Jan**
(`lib/guilt-free.ts`): Cashflow (the bank less bills, EMIs and other things due now), less card
spends since the last salary that aren't on a saved bill yet, less the least you need a day
(Budget, Every day) times the days to salary. Spending only the daily amount leaves it where it
is; extras bring it down.

- Under it: what's saved for food and travel, the least you need a day times the days to
  salary ("₹23,200 saved for food and travel (₹800 × 29 days)"). With guilt-free it makes up
  everything left until salary (owner, 1 Jan 2027). Short: "₹X short before
  salary". The big number goes red with a minus when guilt-free money runs out.
- The bottom row is In your bank, Overall and Outstanding. Without a bank balance the card shows
  Overall or Cashflow as before.
- Salary day: the newest money in of half the salary or more in the last 45 days
  (`lastSalaryDay`), else the last working day. A card whose latest statement has no saved bill
  counts all its spends since salary.
- `dailyRoom` (money a day) was removed. e2e updated for the new big number.

## Least you need a day has its own section, 31 Dec 2026

Owner: not part of the budget. It moved out of Each month into an "Every day" section between
Each month and Save and invest. Same sheet, same value (`dailyFloor`).

## Budget counts every SIP payment before a goal's date, 31 Dec 2026

The owner saw Travel (₹30,000 by 30 Mar) asking about ₹18,000 a month. With SIPs starting 2 Feb,
Budget waited a month and then counted the months to the goal's date by calendar day: from 31 Dec
the 30 Mar date counts as 2 months, less 1 of waiting, so one payment had to cover the whole gap.
`goalWait` (`lib/locked-sip.ts`) now counts the payments from the SIP start day to the goal's date
(2 Feb and 2 Mar: two), so Travel needs half as much. Test in `tests/unit/locked-sip.test.ts`.

## Money a day comes from Cashflow, 31 Dec 2026

The owner saw "−₹2,650 a day until 29 Jan · Short before salary" under a green Overall. The day
amount was Overall divided by the days left, and Overall takes off every card's full outstanding
(spends the January salary pays, due in February) and counts money owed to you that won't land
before salary.

- `room` on Status now divides Cashflow (`status.status`: the bank less unpaid card bills, EMIs due
  this month and other things to pay). With the owner's numbers: ₹43,819 over 29 days, about
  ₹1,511 a day, Good to go.
- When Cashflow is short, it says "₹X short before salary on 29 Jan" instead of a minus a day
  (`DailyRoom.free`).

## Self loan, 31 Dec 2026

Big payments the bank could cover but the Budget hadn't planned (₹67,000 for Mom, ₹34,000 ICICI
EMI, ₹5,000 card fees). The owner lends the Budget the money so Overall isn't knocked down, then
pays it back over a few months.

- `self_loan_entries` (migration `self_loan`, applied to hosted): a log of Took out (adds) and
  Paid back (takes off). `goals.self_loan` marks the one goal that plans the payback; a trigger
  sets its target to what's left, so Credit, the goal and Budget all move with one entry.
- Status: the Self loan is a Credit row (counted in Overall) that opens its sheet: what's left,
  the month's payback to clear it by the goal's date (`selfLoanPerMonth`), Took out, Paid back and
  the log with Remove. It's left out of "₹ a day until salary": it isn't money coming back.
- Mom is only a loan again (owner): a Debit in Overall with its progress on Status, and a payment
  only lowers what's left. Its goal "Pay back Mom" and the ₹1,06,000 Credit item were retired.
- In the backup; RLS case added.

## HSBC and HDFC statements from their locked PDF, 31 Dec 2026

HSBC's statement email has no amounts: the bill is only in a PDF locked with your date of birth
(DDMMYY) and the card number's last 6 digits. The December bill (₹1,32,036, minimum ₹7,160, due
14 Jan) was saved by hand from the PDF the same day, and the card's outstanding set to it.

- The Gmail script sends a PDF from a locked-statement sender (`PDF_STATEMENT_SENDERS`, asked of
  Tracker on each run as `pdfSenders`) to `/api/card_pdf` (`api/_cardpdf.py`). It checks the
  email key, gets the passwords from `card_statement_passwords` (migration
  `card_statement_passwords`, applied to hosted), opens the PDF with `_pdftext.pdf_text` (masked)
  and returns the text. The script sends that text as the email body, and the HSBC pattern in
  `lib/card-statements.ts` saves the bill like any statement. A PDF that can't be opened yet is
  tried again next run.
- Owner's choice: the date of birth (`profiles.dob`) and the card's last 6 digits
  (`credit_cards.last6`, new) are kept in the database. Both are saved for the owner.
- HDFC card statements read the same way (owner, 31 Dec 2026). Their password is the first 4
  letters of the name and the birth day and month (DDMM), built from the profile, so nothing new
  is stored (migration `hdfc_statement_password`, applied to hosted). Loan statements from the
  same address are skipped. The December Millennia bill (₹7,032, minimum ₹360, due 19 Jan) was
  saved by hand the same day, and tested end to end on the real PDF.
- **The owner has to paste the new Gmail script once** (Settings, copy the script, replace it in
  script.google.com, save). Until then HSBC bills still need saving by hand.
- Tested: Python tests for the key and password handling, unit tests for the pattern, and the real
  December statement read end to end locally (then deleted).

## Status shows money a day until salary, 30 Dec 2026

Owner: the Overall number gave a false good or false bad feeling, because it doesn't know how
many days it has to last. Overall stays the big number (5px smaller, owner's change the same
day) and under it one line: "₹1,200 a day until 29 Jan · Good to go", Overall (or Cashflow)
divided by the days left to salary. The line turns red when it drops below the least you need a
day, or when you're short.

- Salary is the last working day of the month, Monday to Friday (`lib/payday.ts`,
  `lastWorkingDay`, `nextPayday`). A salary that lands early (money in of at least half the
  Budget salary in the 10 days before, not from a fund, a card or you) starts the count on next
  month's salary day (`salaryCameEarly`). December's came on 24 Dec.
- The floor is a Budget setting, "Least you need a day" (`dailyFloor` in the saved plan, no
  migration). Set to ₹800 for the owner (meals ₹300 twice, breakfast ₹100, travel), saved to
  hosted on the owner's say-so.
- The bottom row (In your bank, Cashflow, Outstanding) is as before. Without a bank balance
  there's no day line.
- Unit tests in `tests/unit/payday.test.ts`; e2e checks the card shows the day amount.

Next (agreed, not built): the Splitter, so money your girlfriend owes counts without a second
app, and Mom becomes a ledger.

## Spending is a spend analyser now; Split a spend, 31 Dec 2026

Owner: "I don't want overspent or underspent, just where my money is actually flowing", with
reference designs (hero number, spending trend, category list, transactions with icons).

- Removed: the Personal card (left or over, advice, wants and needs, forecast), Can cut and Need
  labels, Big one-offs. `personalCheck`, `personalFor`, `bigLimit`, `oneOffs` and `loadPersonal`
  are gone with their tests.
- Now: a hero card (spent, against last month by this date, cards and UPI), a six-month spending
  trend (tap a month to open it), categories with one bar, each category opening to its places
  and each place to its spends, a Money out card (your spending, others' share, investments,
  your own accounts, other money out; `moneyFlow`), Biggest spends, and a category icon on every
  spend. On a phone, categories come right after the trend.
- Chart colours are the dataviz skill's validated set (light and dark, checked on the app's three
  surfaces).
- Split a spend (`spend_splits`, migration applied to hosted): your share only counts; the rest
  is owed by someone (Still owed to you, matched when their money comes) or went toward a person
  loan. One friend's payment can now pay back several spends (`spend_paybacks` keeps one row per
  credit and spend). Saved for the owner: CAS Thumpn ₹13,675 (your share ₹6,838, the rest owed by
  their girlfriend) and the ₹1,000 electrician (₹500 yours, ₹500 toward Mom's loan).
- The 14 unsorted December payments were sorted with the owner (fuel, bars, autos, lunches,
  doctor).

## Spending: one-offs, loan spends, last month, To sort, places, forecast, 31 Dec 2026

Owner asked for all six, keeping the job (cut wants or raise Personal):

1. Big one-offs: single spends of a tenth of Personal or more (at least ₹2,000) are listed on
   their own and left out of the raise decision (`bigLimit`, `oneOffs`, `personalCheck`). The
   Personal card shows everyday against one-offs.
2. Paid toward a loan?: spends that match a payment logged on a loan from a person (same amount,
   within a day) are suggested; Yes puts them all in Not personal (`loanMatches`,
   `setSpendsCategory`). No keeps one where it is.
3. Each category says how it compares with last month (the same days while a month runs).
4. To sort: Paid to people, Others and guesses, biggest first, at the top.
5. By place: one row per place, however the alerts spell it (`placeName`, `topPlaces`).
6. While the month runs (from the 5th): "At this pace, about ₹X by the end of the month".

Mapping with the owner the same day: Allan's ₹6,700 (office party split) is Food and eating out;
12 small UPI payments of ₹27 to ₹100 confirmed as Daily travel; the auto guess now stops at ₹100
(`SMALL_UPI`), so ₹101 to ₹200 to people goes to To sort.

## Whole-app cleanup, 31 Dec 2026

Owner asked for a full cleanup (four groups). Done:

1. Dead code: unused server actions (old SIP plan, `saveLoan`, `saveCardStrategy`), about 60
   functions only their tests used, `lib/sip-vehicle-split.ts`, `lib/budget.ts`,
   `lib/planner-budget.ts` and `recharts`. About 3,600 lines in all.
2. Simpler: `loadBudget` returns only `recordIncome` and `loanEmis`; Budget, Goals, Spending and
   `saveGoalBudget` read the saved budget through `loadSimpleBudget`. One goal amounts sheet
   (`components/goal-amounts-sheet.tsx`) for Budget and Goals, so Goals has Use recommended too.
   The AI router keeps only the statement categories task.
3. Bugs: `paysACard` no longer treats a shop with "cards" in its name as a card bill. Spending
   reads 13 months, not two years. `app_snapshot` drops fields nothing read (migration
   `slim_snapshot`, applied to hosted).
4. Data and docs: old functions `confirm_hybrid_plan`, `reset_monthly_planning` and
   `snooze_update` dropped (`drop_old_functions`, applied). ARCHITECTURE lost its November
   planner notes and stale file names. Entries from 19 Dec and before moved to
   [STATUS-archive.md](STATUS-archive.md).

Not done, waiting on the owner: the old tables still hold rows (`insurance_policies` 4,
`liabilities` 3, `month_bills` 3, `planned_expenses` 3, `bill_status` 9; `income_entries` is
empty) and one settings row has old values in `household_card_id`, `household_card_since`,
`wishlist_pot_since`, `salary_from`, `salary_skip`, `plan_text`. Backups don't include them, so
dropping them loses that data.

## Mom loan, goal and money owed in step (temporary), 31 Dec 2026

Owner asked for a temporary three-way link. The Mom loan (₹52,326 left) has a goal "Pay back Mom"
(`goals.loan_id`, by 31 Mar 2027) and a Credit item "Mom loan and household" (₹67,000: borrowed
plus the ₹14,674 of household spends from before, `loans.receivable_extra`). Trigger
`loans_sync_links` (migration `loan_three_way`, applied to hosted): when what's left changes, the
goal's target becomes what's left, so Budget plans for it; when the amount borrowed changes, the
Credit item becomes borrowed plus the extra. Paying Mom doesn't change what's owed to you. The
loan's close-by date was cleared so Budget doesn't count it twice. To undo: delete the goal and
the Credit item, and drop the trigger and the two columns.

Later the same day (owner asked): the 16 household items from `household_entries` were logged
as repayments on the Mom loan (notes like "Starbazaar, House", each with the balance before it so
Undo works), the loan now reads ₹67,000 borrowed and ₹52,326 left, and `receivable_extra` went to
0, so the Credit item is still ₹67,000.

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

## Open

- Card statement analysis (owner's idea, see DECISIONS "Later").
- "Request my CAS" via CAS Parser's CAS Generator: needs the owner's yes and an API key in Vercel
  (`CAS_PARSER_API_KEY`). It would send the registered email to a third party.
- Ideas offered, not built: export all data (CSV/JSON), soft delete with undo for deletes and
  imports, goal and loan progress charts, a feedback form, a /demo route, analytics.

Older entries (19 Dec 2026 and before) are in [STATUS-archive.md](STATUS-archive.md).
