# Product decisions

## Spending and the Status cashback strip removed, 2 Jan 2027

The owner: "not required, let's simplify". Gone: the Spending page (`/cards/spends`, now a
redirect to Status), its quick button on Status, "See where it went" on Budget, the sidebar
link, paybacks from friends, tagging a spend into the Splitter, and the "5% cashback this
month" strip on Status. Card spends from alert emails still save and still show on each card's
page, and a card's own Cashback page stays. The tables (`spend_categories`, `spend_splits`,
`spend_paybacks`, payee rules) are kept with their rows, so nothing is lost; no code reads
them now. Older Spending notes below are history.

## The Splitter, 1 Jan 2027

The owner split costs with their girlfriend in another app, then copied the total here by hand.
The Splitter replaces that: one running balance per person, and a login for that person that
opens only the shared ledger.

- **Balances:** each entry is an expense (who paid, how it's split) or a settle-up. Stored from
  the owner's side (`paid_by` owner or member, `owner_share`); the member sees it flipped. Half
  of an odd amount gives the extra rupee to whoever is entering it.
- **Splitter-only login:** the owner (an admin) types the person's email; the email goes on the
  invite list. That login is sent to `/shared` from every page, sees no tab bar, and the
  database lets it read only that one ledger (`split_can`). Both sides can add, change and
  remove entries. Taking the email away closes the ledger and removes it from the invite list.
- **Type it:** "dinner 1800, I paid, half each" is read by AI into entries (new exception to
  rule 2, owner's choice). Only numbers in the typed text are accepted, and nothing saves until
  Save. The AI never works out amounts; the app does.
- **Status:** each balance is Credit (they owe you) or Debit (you owe them), so Overall counts
  money the girlfriend owes without copying totals. The rows open the Splitter; no ticking off.
- **Spending:** an owner's card or UPI spend can be tagged to an entry (suggested when the amount
  matches within 3 days), or put in the Splitter from a spend's Split. Then only the owner's
  share counts, and the rest isn't listed under Still owed to you (the balance covers it).
- **Share link, no login** (owner, 1 Jan 2027): Make a link on a person gives `/s/<token>`
  (a random 32-character token). It opens only that ledger, to read, add, change and remove
  (not entries tagged to the owner's spends), through `split_link_*` database functions that
  check the token; the tables stay shut to signed-out visitors. The page has its own home
  screen manifest so the icon opens the ledger. Turn off (or a new link) ends it at once.
- **Mom is a Splitter ledger** (owner, 1 Jan 2027, replacing "Mom stays a payable"): money
  from any person lives in the Splitter. Her loan moved over as "Loan from Mom" plus each thing
  bought for her (your share ₹0), so the balance is what's left. Loans are for banks and cards
  only: Add a loan has no "A person", and the no-EMI payment log, "Paid toward a loan?" on
  Spending and "Toward Mom" on a split are gone. Prepayments on EMI loans can still be logged.

## Money a day until salary, with one floor, 30 Dec 2026

The owner opened Status for comfort, and Overall swung between "I have plenty" and "it won't
last". A balance has no time in it, so under Overall the card shows what's free a day until
the last working day of the month, and one firm rule: below the least you need a day (₹800, meals and
travel), it warns; otherwise it says Good to go. No pots, alerts, streaks or tips: one number
that barely moves between looks, set once. The worry is only "until salary", so long-term
runway stays off this card.

## Spending is back, with categories on every spend, 30 Dec 2026

The owner asked for Spending back (removed 28 Dec) for one job: when Personal runs over, see
where it went before giving yourself more. Wants (food and eating out, shopping, trips, fun) can
be cut, so Personal can stay; needs (groceries, daily travel, bills, health) mostly can't, so the
page says to raise Personal, with a link that opens it on Budget. A fixed rule, no setting.

- Travel splits into Daily travel (cabs, metro, fuel, autos) and Travel and trips.
- UPI payments get categories too, not one "UPI" bucket.
- Not personal (to your own account, investments, rent) is left out of what you spent. UPI to
  the name on your profile is Not personal on its own.
- No AI: payee names can be people's names (rule 2). Instead, in order: your category for the
  spend, your category for the payee, fixed words, then a guess for UPI to a person (up to ₹200
  is Daily travel, since that's usually an auto; more is Paid to people). Guesses say so.
- Moving a spend: a business moves every spend from it by default, a person only that spend
  (the next payment to them may be for something else). Either can be switched.
- Weekly check-ins: This week and Last week, with Personal spread over those days.
- Money a friend pays back doesn't count as spent, but only after the owner says Yes to the
  suggestion (rule 3; the owner chose suggestions over automatic). Only credits from people are
  suggested, never from businesses or your own name.

## Save and invest automatic again, 29 Dec 2026

The owner tried locked SIPs for a day and chose the automatic split by urgency: "no brainer, no
thinking". Amounts can move a little month to month; that's accepted. Supersedes the locked
amounts and the yearly review in "Locked SIPs" below; the status words and the SIPs start date
stay.

## Locked SIPs, 29 Dec 2026

Budget is split by goal again (owner): goals are what the SIPs are for. But the SIP a goal needs,
worked out fresh every day, moved with markets, deposits and every statement import, so the
owner would have had to change SIPs all the time. So each goal's SIP is set once and locked. The
app only checks it: on track from 90% of the target, a little behind from 75%, and a suggestion
only below 75%, at 125% or more (way ahead), when no SIP is set, or in the yearly review month
(default April). Suggestions round up to ₹500; nothing changes until the owner presses Save. No
yearly step-up: the owner expects to earn more and change goals anyway. Supersedes "Budget on its
own" below (one day) and the Settings option to hide Goals and Net worth (removed: they always
show).

## Budget on its own, 28 Dec 2026

The owner wants a basic budget: salary, monthly costs, Personal, and what's left goes to Save and
invest, where they decide how much goes to each item themselves. Budget no longer splits Save and
invest by goal, and reads nothing from goals, investments or loans (no loan EMIs added, no
holdings picker, no goal maths). Items are typed names with an amount and a type (savings or
investment); add, edit and delete them on Budget. Budget is the second tab. An older budget keeps
today's numbers: its goal split becomes items with the same names, once. Supersedes the Budget
split by goal (14 and 26 Dec 2026) and setting a goal's amount from Goals (built and removed the
same day). Goals and Net worth stay as they are for now; Settings can hide their tabs.

Later the same day the owner asked to always see every holding on Budget, even one getting
nothing that month. So Save and invest lists every holding on Net worth (₹0 unless set), then
the owner's typed items. Holdings are read only for their names; there's still no goal maths.

## A simpler app, 28 Dec 2026

Later the same day the owner also removed Ask and the AI cost estimate, Salary month and Add to
Debit, and "Always keep this much", and asked for net worth to be its own tab again with goals on
their own. Typed text never goes to AI now.

The owner felt the app had grown too complicated and asked to remove: the Wishlist tab (and On
my mind), the Spending page (categories, date ranges, merchant tags), the daily pace on the
Status card (and payday working-day maths), the self loan tools (money coming back that follows
a loan, Pay it, Pay yourself back, My savings) and the graphs under net worth. Household had
already become the Mom loan. The app is now Status, Goals and Budget. Old links go to Status.
Their tables (`mind_items`, `merchant_categories`, `household_entries`) stay for old data and
backups; `loans.credit_item_id` and its trigger were dropped. Don't add these back without the
owner asking.

## Mom is a loan from a person, 28 Dec 2026

With loans made simple, the owner asked to drop the custom Household page and its Mom account.
Mom became an ordinary loan (A person, no EMI, counted in Overall, Show on Status on): ₹67,000
borrowed, the 16 household spends logged as payments with their notes and dates, ₹52,326 left.
Removed: the Household page and Status card, Quick add (so typed text no longer goes to AI
anywhere), Mom paid, Settle, the home card and Mom in Overall. The `household_entries` rows stay
in the database and in backups; nothing reads them. If Mom pays for something, change Left to
pay in Edit loan.

## Ascent look; wants grouped by type (owner, 25 Dec 2026)

The owner wants Tracker to share the style of their app Ascent: warm canvas, white cards, ink
buttons, pastel categories and one tangerine used sparingly. Ink is the default accent; other
accents stay in Settings. Goals stay one list. Wants are all simply wants to buy (no cooling off
split), grouped by their type, which the app guesses from the name. Hero money is green when
good and red with a minus sign when not.

## Status: Overall is back (owner, 21 Dec 2026)

The owner asked for the earlier card again: Overall as the big number (bank plus money coming
back to you, minus everything on your cards with card EMIs not billed yet left out, minus other
bills this month), "₹X left with future EMIs" under it, and one row: In your bank (underlined,
tap to update), This month (bank minus what's due now) and Outstanding. This month is the big
number until a card has an outstanding typed. The note below is kept for history.

## Status: could you clear every card today? (owner, 20 Dec 2026, replaced 21 Dec)

Overall (credit after everything) and a per-category Personal number were both dropped as the
headline. Spends are dynamic, and the owner often pays for others (family, partner) and gets
paid back, so any number that tries to know what a spend was for is wrong most of the time.
The rule is the one careful card users follow: never have more on your cards than in your bank,
and pay every bill in full. So the big number is the bank, minus everything on your cards
(card EMIs not billed yet left out, they're paid month by month), minus other bills still due
this month. It never asks what a spend was for. Money owed to you (Credit) is added to it
right away, as its own row in the big card (owner, 20 Dec 2026, changed the same day from "not
counted until it lands"). A loan with no EMI (money owed to family) isn't counted
either, since nothing is due: it gets a small row under the big card with its progress and a
Log button (a monthly plan for it was built and dropped the same day). "I have extra money"
fills this number's short first.

## One-time extra money covers what Status is short first, 14 Dec 2026

Card bills not paid in full cost far more in interest than goals earn, so a one-time amount
first fills what Status is short (now the clear-every-card number, see above) (not the "with future EMIs" figure: those EMIs aren't
due yet and salary covers them). Monthly extra money goes straight to goals as SIPs. Agreed with
the owner before building.

## Each page has its own buttons; no + menu, no withdrawal planner, 14 Dec 2026

The owner found the + menu repeated what the pages already offer, and didn't use Plan a
withdrawal. Both are removed. I have extra money sits on Status (the owner moved it from Budget the same day); Import got a button on Goals,
the only action that was only in the menu.

## Save and invest is split by goal, automatically, 14 Dec 2026

The owner wants Save and invest to show only their goals with the investments under each, filled
for them and adjustable by tap, instead of a button. Rule: Goals order, each goal up to its
Required a month, equal across its holdings, the rest to the last goal, rounded to ₹100 with the
last amount taking the remainder. Amounts the owner sets stay put. Supersedes Fill from goals and
the Mutual funds remainder.

## Personal is fixed; Save and invest is what's left, 14 Dec 2026

The owner set Personal to ₹20,000 and raised the salary; the extra went to Personal. They want
the opposite: Personal stays what they set and any extra goes to Save and invest. Setting Save and
invest directly still works and moves Personal to match. Supersedes the earlier rule where
Personal was what's left.

## Goals show when your SIPs reach them; holdings stay on one goal, 14 Dec 2026

The owner wants to pick only holdings that no goal has yet, so one holding never pays for two
goals by accident. Each saving goal now also says when its current SIPs reach it and whether
that's on time. This is the one bit of SIP maths on the goal row; it's a rough guide (a dated
goal aims for its target on that date).

## Net worth joins Goals, 14 Dec 2026

The owner asked whether both tabs were needed. After goal based Net worth (13 Dec) the two showed
the same thing twice, which is friction. One Goals tab now has the net worth total at the top and
what you own, owe and haven't linked below the goals. Three tabs: Status, Goals, Budget.
Supersedes "Net worth is goal based first" (13 Dec).

## Paying a card bill takes it off the outstanding, 14 Dec 2026

ICICI sends no payment email. Marking a bill paid is the owner's confirmation, so it also takes
the bill's amount off that card's outstanding (a "Bill paid" credit); Undo puts it back. This is
not a new save-on-its-own exception: it only happens on the owner's tap.

## Net worth is goal based first, 13 Dec 2026

The owner wants to see money by goal, not by instrument: each goal with the holdings under it,
editable on tap. Net worth's What you own opens on Goals; Asset stays as the second view and the
Instrument view is removed.

## Extra money: emergency fund, bills, then by date; the rest to the furthest goal, 13 Dec 2026

The owner wants extra money split by goal dates: the emergency fund and bills first, then each goal
by date, nearest first, each getting what it needs. Anything left goes to the goal with the
furthest date instead of staying unassigned. This order applies only to I have extra money (and
Ask's amount answers); the Goals page keeps its own order.

## Card EMIs: Overall leaves out what isn't billed yet, 6 Dec 2026

- The card app's outstanding includes all the EMI principal still to pay, and each bill moves one
  EMI into the billed amount. So an EMI added on a card's page takes its principal not billed yet
  off that card in Overall and in unbilled spend (milestones). Status shows the overall with
  those EMIs in small type. No "EMIs ahead" line under Total O/S (owner removed it, 6 Dec).
- A card EMI is a loan linked to the card (`type = 'card'`), starting one month before the first
  EMI at the full amount, so net worth counts the principal not billed yet as debt, and it closes
  on its own after the last EMI is billed. It also shows in the budget as an EMI, like any loan.
- The form asks only what the bank's EMI screen shows: amount, EMI, months and first EMI date.
  The rate is worked back from the EMI, because banks quote a rate (17%) but charge a short first
  month, so their EMI fits a lower one (about 15%). Using the quoted rate would never reach zero.
- Not added: an EMI on its last instalment. It's already in the bill.

## Cards sort themselves by use, 3 Dec 2026

The owner wanted the most used cards first. One automatic rule (recent bills plus newer email
spends) instead of a drag-to-order setting: it stays right without upkeep.

## Home card spends count with Mom by themselves, 25 Dec 2026

The owner keeps one card for home spends. Its spends (already saved by themselves from alert
emails) show on Household and count with Mom without a tap, because the card is only for that.
Nothing new is written until the owner gives one a type or removes it; untyped ones say
Unallocated in yellow so they're easy to spot.

## Salary month comes from the salary credit, 24 Dec 2026

The owner wants Budget's lines in Debit once the salary lands, to tick off as paid.
Salary is the credit from whoever pays it (`settings.salary_from`, saved the first time the owner
confirms), at any amount, because pay changes some months. Every Budget line goes in, EMIs and
Personal (as one bill) included (owner, 24 Dec 2026). The owner chose this knowing EMIs from
loans and card bills also show on Status, so they count twice. Nothing is added until the owner
presses Start, or Add to Debit on Budget.

## Household is an account with Mom, 24 Dec 2026

The owner pays Mom back by buying things for the home, and sometimes Mom pays for things. The
loan called Mom became one running account (`household_entries`): what was owed at the start,
spends you paid (each with Count with Mom, on while you owe her, off once you're square), spends
Mom paid, money given to Mom, and amounts taken off her monthly money. One number says where you
stand. While you owe her it counts like a loan on Status; when she owes you it's one line under
Credit with Settle. Her regular monthly money isn't logged: only what's taken off it.
Every spend is kept, whoever paid, so the page is also the household expense tracker.

## Quick add sends typed text to AI, 24 Dec 2026

The owner asked to type a note ("ordered a mixer 3200, Mom bought groceries 1500") and get
several logs at once, and chose AI over fixed rules knowing it breaks the "typed text never goes
to AI" rule. It's the one exception, for Quick add only. Emails, phone and card numbers are
masked first, it needs Ask on, it counts against the daily AI limit, and AI only copies amounts:
any amount not written in the note is flagged, and nothing saves until the owner presses Save
all.

## Sync on open, at most once in 15 minutes, 24 Dec 2026

The owner wanted syncing to stop being manual. Opening the app (or coming back to it) runs the
same sync as Sync now, unless any sync ran in the last 15 minutes: the script's own runs, runs on
open and Sync now all count. One fixed gap, no setting. Sync now always runs. It's quiet unless
something new came in, because a sync that finds nothing isn't news.

## Sync now calls the owner's Gmail script, 4 Dec 2026

The owner wanted to pull new card spends from the app. The server still never reads Gmail: the
app asks the script in the owner's own Google account to run, published as a web app. The link
is open to anyone by Google's design, so the script runs only when sent the SHA-256 of its key,
which Tracker's database holds and nobody else has. Running it is harmless anyway: it only sends
alert emails to Tracker.

## Card spends from email save without a review step, 3 Dec 2026

The owner chose auto add over a review inbox: the point is to stop typing. This is the one
exception to "nothing is saved without confirming". It's limited to spends read with fixed
patterns from known bank senders, each one can be removed on the card page, and typing the
outstanding again resets the count. The typed outstanding is the checkpoint: email spends only
add on top of it, never replace it. Alerts are read in code, never by AI, so card endings and
merchants stay out of AI. Gmail access is a script in the owner's own Google account (no Google
app review, no login that expires) rather than the server reading Gmail.

## Kotak's daily balance email sets the bank balance, 12 Dec 2026

The owner asked for the "Account Balance - Daily" email to set the bank balance on its own, using
the **Combined Available Balance** (the account plus money swept into deposits), not the plain
Available Balance. It counts from the moment the email was sent (about 6 AM IST): checked against
the 11 and 12 Dec emails, the balance already includes a payment made at 00:51 IST that morning.
Payment alerts after that come off it as before. A balance typed after the email wins until the
next email. Same limits as the other bank alerts: fixed patterns, known sender, no AI.

## Bank payments from email save on their own too, 10 Dec 2026

The owner asked for the bank balance to follow Kotak's transaction alerts the same way card
spends follow card alerts: every payment comes off the bank (money in goes on) until the balance
is typed again. Same limits as card spends: fixed patterns, known sender, no AI, the typed balance
is the checkpoint and each saved row can be removed. While bank emails are active, the optional
"take the bill off the bank" offer is hidden, because the bank's own alert already counts it.

## Milestones: unbilled spend and card EMIs count, 3 Dec 2026

- Milestone spend is logged bills plus unbilled spend: Outstanding minus unpaid bills, never below 0. Supersedes "remove manual unbilled spending" (31 Oct): there's still no separate field.
- Unbilled counts only when Outstanding was updated after the latest bill and inside the period.
  Partial payments make it smaller, never bigger, which is acceptable.
- EMIs on the card count toward milestones (the owner's banks count them). Supersedes "card-loan
  EMIs are left out of milestone spend". Personal loans from a loan account aren't on a card.

## Status page: bills big, the overall picture small, 3 Dec 2026

- The first tab is called Status. Its big number is this month's unpaid card bills; Status (what's
  left after paying everything due) and After all card dues sit underneath in small type.
- Total outstanding per card is optional and typed by hand from the card app. After all card dues
  counts each card's outstanding (or its unpaid bills if higher, or if none typed), plus EMIs and
  other things to pay. Still not debt: net worth doesn't change.
- Lounges: removed entirely (owner, 12 Dec 2026). No allowances, visit logs or lounge rules from
  brochures, and Ask doesn't answer lounge questions.
- Full card numbers, expiry and CVV are not stored (owner skipped card details for now).

## Budget is the owner's sheet, 3 Dec 2026

- Salary, then fixed costs you type, then EMIs (always from your loans, never typed), then Save and
  invest (one amount you set). Personal is what's left, shown in red when it goes below zero.
- Save and invest is a list of fixed amounts (Emergency, Travel, US stocks and so on), each can be
  for a goal. What's left goes to mutual funds, split equally across the funds you pick from the
  ones you hold, in whole rupees with the last fund taking the remainder.
- One template, no monthly history. The old guided setup, ratios, SIPs per goal, Due this month and
  Budget options are gone.

## Budget ideas, 8 Dec 2026

The owner wants to try out budgets "when just thinking about something". Ideas are full copies of
the budget, kept apart from it: nothing else in the app reads them, and the budget changes only
when the owner presses Use this budget twice. This brings back multiple budgets in a narrow form;
there is still one real budget and no monthly history.

## Goals: your links first, status only, 3 Dec 2026

The owner links some goals by hand (emergency, travel, bills fund, retirement) and wants the app to
cover the rest itself, with no SIP maths on Goals. Each holding goes wholly to one goal when linked by
hand (simpler than percentages). Auto goals go soonest date first and take money that suits their
time. Targets show in today's money. Loans show what's paid off and what's left; saving to close one
early stays possible by choosing investments for it. No Behind/On track, just saved of target and
Reached. Budget stays as it is for now.

## Cards is the first page, like the owner's sheet, 3 Dec 2026

The owner wants a simple, mostly manual app to check now and then, matching the Google Sheet they
already use: Status at the top, Debit (what has to be paid) against Credit (what's in the bank).
Cards is now the first page and Home is switched off (kept in `app/(app)/_home`, `/today` redirects
to `/cards`).

- Debit is every unpaid card bill (generated bills only, not unbilled spend) and each loan's EMI due
  this month. A loan on a card is paid with that card's bill. Credit is the bank balance, typed by
  hand. Status is bank minus Debit.
- Marking a bill or EMI paid only takes it off Debit. The bank balance is never changed for you.
- Card bills are not debt and the bank balance is not an asset: neither touches net worth.
- Credit also holds anything else you count as yours (money a friend owes you, a fund balance) and
  Debit anything else to pay, typed by hand. Credit lines have no "received" step: tap one to
  update its amount or remove it. Paid only removes a Debit line. The bank balance stays as typed.
- Bills are unpaid when added and carry a due date (worked out from the card's bill and due days).
  This supersedes "statements are logged for milestones only". Every bill, paid or not, counts
  toward milestones.
- Milestones live on each card's own page (`/cards/[id]`). The all-cards `/cards/milestones` page
  and its link on Status were removed on 3 Dec 2026 (the route redirects to `/cards`). The cheat
  sheet (which card to use),
  lounge allowances and visit logs are removed from the app.

## One number for the emergency fund, 1 Dec 2026

The owner found the 1/3/6/12/24 month stages too much. The emergency fund is a goal with a number of months of fixed costs (or a typed amount) and one total; its Required a month is the recommended saving. Supersedes "Emergency milestones and goal review" (27 Nov). I have extra money returns, using the one planner's priority order.

## One planner, 1 Dec 2026

The owner asked for every number to come from one place. The tracker is that place: Required a
month (`goalRequiredSip`), the shortfall (`goalShort`) and splitting an amount (`splitAmount`, in
the Goals order, each goal up to what it still needs). The hybrid engine, `allocate`, `sip-plan`,
`investment-plan`, `sip-minimums`, `goal-sip-policy` and `hybrid-mapping` are removed. Ask's split
now names goals only, not funds. Holding coverage (`autoAllocate` or saved links) stays as the one
way to decide which money covers which goal. Emergency and bills funds stay separate goals with
their own holdings (owner's choice).

## Monthly check-in Home, 1 Dec 2026

Home is what the owner opens once a month: status, what to update (a monthly balance update),
every unfinished goal, a one-line SIP summary with Edit SIPs, and card milestone progress.

## A once-a-month app, 1 Dec 2026

The owner opens Tracker about once a month: check status and progress, change SIP planning, check
card milestones. Removed as overhead for a one-person app: first-visit guides, the tour, What's
new, the Help page, Covered till salary (and between-jobs "on hold" statuses), the "No salary right
now" budget option, the Goals-tab money plan and extra-money suggestions with their SIP strategy
choice, the "How to save for it" fund suggestion, and the Required line on goal cards. Planning
happens in Budget's Your SIPs, which keeps Required per goal. Goals and Home now read goals the same
way Budget does (`loadGoals`), not through a saved money plan. Ask stays in code, hidden behind
Settings. The remaining planners (`hybrid-engine`, `allocate`, `sip-plan`, `auto-allocate`) still
feed Ask, withdrawals and coverage; merging them is the next step.

## A personal app, 1 Dec 2026

The owner is the only user and plans to keep it that way for now. Design for the owner: firm rules
and the owner's own defaults instead of settings and options for other people. Generality that only
serves hypothetical users can be removed. Unchanged: data stays in the database (nothing personal in
code), AI privacy, confirm-before-save, no named fund suggestions, RLS and invite-only sign-in.
Supersedes "one owner and a few friends".

## Net worth card without a chart, 1 Dec 2026

The owner removed the own vs owe chart and projection the same day: net worth is one dark card with the number and a single own vs owe bar ("less info, more visual"). Simplify your portfolio is removed; Net worth only lists holdings with no goal linked. Supersedes the chart part of the entry below.

## Own vs owe chart and a fresh look, 1 Dec 2026

The owner asked for one chart of what you own and what you owe on Home and Net worth, with a projection that adds monthly SIPs only (no assumed returns) and pays loans on their EMIs, marking the month you'd own more than you owe. Dark hero card in all themes, clean lists, no stat tiles. Supersedes "Net worth shows today's figures only, no chart" (Nov 8).

## Guided card setup and local card answers, 25 Nov 2026

Card setup asks basic questions rather than exposing source-review fields. Unknown rates and point values stay unknown. Manual entry and PDF/text prefill share the same final confirmation. Points are ranked only with an explicit redemption value, using documented spend steps and exact paise internally; whole-rupee estimates remain in the UI. Quotas and issuer conditions are separate from actual eligibility. Reuse credit_cards.feature_details and existing milestones and visit logs. Common Ask card questions use deterministic local answers; broader explanations use the existing AI service with coded names. No provider reward synchronization or automatic account updates.

## Human-reviewed card benefits, 25 Nov 2026

Reuse the brochure reader for PDFs, typed terms and external AI research. A generic copyable prompt asks for official sources and supporting quotes; external research is never automatically verified. The owner explicitly confirms structured terms before saving. Compare published cashback rules only, with visible conditions and known category exclusions. Do not infer point redemption values, track reward-cap usage or claim merchant eligibility. Lounge visits are a manual log against independently reviewed quotas; remaining allowance is not proof of eligibility. Detailed terms stay collapsed and can inform Ask through coded card names. No provider transactions or automatic benefit changes.

## Consistent edits and reset, 24 Nov 2026

Income and fixed-cost edits preserve the personal spending choice and make Save & invest the remainder. Explicit saving edits can still change the remaining personal amount. Reset Budget now explicitly resets active monthly SIP planning too; SIP-only reset retains Budget. Resets append a marker and preserve historical plans, goal coverage and actual provider/investment records. Reset state outranks legacy profile defaults. After a reset, enter a new amount or use the current budget to build fresh recommendations.

## Budget-linked SIP default, 24 Nov 2026

The owner now wants Budget Save & invest and SIP capacity to stay in sync. A saved income budget supplies the default editable SIP total and the available amount displayed on the saved-plan card. Confirmed allocations remain unchanged until review and confirmation; the card names any difference explicitly. No-salary or missing budgets preserve manual planning. Confirmation does not impose a Budget limit or rewrite Budget, holdings or transactions.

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

Why the app works the way it does. Newest first within each section. When the owner changes
direction, add a line here so the next person doesn't undo it.

## Hybrid goal allocation engine, 22 Nov 2026

Hybrid is the default in the existing SIP planner, Your plan, goal summaries and local Ask amount calculations. funding-math shares effective annual-to-monthly conversion and end-of-month contributions with tracker. hybrid-engine uses decimal.js-light with integer INR outputs, deterministic capped water filling, essential minimums then essential needs, flexible minimums then weighted remaining needs. Policy contains priority 3/2/1, urgency 1.5/1.25/1, return defaults, a 10% of monthly capacity At Risk threshold, 45-day stale valuation checks and a visible 12-month undated emergency build period. Missing risk uses balanced long-term defaults. User assumptions remain intact and are flagged when optimistic. Expired/current-month goals report immediate cash needs, not an invented monthly requirement. The existing bills schedule supplies dates to hybridBillsForecast; it checks first-cycle cash gaps and later month-end contributions without assuming returns. Scheduled loan EMIs reduce foreclosure targets through the existing loan model and are counted once in expenses.

hybrid-mapping reuses proportional goal_allocations. Confirmed ownership is unchanged until approval. Normal mapping preserves pinned shares; an explicit reviewed refresh can trim excess projected coverage and propose reusing the released share. Essentials first choose a suitable dedicated held vehicle; flexible goals cannot take that holding's spare share. Two-decimal percentages are validated against 100% totals. Locked/pledged/restricted assets and valuation uncertainty are visible. Units and live NAV feeds are not required; CAS/manual balances remain the valuation workflow. Undated ordinary goals do not get an invented date or automatic coverage, though explicit monthly preferences are supported.

Goal planning_settings holds target basis, priority, essential/flexible category, minimum monthly amount, contribution return and completion. holdings.planning_details holds availability, access date and valuation date, separate from updated_at. No existing amounts or assumptions are backfilled or overwritten. Goal forms and holding forms expose these under secondary preferences. Completing a goal releases its mapping; deleting already cascades mappings without deleting holdings.

allocation_plans is append-only under owner RLS. Each confirmation recomputes server-side, verifies budget and source revision, then atomically saves profile preferences, validated percentage ownership and a timestamped input/result snapshot with engine version, policy, manual overrides and vehicle recommendations. Historical results and vehicles are frozen, not recomputed under newer rules. Source revisions cover goals, holdings, budget, recurring income/expenses, loans/payments, bills and risk. New data produces a recommendation and stale-plan banner; confirmation stays explicit. Old save entry points cannot bypass history. Ask and extra-money previews do not directly modify confirmed plans. No actual contributions or balances are changed by recommendations or plan confirmation.

UI reuses existing routes and vehicle rows. Available/required savings lead; vehicle amounts remain primary. Goal calculations, manual overrides, policy, ownership and recent historical plans sit in disclosures. Essential order includes bills; flexible order uses weights. User-chosen holding destination minimums are explicit manual overrides within the same budget; unmet essential minimums are flagged for review. Provider setup and actual investment updates remain separate. One-time existing-savings inputs are capped by unallocated recorded liquidity; the extra-money tool separately previews hypothetical new cash, which must be recorded before being treated as actual holdings.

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

The owner wants high-level investment-vehicle setup cues on Home alongside routine reminders. Reuse suitable vehicles and group shared needs by category, avoiding one fund per goal. Do not guess a purchase horizon when its date is missing. A setup cue is guidance to choose a vehicle with the provider, followed by recording it in the app. It cannot open a financial account or select an unowned scheme. Keep up to three next actions visible, make the remainder accessible, and support the existing tomorrow snooze.

## Monthly minimums and fewer details, 21 Nov 2026

The owner wants only monthly amounts and a short Covers line, with no goal breakdown. List all types already held, with zero meaning no monthly minimum. An entered amount is a minimum, not an extra contribution on top of recorded SIPs and not permission to cut a larger running SIP. Reserve only the additional amount needed before recommending the remainder. Save these preferences with the plan; do not change holding records or provider mandates. Keep custom type allocations separate until recorded so forecasts do not claim unspecified contributions already fund goals. Keep portfolio simplification to three review ideas, including extra bank accounts only with linked-payment and account-rule checks.

## Vehicle-first planning and withdrawal previews, 21 Nov 2026

The owner wants to keep investing in a few suitable vehicles while the app maps them to goals. Lead SIP preview and Your plan with vehicles and full monthly amounts, not one fund choice per goal. Keep goal mapping visible as supporting detail. Existing SIPs remain in the total; do not silently move them. Pool new contributions within suitable horizon categories, using only owned names or category placeholders. Withdrawal previews must preserve emergency reserves by default, distinguish unassigned/selected/other-goal money and compare the impact with unchanged goal targets. Exclude assets whose lock or maturity cannot be verified. Chat explains the same local calculation; it cannot execute a redemption or invent tax/settlement figures.

## Automatic goal coverage, 21 Nov 2026

The owner wants a simple portfolio (a liquid fund or two, a few equity funds and stocks) and for the app to decide which money covers which goal, instead of linking each goal by hand. All current links are dropped from use (rows kept, not deleted). Priority is smart about the emergency fund: it gets a third of its target first so it's never empty, then money due within a year, then the rest of it. 3 to 5 year goals may use equity. A goal that can't be fully covered gets what's available and shows the shortfall. It's a calculated view, so nothing is saved (rule 3). Changing the plan order is the manual lever; per-goal pins could come later. Simplify suggestions name only the user's own holdings and say to check exit loads and tax.

## Focused actions and editable spending, 21 Nov 2026

The owner wants one location for repeated actions: extra money and SIP plan in +, CAS/update controls there rather than at the top of Net worth. Loans open their own management panel; payoff goals are explicit links, and closed loans have no section. Cards omit Which card to use and show simple milestone progress. Your plan prioritises every monthly checklist step with allocation explanations folded. Budget permits direct Personal spending edits by adjusting Save & invest while preserving included costs. Rebuild with guide and salary coverage are removed; reset and initial guided creation remain.

## Focused Goals and Budget views, 21 Nov 2026

The owner asked to simplify both pages and remove repeated controls and facts. Goals owns goal progress; Home owns update reminders and Your plan owns monthly allocation/checklists. Preserve all goal actions and calculations, but show exact math only when requested. Covered goals are always a separate bottom section, never included among the first three focus goals. Budget shows three totals, one header Edit action and the requested Create a SIP plan action. Rebuild/reset are secondary maintenance options, not permanently exposed actions. Do not offer an empty expansion that only repeats a bucket total. Between-jobs warnings remain accessible and date-sensitive refresh must survive UI simplification.

## Home is a concise overview, 21 Nov 2026

The owner wants Home simplified, with fewer repeated options and facts. Keep one clear balance hierarchy, one actionable update reminder, three ordered focus goals and the closest unfinished milestone. Put extra-money access inside the balance card and retain the global + shortcut. Make section content itself navigable, rather than repeating View all/Cards/holdings links. Hide empty milestone placeholders, preserve one first-goal entry and a quiet all-covered state. Keep detailed holdings, goal and milestone data in their respective tabs.

## Loan records survive goal deletion, 21 Nov 2026

A payoff goal and its underlying liability have separate lifecycles. Deleting the goal must not silently imply repayment or erase loan history. Every loan therefore needs management independent of its goal. Offer explicit closure/foreclosure with zero confirmed balance and retained history, plus permanent removal of unlinked loans after a destructive confirmation. Hide closed loans from active debt and EMIs. Loan-linked budget rows for closed/deleted loans must also leave the budget view. I have extra money is a prominent global + action and Home shortcut to the existing read-only allocation preview, with explicit Add to my plan required for writes.

## Always show the complete monthly SIP checklist, 19 Nov 2026

The owner wants every item in This month visible immediately. Remove the two-row limit and expansion controls; keep confirmation and Undo behaviour unchanged.

## SIP planning is an explicit budget action, 19 Nov 2026

The owner wants the estimate calculator removed and an option to create a SIP plan using Save & invest after calculation. A separate review screen is prefilled with the combined amount, with a smaller amount allowed to retain savings. Reuse the existing goal allocation engine and saved monthly money-plan field. Do not automatically link every saved budget. Only Save SIP plan changes the monthly plan; preserve existing lump-sum input and existing SIP amounts. Existing SIPs exceeding the chosen budget must be reconciled before saving.

## Personal estimate option removed, 19 Nov 2026

Removed the Help me estimate calculator from guided setup and monthly editing at the owner's request. The optional manual Personal spending field and standard recommendation remain. No budget amounts or stored records are changed.

## Commitments first, paired questions later, 19 Nov 2026

The owner does not want groceries, day-to-day costs or transport prefilled in the first list. Defer them rather than removing records: ask groceries among later monthly Essentials, and transport/everyday personal use in Personal spending. Present up to two missing cost questions per screen, with blank amounts allowed and no automatic defaults. Keep tracked loan commitments in the confirmation list. Existing saved budgets remain intact until the owner saves a replacement.

## Personal spending includes transport and daily costs, 19 Nov 2026

The owner wants Personal spending rather than a purely discretionary guilt-free bucket. Combine personal transport, everyday personal use and fun. Offer a transparent routine-based calculator rather than a fixed required percentage: monthly transport plus daily personal spending times chosen days plus monthly fun. Leave household Essentials out to avoid double counting. Include existing named personal costs within the envelope and disclose when they set a minimum. Accepting an estimate updates the proposal, not saved data; Save & invest adjusts and the user confirms Save. Old recurring transport labels can be grouped in the view, but loan EMIs and general travel goals are never reclassified.

## One Save & invest bucket, 19 Nov 2026

The owner wants Save & invest as one budget bucket and annual contributions left in Goals. Use exactly three visible buckets: Essentials, Save & invest and Guilt-free spending. Remove annual and buffer questions because the budget no longer chooses a cash-versus-investing split. Recommend a combined monthly rupee target and keep it fixed unless edited; expense changes affect spending room. Existing separate allocations are grouped without rewriting data; editing/rebuilding requires explicit Save. Rebuilding excludes old annual provisions rather than creating another contribution beside Goals.

## Guided, independent budget creation, 19 Nov 2026

The owner wants recommendations rather than selecting ratios, a conversational setup and a compact saved view. Adopt a conscious-spending inspired four-bucket plan, without claiming an optimal or certified industry ratio. Known expenses require confirmation; essentials include necessary commute. Annual bills are monthly savings provisions. Ask only buffer status and an optional desired spending amount, not saving/investing percentages. Default spending starts at 25% of income capped at half the available money after essentials/provisions. Split future money 60/40 toward savings/investing while building a buffer, 40/60 otherwise; all amounts are editable and assumptions disclosed. Infeasible spending preferences and income shortfalls are shown honestly. The final save locks rupee targets, independent of goals and SIP records. Use local calculations rather than an AI dependency for reliable arithmetic and private cost names. Existing budgets survive cancellation and failures; rebuilding replaces allocations only on explicit final save. Four collapsed rows replace the permanent item editor and repeated goal prompts.

## Stable savings and investing targets, 19 Nov 2026

The owner approved four sections: Commitments, Savings, Investments and Personal spending. Set category targets once, default to editable percentages based on existing allocations, and allow fixed rupees. Existing users explicitly confirm before adoption; no forced ideal ratio or automatic conversion. All income left after commitments and targets belongs to Personal spending, including commute, personal costs and Free to spend. Deleting costs changes personal balance only. Existing future allocations count toward targets rather than being duplicated; items above targets must be reconciled explicitly. Shortfalls never shrink targets or erase costs. This supersedes the proportional remainder proposal.

## Budget remainder proposals, 19 Nov 2026

The owner wants freed budget money automatically proposed across savings, investing and guilt-free spending for approval. Keep the simplified single-sheet Budget and replace the two destination buttons with an editable inline proposal. Use existing category proportions, including zero shares; use 40/40/20 only without an existing mix. Never silently accept or save. Acceptance adds dedicated allocation rows without rewriting existing commitments or percentage bases.

## Working assisted budget setup, 19 Nov 2026

The owner expected the proposed Help me build my budget option to be available. It is now an explicit opt-in entry below income, alongside the manual sheet. Three steps confirm income/known items, collect missing expenses and review editable extra allocations. Current draft amounts are preserved unless the user changes or deselects them. Recorded-cost IDs and matching existing expense names prevent common duplicates; ambiguous EMI records start unchecked. Previously excluded loan rows require explicit inclusion. Known SIPs appear once, and are unchecked by default if current future-money allocations may already cover them.

Only the remainder after confirmed items is allocated. Existing personal spending is kept; otherwise an editable starting amount uses 20% of the remainder. Known non-loan goal gaps guide future allocations and an unfinished emergency goal gets first priority toward its savings pace. Unknown/surplus future money uses a disclosed editable starter split. Nothing creates or changes an actual SIP or payment. A plan that already fits can be kept without manufacturing extra allocations.

One final Save this budget uses the existing owner-scoped budget action. Cancelling leaves manual drafts and saved data untouched; failed saves retain the proposal. Income shortfalls and allocations exceeding available money block assisted completion. Stable assisted row IDs avoid repeated-run duplication. No external AI or schema change is used.

## Confirmed budget reset, 19 Nov 2026

The owner needs a way to start the budget over. Reset budget is a separate confirmed action at the bottom of Budget. It deletes only the authenticated owner's `budget_ratio_plans` document, discards local unsaved edits and opens the normal fresh sheet with recorded take-home income and active EMIs. Loans, investments, SIPs, recorded income, goals and cards stay intact. The confirmation previews the starting income and states that reset cannot be undone. Closing or cancelling performs no deletion; a failed reset keeps the current draft visible.

The server requires an explicit confirmation literal and obtains the owner from the authenticated session, not client input. Existing owner-only DELETE policy/grants apply; no schema migration is needed. This feature adds a user-controlled app action and does not reset the owner's hosted budget from the workspace.

## Expense presets and fixed costs, 19 Nov 2026

The owner wants quick expense choices such as Utilities, EMI and Custom, with fixed costs visible inside Expenses. New expense entry starts with a preset dropdown. Rent, utilities, EMI, insurance and subscriptions default to fixed; groceries/transport are variable and personal spending keeps its category. Custom defaults to fixed and exposes name/type fields. Existing rows are never reclassified automatically.

Expenses shows Fixed costs and Variable & other expenses subtotals without changing the three main budget sections or stored format. An EMI preset is disabled when tracked loan rows are already in the draft; separate untracked payments can use Custom. Savings/investment entry and direct amount/percentage editing remain unchanged. All edits still require Save budget to persist.

## Grouped budget sections, 19 Nov 2026

The owner wants the budget list and adding flow organised into Expenses, Savings and Investments. Existing fixed/variable/debt/personal categories belong to Expenses; savings and investing each have their own section. Each section shows its total and income share and has a typed Add action. No storage format or amount calculation changes.

Names and types are readable text rather than permanent input controls. Amounts and percentages remain editable inline. A small panel handles adding, renaming, changing type and removing items; changing type moves an existing row into its section. Add actions preset the section category. Closing a panel cancels local edits and avoids leaving unnamed rows. Updating a panel changes the budget draft only; Save budget remains the persistence action. Loan removal/restore and undo keep their existing semantics.

## Balanced allocation review, 19 Nov 2026

The owner wants a category allocation bar and supportive, evidence-based insight on salary and goals, not continual criticism. The top review groups the current manual rows, includes unassigned income and updates locally during edits. Above-income plans use planned spending as the bar denominator, while legend percentages remain shares of income and the changed scale is labelled explicitly.

The review has no fixed ideal ratio, score or automatic adjustment. It recognises income fit, saving/investing capacity, personal spending and tracked emergency targets where appropriate. Goal comparison uses current SIP plus calculated extra SIP for unfinished non-loan goals with a known finite positive pace, without adding these amounts to the budget or claiming assignment. Unknown goal pace is disclosed. Overspending receives a clear primary warning and cannot get a healthy overall verdict. Two notes are visible, with additional context and any third note folded below. No external AI, new schema or user-record writes are required.

## Manual spreadsheet budget, 19 Nov 2026

The owner replaced ratio suggestions, the wizard and nested bucket editing with a manual sheet. Each row has a name, category and either a rupee value or percentage as its last-edited basis. The other value is derived, preventing drift. Salary changes retain rupee entries and resize percentage entries. Categories are fixed expense, variable expense, investing, savings, debt repayment and personal/guilt-free. Partial and over-budget plans are valid, with explicit totals and excess labels.

The owner now explicitly permits automatic loan inclusion, superseding the previous opt-in decision. Active EMIs are added once as editable fixed-expense rows; removed loan IDs are remembered, and a restore action is available. Existing edited amounts are preserved. Closed/deleted loan rows leave the loaded draft. Nothing is written until Save budget.

Version 2 uses the existing owner-scoped JSON table, with no SQL migration. Old main/child allocations flatten into rows. Scheduled EMIs consume old debt allocations first, avoiding duplication; an existing shortfall is shown rather than silently normalised. Old JSON stays unchanged until the user saves the converted sheet. Recorded income/cost/goal-plan tools move to `/goals/budget/records`, linked quietly below the sheet. Loans, holdings, SIPs and recorded income are not rewritten.

## Simpler budget and explicit EMI choice, 19 Nov 2026

The owner wants running loan EMIs offered as optional budget inputs instead of automatically counted. Ratio plans now store `includedEmiIds` in the existing JSON document, defaulting to an empty list for old and new plans. Approval is per loan, so a new loan is not included automatically. Main suggestions, debt detail suggestions, budget warnings and the Budget tab's recorded-commitment summary use only the selected EMIs. Existing saved ratios are preserved. Loan schedules, payoff goals and the separate conservative goal money-plan calculations are unchanged.

The editor is now Salary, Split, Review. Main buckets are compact rows; tapping a name opens a separate allocation panel. EMI selection is unchecked until chosen, applies only with Use selected EMIs and is saved only with the budget. Closing the chooser cancels its pending selection. Cancel changes restores the saved plan and EMI choices. No schema migration or financial-record rewrite is needed.

## Ratio budget planner, 18 Nov 2026

The owner requested one saved monthly budget with salary, custom percentage buckets and smaller allocations within each bucket. Main ratios total 100%; child ratios share their parent and may total less than 100%, leaving visible unassigned money. Amounts use integer rupees with deterministic rounding. Defaults and suggestions are editable before Save budget.

Suggestions use recorded costs, scheduled EMIs and existing SIPs once, then split remaining money between savings and investing. Unfinished emergency savings receive more of the remainder. Goal details follow the existing goal order and monthly needs; completed goals are excluded. This uses local calculations, not external AI. Saving the ratio plan does not change income, expense, SIP, loan-payment or goal records. The existing tools remain under Recorded income and commitments.

One owner-scoped `budget_ratio_plans` row stores the document. RLS protects all CRUD operations and account deletion cascades to it. The server validates ratios, IDs and ownership of goal links. The schema migration must be applied before publishing the UI.

## Current direction, 18 Nov 2026

The owner replaced Investment Radar with a compact Home page at `/today`. Home is the start page and shows current net worth, the first three unfinished goals in the shared goal order, the unfinished card milestone with the smallest eligible spending amount left and existing updates due. Five tabs are Home, Goals, Net worth, Budget and Cards. The plus button remains sticky at bottom right. This overrides older no-Home and Radar decisions below.

Portfolio uses current recorded balances only. Upload CAS for funds and ETFs; manually update other balances. No invested-versus-current, gain/loss, price refresh or performance chart controls. CAS identity and units safeguards remain internal, and every import still requires review and confirmation. Goal progress remains. Archived Radar libraries and stored financial records are retained, but Radar pages and actions are unavailable. No broker token is needed for the active app.

## What changed from SPEC.md

SPEC.md was the first build plan (Oct 24, 2026). The app has since moved away from parts of it:

- **No dashboard, budget, priority ladder or onboarding stepper.** The app now starts on Goals.
  Goals, the investments linked to them and the money plan answer "where should my next rupee go".
  The old routes redirect to `/goals`, and `lib/engine` no longer exists.
- **No Home tab.** A short Home summary was tried and removed: the owner wants to land on Goals.
- **Phase 2 is done**: CAS statement import and AI (Ask, card features, fund categories).
- **Credit cards were added** (not in the spec): milestones, monthly bills, a card advisor.
- **Own funds are named.** The spec said category only. The rule now is: never name anything the
  user doesn't hold, but do name the user's own holdings ("₹10,000 into your <fund>").
- **No separate disclaimer step.** It left with onboarding; the disclaimer is in every page's footer.

The spec's guardrails (no named funds to buy, disclaimer, privacy, RLS, deletion) still apply.

## Navigation and layout

- Bottom tab bar with four tabs: Goals, Portfolio, Cards, Ask. Settings is the gear in the header.
- One + button for every add or update action (new goal, update values, log a card bill, plan my
  money, import). Pages keep only their main actions visible to stay uncluttered.
- Goals and Portfolio use the + menu for Update values and Import statement, without duplicate top buttons. Updates open in place on Portfolio. Holdings still open for editing when tapped.
- Add a card lives only in the Cards tab, with a visible button even when cards exist. The + menu has a first-use hint and a replayable guide.
- Details are folded away ("Show details") so a goal shows its headline and verdict first.
- Expanded portfolio reviews show two short takeaways first. Each finding expands for its evidence and explanation; remaining checks and review settings stay folded away.
- Portfolio shows total value, monthly investing, compact allocation, a collapsed review summary and holdings. By kind is folded into allocation details so holdings appear sooner.
- Portfolio shows total value, SIPs and equity share. The "invested vs now" gain box was removed
  at the owner's request; per-holding gains stay in the list.
- Loaders on every tab and a pending strip on tab taps, because navigation felt slow.

## Goals and the money plan

- **Plan by time and priority (Nov 6, owner agreed to the suggested rules):** goals are grouped
  Next month, This quarter, Next 6 months, Within a year, 1 to 5 years, 5+ years, No fixed date,
  . The plan funds bills funds, then emergency savings
  to 3 months of essentials, keeps a fifth of the monthly money for 5+ year goals so retirement
  isn't always last, then nearer goals by group with must-haves first. Each goal can be Must have
  or Nice to have.
- **Goals top section (Nov 6, owner asked):** a summary card (saved, going in a month, a status
  bar with counts) replaces the subtitle line. Status filters were removed. This month leads with
  the monthly amount, with "over your budget" as a small pill. Before a plan exists, the row says
  what the goals still need a month. The time-group chip strip was tried and removed (owner: not
  needed); the group headings stay.
- **Next step, not a permanent plan card (Nov 6, owner asked):** Goals shows one Next step card
  only when there's something to do, in this order: set up this month's SIPs (plan with steps),
  set a budget (no plan, no income), start a SIP plan (no plan). "Not now" hides that step on the
  device (localStorage). "I have extra money" (+ menu, `?do=extra`) shows where a one-time amount
  goes with `planMoney`, and adds it to the plan only on "Add to my plan". The + menu's "Plan my
  money" became "Edit SIP plan". The summary card links to Your plan and Budget.
- **Plan page (Nov 6, owner asked):** the plan lives at `/goals/plan`: a summary (monthly total,
  split by plan step), "Where it goes, and why" by step (`Suggestion.stage`), then the This month
  checklist and details. Goals shows one row ("Your plan: ₹X a month", View plan) plus a budget
  link. Saving the plan form opens the plan page.
- **Net worth (Nov 6, owner asked):** holdings minus loans. `net_worth_history` keeps one row per
  day, written by database triggers on holdings and loans (`record_net_worth`, security definer,
  not callable by users), so history needs nothing from the app. Today's point uses live figures
  (loan balances follow their EMI schedule). Unpaid card bills count as owed (Nov 7, owner
  agreed): `card_bills` column and a trigger on `card_bills`; the card shows loans and card bills
  apart. History starts on the
  day the table was added.
- **Portfolio and Credit simplified (Nov 6, owner asked):** Portfolio's "Where your money is" has
  Asset type and Instrument tabs instead of a separate "By kind" fold. Credit has no All/Loans/
  Cards chips: Payments due shows only when something is due, then Cards, then Loans.
- **EMI Mark paid from the 1st of the due month (Nov 6, owner asked):** earlier, the button is a
  note ("Mark paid from 1 Dec"), and the server refuses early marks too.
- **One way to close a gap (Nov 6, owner's call):** a goal the plan can't cover only shows "invest
  ₹X a month more". The later date and smaller target options were removed to keep it simple.

- **Goal calculator (Nov 6):** "Not sure? Work it out" in the goal form (`lib/goal-calc.ts`):
  retirement corpus as a growing annuity from today's spending, emergency fund as months of
  essentials and EMIs, a home's down payment plus buying costs, or any cost grown with prices.
  AI only suggests a low/typical/high cost from a short description (masked); the app does the
  maths and the person checks and saves.
- **Budget page (Nov 6):** lines read at a glance; tap to edit, + to add to an existing amount;
  auto-filled EMIs and SIPs in a "Counted for you" section linking to where they change; the free
  amount follows unsaved typing.

- **Nov 3:** bills funds labelled Covered are folded under "Covered at your current pace", immediately above reached goals. This uses the saved balance and contributions, not a proposed plan. A shortfall returns the goal to its active time group. Ordinary on-track savings goals stay in the active list. An explicitly opened goal stays visible inside its group. Funding priorities and calculations do not change.

- **Budget, plan only (Oct 31, owner's choice):** take-home income and monthly costs (reusing the
  old `income_streams` and `expenses` tables), with loan EMIs and running SIPs filled in from the
  app. Free to invest = income − costs − EMIs − SIPs. "Your month" sits at the top of Goals, with
  the full page at `/goals/budget`. One tap sets the money plan's monthly budget to SIPs + free.
  **No spend tracking**: the owner's card spends are often for friends who pay back, so actual card
  totals would mislead. Yearly payments stay in bills funds (already a SIP), not budget costs.
- **Ask money questions (Oct 31):** "where should ₹X go?" is answered by `planMoney` for that amount
  (`lib/ask/amount.ts`); the AI only explains the split. Unclear once-vs-monthly is asked first
  without AI. Every ₹ and % in a reply must match the facts (2% rounding); one rewrite is
  requested, then anything left is flagged under the answer.

- **Goals page revamp (Oct 31, owner approved a mockup):** the header shows saved, going in each
  month, and counts by status (need action, behind, on track, not started). Active goals are
  grouped by time: Next 2 years (and bills funds), Later, No fixed date; EMI-covered loans and
  reached goals stay folded. Cards are calm: a status label (`lib/goal-status.ts`), a neutral
  progress bar, "₹X of ₹Y" and one short hint. Orange and red only where something is behind or
  short soon. This replaces the earlier "A little attention / Keep going" grouping.
- **This month checklist** replaces the money plan card. One step per holding (monthly raise plus
  any one-time amount, `planSteps`). Ticking a step is the user's confirmation: it raises that
  holding's SIP and value, links a spare holding to its goals, and takes the one-time amount out of
  the plan (`applyPlanStep`). The step shows Undo for 4 seconds (`undoPlanStep` restores exactly),
  then leaves the list. Steps with no suitable holding show "Add it", which opens a prefilled form.
- **One "What to do" box per goal.** The plan's suggestion, when there is one, replaces the coloured
  verdict. When the plan still can't cover a dated goal, the box says how much more a month keeps
  it on track, with a link to edit the plan.

- Goals now lead with saved and monthly amounts and a money plan. The separate attention-count strip was removed; goal groups already show what needs attention. Before a plan exists, a single compact Plan my money row opens the form. Review your plan opens the SIP details. A visible Plan my money button is shown before a plan exists.
- Goals that need attention or a first investment come first, ordered by the existing date and amount rules. Other active goals follow. Reached goals and loans covered by EMIs are folded away, except for an explicitly opened goal. Overdue loans stay visible. These are presentation groups, not changes to allocation priorities.
- Goal cards show full names, a date, a plain status and one actionable headline. Detailed targets and calculations stay inside the expanded goal. A soft accent panel with a subtle circular motif gives the page a distinctive next-step area while respecting every theme and accent.

- The monthly planner starts with one total monthly budget. One-time savings are optional under an expandable field. The saved plan shows the resulting monthly total and compact investment rows with the final amount to set. Each row expands for current amounts, increases and goal breakdowns. Goal breakdowns and existing investments are folded away. Strategy choices and the full goal breakdown live under Plan details and options, with no view tabs. It initially shows three changes with an explicit count and a way to show all. This is a shorter list, not a phased investment plan.
- Diversified remains the default. Simple is an unsaved strategy using one suitable non-gold holding per goal, combining the same holding across goals. It preserves goal ownership and never makes gold a sole holding. The chosen strategy also controls the goal-level confirmation form, so recording agrees with the preview. Switching strategies does not save anything.
- A goal's investments are holdings linked with a percent, so one holding can pay for several
  goals.
- A goal with nothing linked shows "How to save for it": holdings that suit its timeline, or a new
  kind of fund, opened as a prefilled form.
- The money plan takes "savings now" and "monthly to invest" and suggests amounts per goal. The
  default view is "SIPs to start", which names the user's own funds and when each goal's part can
  stop. "By goal" lists the amounts per goal.
- **Smart split** (owner asked for diversification): a goal's amount is spread over up to three of
  its suitable funds, one per kind, weighted by fit. Details in ARCHITECTURE.md.
- **ETFs count**, with ₹100 minimums, because they can be bought a unit at a time and sold any day
  (owner's point). Gold is capped at a fifth of a goal and kept out of liquid needs (emergency and
  bills funds) because its price can fall when the money is needed.
- **Bills fund**: covers known payments for the next 12 months. One-off payments are "One time"
  (`every_months = 0`), not monthly. The plan only asks for what's missing given the balance,
  never the full monthly need again.

## Credit: loans and cards

- **Oct 31: remove manual unbilled spending** (owner's request). There is no "Spent since your last bill" field. Milestone progress uses logged bills only, still excluding card-loan EMIs. Older unbilled values are retained in the database but are neither loaded for the UI nor counted. Progress updates when a statement is logged, not between statements.

- **Oct 31: loans tracked on their own** (owner's request). The Cards tab became **Credit**, with
  Loans then Cards. A loan has a type (home, personal, car, education, gold, loan on a credit card,
  other), amount withdrawn, EMI, rate, total EMIs, EMI day, what's owed now, and for card loans
  the card, bill day and payment day. **Mark paid** lowers what's owed straight away (owner chose
  this): the payment is stored with the previous figures, and only the latest payment can be
  undone, which restores them exactly. EMIs older than a week that weren't marked are assumed paid,
  as the schedule already does. Existing pay-off goals were converted to loans; a goal reads its
  linked loan, and saving the goal updates it. Card-loan EMIs are left out of milestone spend.

- **Oct 31:** each card's header leads with its first unpaid bill and how soon it's due
  (`dueLabel`: overdue/today in red, within 3 days in amber), with **Mark paid** on the header
  itself. The annual fee moved into the card's details.

- Bills come first on each card. Cards and bills are sorted for display: overdue, dated unpaid, undated unpaid, then paid. Old unpaid statements stay visible before newer paid ones. Missing due dates are never assumed overdue. Card names wrap, payment labels say Mark paid, and the advisor explanation is folded under Why this card. Calculations and explicit save steps stay the same.
- Milestones show "Counted from N bills". Eligible spend comes from logged statements in the milestone period, excluding card-loan EMIs.
- Card features can be read from a PDF or a description by AI, but every fact is shown for the user
  to confirm before it's saved.

## Statement import and value updates

- **Oct 31 (owner's request):** after reading a CAS the confirm step asks "Do these values look
  right?". Any update that fell 10% or more (and ₹1,000+) asks "Did you take money out?" and must
  be answered. Yes lowers the amount invested by the same share when the statement doesn't give
  one (`lib/withdrawal.ts`), so a withdrawal never shows as a loss. After saving, a "What changed"
  list (`lib/statement/insights.ts`, no AI) shows growth net of withdrawals, withdrawals, best and
  worst movers, SIP changes and new funds without a goal. Update values asks the same question
  when a value with a known amount invested falls that much.

## AI

- Portfolio reviews are a separate opt-in, also requiring AI to be enabled and current consent. Confirmed CAS imports trigger a full review. Holding and balance updates run basic checks; AI runs on first review or meaningful change. Changes are compared with the last successful AI review, so small changes accumulate: 10% total value, 5 percentage points in an asset class or holding, changed SIPs, holdings, goal status or flags.
- The app calculates portfolio facts and findings. AI receives only codes, fixed asset categories, rounded totals and check types, then prioritises existing findings. Its entire output is validated; it cannot invent numbers, products or findings. Failure falls back to app checks without affecting a successful holdings save. No personal names, identifiers or CAS documents are sent.
- Reviews run after the save response and are stored per user under RLS. A revision check stops an older job overwriting a newer one. Turning off reviews invalidates pending results. Failed and successful AI attempts count toward the review limit.
- Rebalancing currently flags concentration and near-term risk, favouring new contributions before sales. No age-based target or automatic trades. Target allocation needs user confirmation based on goals, cash needs and risk comfort, with age as supporting context. Same-category funds do not prove underlying overlap.

- Free models first; paid only as a fallback or tie-break, under a daily dollar cap and a per-user
  cap. The owner added credit to OpenRouter for this.
- Nothing personal goes to AI (see AGENTS.md rule 2). AI output never sets numbers on its own.
- On my mind has no AI (owner, 20 Dec 2026). Every note is text the owner typed, and much of it is
  personal, so rule 2 rules it out. It also has no reminders or nudges: the point is to put a
  thought down and stop carrying it. The only help is fixed: a want's price against a month of
  Personal.
- Wishlist's analysis is fixed sentences worked out by the app, not AI (owner asked for "a short
  analysis", 20 Dec 2026), for the same reason.
- Wishlist is a buying plan (owner, 26 Dec 2026), replacing the type cards and the earlier
  Ready to plan / Cooling off split. Its job: take wants out of your head and show the
  reality (can I afford it, should I buy it, what does it cost my progress, when is the right
  time). One firm set of rules, worked out in `lib/wish-plan.ts`, never AI:
  - **This month** is Personal left till the next salary: Personal minus card spends and UPI
    since the last salary (card bill payments left out, and UPI payments of exactly a Budget
    line's amount, which are that bill). Salary comes on **payday, the last working day of the
    month** (owner, 26 Dec 2026): the last day, moved back past Saturdays, Sundays and
    Maharashtra bank holidays (`lib/payday.ts`, from FIMMDA's lists; add each new year's).
    Once this month's salary is in (it can come early), the next is next month's payday; up
    to 3 days after a payday with no salary yet, it's due today. The month is counted from
    the salary in the bank emails, else from the last payday.
  - **One Wishlist pot**, not a pot per want: a "Wishlist pot" Budget line, marked Personal,
    with Personal lowered by the same amount so Save and invest doesn't move. The app suggests
    it from the usual Personal leftover (last 3 months, rounded down to ₹500); the owner saves
    it on a prefilled form. It grows by its amount at each salary after it starts (worked out,
    never saved on its own) and pays for wants one at a time in priority order, so each gets a
    month. Buying one out of order moves the rest later.
  - **Three sections by price** (owner, 26 Dec 2026): up to ₹5,000, one a salary month from
    Personal (once one is bought, the rest are next month's); ₹5,001 to ₹10,000 saved for from
    the pot; over ₹10,000 big buys. Fixed amounts, not a share of Personal.
  - **Big buys** (over ₹10,000) wait until the emergency fund is full.
    Money the emergency fund frees goes to the next goals, not to wants: the plan's "Your order
    of things" shows goals first, then wants. Big wants show four ways with their cost: wait,
    raise the pot, use savings (emergency fund months late), card EMI.
  - **Order:** Really want first, then wants added more than once (Add again), then not what past you regretted, then longest wanted, then
    cheapest. **Cooling off:** 2 days up to ₹5,000, 7 days up to half of Personal, else 30.
  - **Worth it?** is asked two weeks after buying (Rate it now before that), not at once.
- Wishlist advice comes from the owner's own rated buys, worked out by fixed rules (type,
  waiting time, price against Personal), never AI. It stays quiet until a pattern has 3 rated
  buys. It points a way; the owner still decides. Skipped wants are kept, not deleted, so
  history stays.

## Look and feel

- **26 Dec 2026, always keep:** a goal can be "always keep this much" (owner's Life happens pot).
  Budget asks only for what refills it to the target each month, never the target spread to a
  date. It comes right after the emergency fund.
- **26 Dec 2026, statements:** a card statement email adds the bill to the card on its own (owner,
  a third exception to confirm-before-save, after card spends and bank payments). One bill per
  card per month; a bill already there is left alone. The Gmail script asks Tracker which senders
  to read, so new ones need no copy-paste.
- **26 Dec 2026, loans:** a loan is one thing, with an optional Close it by date, not a loan
  plus a payoff goal. Loans live under What you owe on Goals only; Status shows only EMIs due
  (Debit) and counts loans in Overall unless a no-EMI loan is ticked off. The loan sheet keeps
  one main action on top and everything else in Edit loan.
  A loan with a Close it by date is paid from Budget: a row in Save and invest after the
  emergency fund, needing what closing by then takes a month. No date, no row (one rule, no
  switch). Loans with a date also show under Goals as Loans to close, to change the date there.
- **26 Dec 2026, Status pace:** the card's read on spending is judged on Personal only
  (Personal minus card and UPI spends since salary), never the bank. Overall stays the big
  number. Slow down shows only when, at the pace so far, Personal won't last till salary, not
  merely when spending runs ahead of the days, or when under ₹500 a day of Personal is left
  (owner, 26 Dec 2026). No chart.
- **25 Dec 2026, Status names and card faces:** the lists are **Debit** (to pay) and **Credit**
  (owed to you) again, the owner's own words. Credit has no Got it button: tap the row and
  Remove it once the money lands (it's marked done, as Got it did). A card face's big number is
  the outstanding, and the bill once one is generated, with the outstanding small under it.
- **25 Dec 2026, an open goal:** one row of figures (Saved, Needs a month, Your SIPs), the reach
  line, the holdings, then Change money and Edit goal side by side. Nothing repeats the closed
  row's short line.
- **25 Dec 2026, laptop:** no row or button stretches across the whole screen. Two columns that
  end close together, one left edge for every page, and nothing hidden behind tabs that fits in
  view. The phone design comes first and doesn't change for the laptop.

- **Oct 31:** Settings saves the theme and accent on tap (no Save look button); Delete account is
  folded. Ask's consent screen is two lines plus example questions, with the full "What's sent"
  list one tap away. Import has a tap-or-drop upload area and returns to Portfolio when opened
  from there. The separate "+ button" hint bubble is gone: each tab's guide covers it.
- "Match phone" theme was built and then dropped at the owner's request.

- Calm and simple: fewer boxes, more white space, motion on sheets and tabs (reduced-motion
  respected).
- 10 accent colours, light and dark themes, all contrast checked.
- Copy: friendly, short, no jargon, no em dashes.

## Later

- **Card statement analysis** (owner's idea, Oct 31): upload a card statement, get a breakdown, and
  for spends the app can't place (often UPI) ask the owner what they were, including "a friend
  will pay me back", which shouldn't count as spending. Not started.

- **Nov 3: compact home and consistent surfaces** (owner approved). Budget and plan share This month, with available and planned monthly totals labelled separately. Budget details are folded, and only two investment steps show initially. Status counts are filters, including covered and reached goals; filtering opens matching folded groups. Behind today describes the current position, while Covered by your plan describes the proposed change. The + action is docked in the centre of the bottom navigation. Native modal sheets contain keyboard focus and return it on closing. Checklist Undo lasts 10 seconds. Finance calculations and explicit save actions stay the same.

- **Nov 3: portfolio overview** (owner approved). Total and allocation share a card. Asset buttons filter holdings; search matches name and kind. Sort by value, name or simple percentage growth, with unknown growth after known losses. Portfolio shares continue to refer to the whole portfolio. Reviews remain folded in a compact row. Holding names use two lines, and + on Portfolio can add a holding. Record edit dates use holdings.updated_at in IST and never imply a market price date. settings.last_cas_import_at records successful imports with saved changes from this release onward. Historical import dates stay unknown; failed or skipped imports do not set it. Existing settings RLS protects the nullable field.

- **Nov 3: payments-first Credit** (owner approved). A due list combines unpaid statements and next EMIs by date; undated bills come last. Linked card-loan EMIs are informational reminders when statements are missing, never a second payable amount alongside unpaid card bills. Recording an EMI still updates its loan balance separately. All/Loans/Cards filters retain open state. Closed loans, paid bill history, completed milestones, calculation explanations and card suggestions are folded away. Bill entry always shows due date and never assumes older bills are paid. Mark paid has page-level confirmation and 10-second Undo; paid labels are read-only and can be changed through Edit bill. Loan forms fold original borrowing and closure charges. Loan balances and elapsed EMI counts remain schedule estimates, with recorded payments listed separately. No finance calculation or automatic payment is introduced.

- **Nov 3: current-month due list** (owner correction). Payments due stops at the end of the current IST month. Overdue and undated existing bills remain visible. Future card bills and next-month EMIs stay in their own card or loan, keeping their dates and payment actions intact. The cutoff uses the injected today, including December to January.

## Speed

- **Nov 6:** pages load all of the signed-in person's rows with one call to `app_snapshot()`
  (security invoker, so RLS applies), cached per request and shared by layout and page. Before,
  the Goals page made ~13 REST calls and Portfolio/Settings waited on sequential batches; the
  small database slowed each to 70-250 ms under that burst. Add new page data to the snapshot
  rather than a new query.

- **Nov 16: Roadmap (D)** (owner asked): `/goals/roadmap` shows the plan as steps from "You are
  here": first salary and "savings goals restart" when between jobs, bills months over ₹5,000 (or
  short) for the next year, loans paid off at their EMI end date or closed early by a goal's date,
  and each savings goal at its date (undated ones at the end). Green on plan, grey on hold, amber
  needs you; reached goals and closed loans fold into Done so far. Built from existing data by
  `lib/roadmap.ts`; nothing is stored.
- **Nov 16: between jobs, covered till salary, your order** (owner chose A, B, C from a review
  focused on anxiety). Salary dates (`profiles.salary_best` / `salary_worst`) turn on "between
  jobs": savings goals that need money show "On hold till salary" (muted), not Behind, and the
  Next step card is quiet; bills funds and loans keep their real state (`onHold` in
  `lib/goal-status.ts`). "Covered till salary" (`lib/runway.ts`, card on Goals,
  `/goals/runway`) compares liquid money (savings, FDs, liquid funds, goal-linked ones included)
  with everything due till each salary date: EMIs from loans, living costs from the budget
  (pro-rated by day), bills-fund payments, and your own items (`runway_items`: card dues, money
  owed to you). A bills-fund line that looks like an EMI or living costs already counted isn't
  counted twice; `profiles.runway_choices` remembers when you say otherwise. The weekly amount is
  living costs per week, trimmed only when short. Money owed to you is shown apart until
  received. Your order (`goals.plan_rank`, `/goals/order`) replaces the app's plan rules
  (emergency floor, the long-term fifth, time groups): each goal gets what it needs to be on time,
  top first; an undated goal is built over 24 months; bills funds stay first. Must have / Nice to
  have still applies when no order is set.
- **Nov 12: playbook gaps filled** (owner chose from the App Starter Playbook review):
  error boundaries (`app/error.tsx`, `app/(app)/error.tsx`, `app/global-error.tsx`) with Try
  again; a small service worker (`public/sw.js`) that caches only built files and serves
  `offline.html` when there's no connection (pages and data are never cached); a searchable Help
  page from `lib/help.ts`; a What's new archive at `/whats-new`; a spotlight tour
  (`lib/tour.ts`, `components/tour.tsx`) started from Settings, and "Show me around" in What's new
  for items with `show`; Back that returns to the exact previous screen (in-app history in
  sessionStorage, else the parent page); drafts for new goals and loans in localStorage with
  Restore or Discard; a shared toast (`components/ui/toast.tsx`) used for Mark paid with Undo; a
  GitHub Action for lint, types, unit and Python tests; a test that fails on em dashes; and
  docs/STATUS.md and docs/SETUP.md. Not chosen: export, soft delete, feedback form, /demo,
  analytics. The tour isn't shown automatically, since first-visit guides already greet new users.
  The owner approved the "Help, a tour and a safer app" What's new wording on 12 Nov.
- **Nov 8: Net worth page** (owner asked): the Portfolio card shows today's figures only (no
  chart, so nothing to tap by mistake) and links to `/portfolio/net-worth`: three `TrendChart`s
  (net worth, what you own, what you owe), each scaled to its own range, then own by asset class
  and owe by loan with repaid progress.
- **Nov 8: Home removed, card bills log-only** (owner asked; supersedes the Nov 6 to 8 Home
  entries below). Goals is the start page again, `/overview` redirects to it, and + is back in
  the centre of the bottom bar (Goals, Portfolio, +, Credit, Ask). Net worth sits at the top of
  Portfolio and is holdings minus loans: card statements are logged (month and amount) only to
  count toward milestones, never as money owed, because counting them inflated debt and the bank
  balance that pays them isn't tracked. New bills save as settled with no due date; the old
  `due_date`/`paid` columns stay but nothing reads them. Credit lists Cards, then Loans; there's
  no separate Payments due list (each loan shows its next EMI with Mark paid). The net worth
  trigger on `card_bills` was dropped and history corrected.
- **Nov 8: Due this month on Home** (owner chose ideas 1 to 3): card bills and EMIs overdue or
  due this month (`creditPayments`, linked card EMIs left out) against liquid savings
  (`isLiquid`: savings, FDs, liquid and overnight funds, goal-linked ones included), and how many
  months the rest lasts at budget costs + EMIs (`cashCheck` in `lib/home-summary.ts`). Bills-fund
  payments aren't added, since their funds already hold the money. Each payment has Mark paid
  (same confirm and Undo as Credit). It replaces "Payments coming up".
- **Nov 8: Home is the default tab** (owner asked). Old routes redirect to `/overview`, and a
  fresh launch of an installed app that opens on `/goals` (its remembered start URL) moves to
  Home once per launch. Tapping the Goals tab is never redirected.
- **Nov 7: Home fixes** (owner asked): the net worth chart picks a day only on a tap (not when a
  scroll starts), with Back to today; a flat history shows a note, not a line. Next step sits under
  net worth. One card tile (bills to pay, or the statement total when all paid). The budget tile
  shows only once there's income (Next step asks for it otherwise). Goal progress skips loans and
  uses Goals' "Behind today". + slides away while scrolling down.
- **Nov 6: Home overview** (owner approved). /overview is the new landing page and PWA start URL. /home remains a legacy redirect, now to /overview. The logo, completed sign-in and privacy acceptance open Home. Bottom navigation has Home, Goals, Portfolio, Credit and Ask. + is fixed above the bottom-right corner on the main pages and stays visible while scrolling; page-end padding leaves room to reach the last items. Net worth and its recorded history move from Portfolio to Home, keeping the investments-minus-loans definition and showing card bills separately. This month shows budget free-to-invest after existing costs, EMIs and SIPs; current SIPs; the latest logged statement month with card coverage; and unpaid card bills. No statements is an unknown, never zero live spending. No future statement month is used as the latest month. Payments preview reuses the current-month cutoff and linked-EMI handling from Credit, with payment actions kept there. Home previews three active goals and hosts the dismissible Next step. Goals keeps progress, plan links and the explicit plan form. The existing cached snapshot loaders and history provide the data; no schema or user data mutation is needed to show Home.

- **Nov 16: card milestones visible** (owner asked). Every card shows all of its milestone progress without expanding. Reached milestones stay visible below unfinished ones within the card. Cards with at least one milestone and every milestone achieved move to the bottom, with stable order within each group. A mixed card stays active, and an expired unmet milestone is never labelled reached. States use today's period, so reset milestones move back up. Statements, card management and calculation explanations remain expandable. Legacy statement payment flags do not affect this ordering.

- **Nov 16: simpler milestone copy** (owner correction). Annual fee waiver describes the target, never a promise that the bank has waived the fee. Point rewards use grouped numbers such as 10,000. Rows show the target name, amount left out of the target, one neutral progress bar and deadline; green and Target reached mark completed spend targets. Eligible spend and the required monthly pace stay under How this is counted. Formatting is presentation-only and does not rewrite saved reward descriptions.

- **Nov 16: monthly updates** (owner approved). One compact Updates due section on Goals, with a count, one action and tomorrow snooze stored in settings. Configured card statement day determines the latest generated statement month, clamped at month end. No guessed statement dates or card payment tracking. Loan updates start on the 2nd and CAS on the 5th, carrying forward until saved. Payment flags and old one-off payment records belong to removed flows and do not trigger nudges. Missing information never means a missed payment. Loan balances remain schedule estimates until the user explicitly confirms a lender balance, then the balance stays fixed until the next manual update. Future repayment projections remain estimates. No existing balances are silently reclassified as confirmed.
- **Nov 16: CAS review parity**. Review shows cost changes independently from current values, including proportional cost reductions on an explicitly confirmed withdrawal when CAS cost is missing. Existing cost is otherwise preserved. An unchanged import can still be confirmed as a refresh.

- **Nov 17: personal Radar foundation** (owner requested and chose INDmoney). Radar is an owner-only research watchlist, separate from holdings. A dedicated entitlement, server checks and RLS enforce access, not just a hidden tab. User-selected outside instruments are allowed for Radar research; the planner's category/own-holdings rules remain. The owner gets five tabs and a floating QuickAdd so the mobile bar stays readable. INDmoney's token lives server-side in Vercel and the adapter only calls instrument and daily-price GET endpoints. Live scoring remains Insufficient Data until calendar, adjustment, fundamental and ETF requirements are verified. Saved thresholds do not enable monitoring or Telegram; those and backtesting remain future PRD work.

- **Nov 17: price rules alongside research** (owner asked for Buy/Hold/Sell). Rule labels express explicit saved entry/exit triggers and carry the closing-session date. They do not replace or imply completion of balanced research scoring. No automatic opt-in, position inference or automatic orders. Sell requires confirmed ownership and an exit threshold; Hold means an existing exit rule did not fire. ETF entries have independent NAV/spread guards, and quote timestamps are never invented from request time. Official AMFI NAV uses exact ISIN matching, with no name fallback. Corporate-action-dependent drawdown triggers remain paused.

- **Nov 17: Gold paper implementation** (owner asked to start the missing research). A first deterministic Gold model and a cash-flow/cost-aware historical replay harness are implemented for testing. Proposed guardrails are explicit and are not validated score weights. Paper candidates do not become live Buy calls. Missing sources and unfinished model/validation work are labelled separately; another refresh cannot complete development. No new paid provider is selected and no credentials are requested in chat. Hold and exit decisions still need portfolio context.

- **Nov 17: historical NAV data path** (owner asked to proceed with the next milestone). MFapi is a free secondary history source, anchored to official AMFI scheme code, exact ISIN and latest same-session NAV. It receives only public scheme code and dates, never the broker token or user details. History is attempted only on explicit refresh and lives in the immutable snapshot. Its unknown publication times and adjustments do not pass model gates. Benchmark, adjusted-history and dated-depth coverage remain blockers; the existence of a public page is not verification of an API.

- **Nov 17: actual market-data diagnostics** (owner shared live history and asked to proceed). Compare dates, not counts or row positions, without filling NAV gaps. Keep existing snapshots unchanged. New depth reads use the dedicated market endpoint and preserve safe failure categories, so empty books, access failures and source errors are distinguishable. No timestamp or adjustment proof is inferred from a successful request. The selected Gold ETF's published policy identifies MCX as the designated polled-price source; do not substitute another exchange or a futures series without matching methodology.

- **Nov 17: stock and ETF scope** (owner explicitly asked). Shared source checks cover individual stocks and ETFs, with separate model eligibility. Stocks collect depth without a NAV request. ETFs outside current Gold/index support retain available ETF data and a model-unavailable label; they never use stock or Gold assumptions by default. The legacy watchlist type constraint remains unchanged, while derived instrument kind and explicit other_etf analysis inputs govern actual source/model routing. A legacy equity tag cannot bypass manual ETF entry guards. Full stock, index and other-ETF recommendations still require distinct verified data and models.

- **Nov 17: optional stock report source** (owner asked to continue source work). Prepare IndianAPI's starter-tier report connection as a supplemental source, not a replacement for INDstocks market data. A separate server-only key is required and no paid plan is purchased. Match the exact current NSE ticker; map a BSE instrument only by an unambiguous same-ISIN counterpart. Retain partial successes, cap each collection at four source reads and reuse successful/partial collections for 24 hours with their original timestamp. Unknown publication dates, ISIN verification, currency/units and consolidation basis remain explicit blockers. Do not copy analyst recommendations or treat reports as validated stock valuations.

- **Nov 18: experimental insight alongside gated research** (owner chose the faster route over the full validation standard). Each Radar item shows an "Experimental insight" lean (Buy candidate, Watch, Wait for unowned; Add on dips, Hold, Review selling for owned) from transparent signals: price vs 200-day average, 50 vs 200-day average, RSI(14), position in the one-year range, close vs same-session NAV for funds, and the paper stock score when its inputs are complete. Every reason is listed, the card says it isn't a tested model or investment advice, and the gated automatic research result (still Research not ready) is unchanged beneath it. The price-alert form suggests buy, take-profit and exit levels from the instrument's own year of prices; nothing is saved until the owner picks a level and presses Save. Code: `lib/radar/insight.ts`.

- **Nov 18: reliability of experimental Radar and CAS units.** Experimental signals still require the latest completed session on the verified exchange calendar. Outdated prices remain visible with dates but cannot trigger actionable insights, levels, dip quantities or reached prompts. Date checks update when returning to the app and across the IST day boundary. Explicit fully redeemed fund entries in CAS are offered only against an existing exact-ISIN holding and require the normal review/confirmation. Never add an unheld closed fund or clear an active aggregate position because one folio is closed.

## Money philosophy for the app (owner, 19 Dec 2026)

Decide once, then live. The Budget sets the rules once a month (fixed, save and invest,
Personal); in between, the app is information, not a verdict. Guardrails are only the hard lines:
never miss a due date or EMI, saving comes first, the emergency fund is not for wants, and spend
within Personal. Screens show less, not more: one clear number where possible (Status shows
one big number, everything else small; since 20 Dec 2026 that number is "could you clear every
card today"). A "Safe to spend" headline was tried and reverted the same
day.
