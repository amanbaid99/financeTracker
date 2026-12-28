// Sign-in and goal tracking happy path against the LOCAL Supabase stack.
// Signs in with the real email code read from the local mail catcher (Mailpit).
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";

const SUPABASE_URL = process.env.SUPABASE_URL ?? "http://127.0.0.1:54321";
const SECRET = process.env.SUPABASE_SECRET_KEY!;
const MAILPIT = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";
const email = `e2e-${Date.now()}@example.test`;

async function emailText(to: string): Promise<string> {
  for (let i = 0; i < 30; i++) {
    const res = await fetch(
      `${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${to}`)}`,
    );
    const json = (await res.json()) as { messages?: { ID: string }[] };
    const id = json.messages?.[0]?.ID;
    if (id) {
      const msg = (await (
        await fetch(`${MAILPIT}/api/v1/message/${id}`)
      ).json()) as { Text: string; HTML: string };
      return msg.Text + msg.HTML;
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("No sign-in email arrived");
}

async function signInCode(to: string): Promise<string> {
  const code = (await emailText(to)).match(/\b(\d{6,10})\b/)?.[1];
  if (!code) throw new Error("No code in the sign-in email");
  return code;
}

test.beforeAll(async () => {
  const admin = createClient(SUPABASE_URL, SECRET, {
    auth: { persistSession: false },
  });
  const { error } = await admin.from("allowed_emails").insert({ email });
  if (error) throw error;
});

test("invite-only sign in and goal tracking", async ({ page }) => {
  // The bottom tab bar. There's no + menu (removed 14 Dec 2026): each page
  // has its own buttons, and these open the same pages.
  const tab = (name: string) =>
    page.getByRole("navigation", { name: "Main" }).getByRole("link", { name });
  const quick = async (name: "New goal" | "Import statement") => {
    await page.goto(name === "New goal" ? "/goals/new" : "/import");
  };
  // A save refreshes the page and tidies its URL; that can cancel the next
  // page load, so try again once when it does.
  const go = async (url: string) => {
    try {
      await page.goto(url);
    } catch (e) {
      if (!String(e).includes("ERR_ABORTED")) throw e;
      await page.goto(url);
    }
  };
  const addHolding = async (fill: () => Promise<void>) => {
    await go("/goals");
    await page.waitForLoadState("networkidle");
    await page
      .getByRole("button", { name: "Add an investment or saving" })
      .click();
    await expect(page.getByRole("dialog").getByLabel("Type")).toBeVisible();
    await fill();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Add investment" })
      .click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    // Let the refresh after saving finish before moving on.
    await page.waitForLoadState("networkidle");
  };
  // Home Screen app: manifest and icons are public, and the login page links them.
  const manifest = await page.request.get("/manifest.webmanifest");
  expect(manifest.ok()).toBe(true);
  const manifestData = await manifest.json();
  expect(manifestData.icons.length).toBeGreaterThan(0);
  expect(manifestData.start_url).toBe("/cards");
  expect((await page.request.get("/icon-192.png")).ok()).toBe(true);

  // Not invited: friendly error.
  await page.goto("/login");
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveCount(1);
  await expect(page.locator('link[rel="manifest"]')).toHaveCount(1);
  await expect(page.getByText("Use Tracker like an app")).toBeVisible();
  await page.getByRole("checkbox", { name: /privacy policy/ }).check();
  await page
    .getByLabel("Email", { exact: true })
    .fill(`nobody-${Date.now()}@example.test`);
  await page.getByRole("button", { name: "Email me a sign-in code" }).click();
  await expect(page.getByText("isn't on the invite list")).toBeVisible();

  // Invited: wrong code is rejected, right code signs in.
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByRole("button", { name: "Email me a sign-in code" }).click();
  await expect(page.getByText("Check your inbox")).toBeVisible();
  const code = await signInCode(email);
  await page
    .getByLabel("Code from the email", { exact: true })
    .fill(code === "000000" ? "111111" : "000000");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByText("wrong or has expired")).toBeVisible();
  await page.getByLabel("Code from the email", { exact: true }).fill(code);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/cards$/);
  // No first-visit guides or tour: it's a personal app.
  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Goals", exact: true })
    .click();
  await expect(
    page.getByRole("navigation", { name: "Main" }).getByRole("link"),
  ).toHaveCount(4);
  // Status, Goals, Budget and Wishlist: Net worth joined Goals (14 Dec 2026).
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Guide:/ })).toHaveCount(0);
  // Ask is hidden from the header; it lives in Settings.
  await expect(
    page.getByRole("link", { name: "Ask", exact: true }),
  ).toHaveCount(0);
  // No + button: each page has its own buttons.
  await expect(page.getByRole("button", { name: "Add or update" })).toHaveCount(
    0,
  );
  await expect(page.getByText("What are you saving for?")).toBeVisible();
  // Old Home aliases open Cards; other legacy pages still open Goals.
  for (const old of [
    "/dashboard",
    "/month",
    "/holdings/new",
    "/budget/build",
    "/update",
    "/overview",
  ]) {
    await page.goto(old);
    await expect(page).toHaveURL(
      ["/dashboard", "/overview"].includes(old) ? /\/cards$/ : /\/goals$/,
    );
  }
  // The session is stored in long-lived, server-set cookies (not capped at 7 days).
  const authCookies = (await page.context().cookies()).filter((c) =>
    c.name.includes("auth-token"),
  );
  expect(authCookies.length).toBeGreaterThan(0);
  for (const c of authCookies)
    expect(c.expires * 1000 - Date.now()).toBeGreaterThan(300 * 86_400_000);

  // Empty state, then a first goal picked by type.
  await page.goto("/goals");
  await expect(page.getByText("What are you saving for?")).toBeVisible();
  await page.getByRole("link", { name: "Add your first goal" }).click();
  await expect(page).toHaveURL(/\/goals\/new$/);
  await expect(page.getByText("What are you working toward?")).toBeVisible();
  await page.screenshot({
    path: "test-results/goal-types-375.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: /^House/ }).click();
  await expect(page.getByLabel("Name")).toHaveValue("House");
  await page.getByLabel("How much do you need?").fill("2000000");
  // Exactly five years out, so the plan suggests an equity index fund.
  const inFiveYears = new Date(Date.now() + 5.5 * 3_600_000);
  inFiveYears.setUTCFullYear(inFiveYears.getUTCFullYear() + 5);
  await page
    .getByLabel("By when?")
    .fill(inFiveYears.toISOString().slice(0, 10));
  // Growth with prices is one line with Change (owner, 26 Dec 2026).
  await expect(page.getByText(/Grows 6% a year with prices/)).toBeVisible();
  await page.screenshot({ path: "test-results/goal-form-375.png" });
  await page
    .getByRole("button", { name: "Change how the target grows with prices" })
    .click();
  await page.getByLabel(/grow the target with inflation/).uncheck();
  await page.getByRole("button", { name: "Create goal" }).click();
  // Back on the list with the new goal expanded.
  await expect(page).toHaveURL(/\/goals\?open=/);
  const houseId = new URL(page.url()).searchParams.get("open")!;
  await expect(page.getByRole("button", { name: /^House/ })).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  // Goal details stay focused on actual investments; planning lives in SIP planning.
  await expect(page.getByText("How to save for it")).toHaveCount(0);
  // A goal picks from what you hold. New investments are added under What you own.
  await expect(
    page.getByRole("button", { name: "Add investment" }),
  ).toHaveCount(0);
  await addHolding(async () => {
    await page.getByLabel("Fund category").selectOption("flexi_cap");
    await page.getByLabel("Nickname (optional)").fill("Index SIP");
    await page.getByLabel("Value today").fill("0");
    await page.getByLabel("Value today").click();
    await page.getByLabel("Value today").press("Backspace");
    await expect(page.getByLabel("Value today")).toHaveValue("");
    await page.getByLabel("Value today").pressSequentially("300000");
    await expect(page.getByLabel("Value today")).toHaveValue("3,00,000");
    await page.getByLabel("Monthly SIP").fill("10000");
    await page.getByText(/^More options/).click();
    await expect(page.getByLabel("Expected return, % a year")).toHaveAttribute(
      "placeholder",
      "11.5",
    );
  });
  await addHolding(async () => {
    await page.getByLabel("Type").selectOption("fd");
    await page.getByLabel("Nickname (optional)").fill("Bank FD");
    await page.getByLabel("Value today").fill("100000");
  });
  // With nothing picked, the app links money that suits a 5-year goal:
  // the equity fund, not the FD.
  await go("/goals");
  const house = page.getByRole("button", { name: /^House/ });
  await expect(house).toContainText("₹3L of ₹20L");
  await house.click();
  await expect(
    page.getByRole("heading", { name: "Paid from, the app's pick" }),
  ).toBeVisible();
  // Change what pays for it: each one goes wholly to the goal.
  await page
    .getByRole("button", { name: "Change what pays for House" })
    .click();
  const choose = page.getByRole("dialog", { name: "Money for House" });
  await choose.getByRole("checkbox", { name: /Index SIP/ }).check();
  await choose.getByRole("checkbox", { name: /Bank FD/ }).check();
  await choose.getByRole("button", { name: "Save", exact: true }).click();
  await expect(choose).toHaveCount(0);
  await expect(house).toContainText("₹4L of ₹20L");
  await expect(
    page.getByRole("heading", { name: "Paid from", exact: true }),
  ).toBeVisible();
  // The closed card says it in one short line; the full working is inside.
  await expect(house).toContainText("₹7,500 a month short");
  await expect(house).not.toContainText(/At ₹10,000 a month/);
  await expect(
    page.getByText(/At ₹10,000 a month, you reach it by/),
  ).toBeVisible();
  await page.screenshot({
    path: "test-results/goal-house-375.png",
    fullPage: true,
  });

  // Loans aren't goals (owner, 26 Dec 2026): New goal points to What you
  // owe, and a loan carries its own Close it by date.
  await quick("New goal");
  await expect(
    page.getByRole("button", { name: /^Pay off a loan/ }),
  ).toHaveCount(0);
  await expect(
    page.getByText(/Paying off a loan\? Add it under What you owe/),
  ).toBeVisible();
  await go("/goals");
  await page.getByRole("button", { name: "Add a loan" }).click();
  const loanSheet = page.getByRole("dialog", { name: "Add a loan" });
  await loanSheet.getByLabel("Name").fill("Close my loan");
  await loanSheet.getByLabel("Left to pay").fill("1000000");
  await loanSheet.getByLabel("EMI amount").fill("12668");
  await loanSheet.getByLabel("EMI date").fill("5");
  await loanSheet.getByText("More details (optional)").click();
  await loanSheet.getByLabel("Interest %").fill("9");
  const closeBy = new Date();
  closeBy.setFullYear(closeBy.getFullYear() + 3);
  await loanSheet
    .getByLabel("Close it by")
    .fill(closeBy.toISOString().slice(0, 10));
  await loanSheet.getByRole("button", { name: "Add loan" }).click();
  await expect(loanSheet).toHaveCount(0);
  const closeLoan = page
    .getByRole("region", { name: "What you owe" })
    .getByRole("button", { name: "Manage Close my loan" });
  await expect(closeLoan).toContainText(/a month to close it by/);
  // One place for loans (owner, 28 Dec 2026): no Loans to close copy.
  await expect(
    page.getByRole("region", { name: "Loans to close" }),
  ).toHaveCount(0);
  // Its sheet: what's left, the EMI, what closing by the date takes, the
  // EMI to mark paid, and Edit loan for the rest.
  await closeLoan.click();
  const loanSummary = page.getByRole("region", {
    name: "Close my loan summary",
  });
  await expect(loanSummary).toContainText("₹10,00,000 left to pay");
  await expect(loanSummary).toContainText("0% repaid");
  await expect(loanSummary).toContainText(/EMI ₹12,668 on the 5th/);
  await expect(loanSummary).toContainText(
    /₹[\d,]+ a month to close it by \w{3} \d{4}/,
  );
  await page.screenshot({
    path: "test-results/goal-loan-375.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Close", exact: true }).click();
  let o = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(o, "/goals with a loan overflows at 375px").toBeLessThanOrEqual(0);

  // Update the fund from its goal; the goal follows.
  await page.goto("/goals?open=" + houseId);
  await page.getByRole("button", { name: "Edit Index SIP in House" }).click();
  await page.getByLabel("Value today").fill("400000");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.goto("/goals");
  await expect(page.getByRole("button", { name: /^House/ })).toContainText(
    "₹5L of ₹20L",
  );
  await page.getByRole("button", { name: /^House/ }).click();

  // Turn on inflation for the House goal.
  await page.getByRole("button", { name: "Edit goal", exact: true }).click();
  await expect(
    page.getByText(/Stays as typed, no growth with prices/),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Change how the target grows with prices" })
    .click();
  await page.getByLabel(/grow the target with inflation/).check();
  await page.getByRole("button", { name: "Save goal" }).click();
  await expect(page.getByText(/grown at 6% a year/)).toHaveCount(0);

  // Update amounts for everything in one go.
  await page.getByRole("button", { name: "Update values" }).click();
  await expect(
    page.getByText(/Type in what each investment is worth today/),
  ).toBeVisible();
  await page.getByLabel("Bank FD value today").fill("120000");
  await expect(page.getByText("Was ₹1,00,000")).toBeVisible();
  await page.screenshot({ path: "test-results/update-375.png" });
  await page.getByRole("button", { name: "Save 1 change" }).click();
  await expect(page.getByText("Was ₹1,00,000")).toHaveCount(0);
  await page.getByRole("button", { name: /^House/ }).click();
  await expect(page.getByRole("button", { name: /^House/ })).toHaveAttribute(
    "aria-expanded",
    "false",
  );
  o = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(o, "/goals overflows at 375px").toBeLessThanOrEqual(0);
  await page.screenshot({ path: "test-results/goals-375.png", fullPage: true });
  await expect(page.getByText(/not linked to a goal/)).toHaveCount(0);

  // SIPs live on Budget now: old planner links land there.
  await page.goto("/goals?do=plan");
  await expect(page).toHaveURL(/\/goals\/budget/);
  await page.goto("/goals/sip");
  await expect(page).toHaveURL(/\/goals\/budget/);
  await addHolding(async () => {
    await page.getByLabel("Fund category").selectOption("equity_index");
    await page.getByLabel("Nickname (optional)").fill("Planned index fund");
    await page.getByLabel("Value today").fill("280000");
    await page.getByLabel("Monthly SIP").fill("16000");
  });
  // Coverage is a goal detail, not a separate approval inbox.
  await go("/goals");
  await expect(page.getByRole("region", { name: "Suggestions" })).toHaveCount(
    0,
  );
  // Extra money: split in the Goals order, nothing saved.
  // It lives on Status; old Goals and Budget links forward there.
  await page.goto("/goals?do=extra");
  await expect(page).toHaveURL(/\/cards\?do=extra/);
  const extra = page.getByRole("dialog", { name: "I have extra money" });
  await extra.getByLabel("How much?").fill("50000");
  await expect(
    extra
      .getByRole("list", { name: "Where it goes" })
      .or(extra.getByRole("group", { name: "Keep in the bank" }))
      .or(
        extra.getByText(
          /^Your goals don't need a one-time amount right now\.$/,
        ),
      )
      .first(),
  ).toBeVisible();
  // Monthly money skips the bank: it goes to goals as SIPs.
  await extra.getByRole("button", { name: "Every month" }).click();
  await expect(
    extra.getByRole("group", { name: "Keep in the bank" }),
  ).toHaveCount(0);
  await extra.getByRole("button", { name: "One time" }).click();
  await extra.getByRole("button", { name: "Every month" }).click();
  await expect(
    extra.getByRole("button", { name: "Every month" }),
  ).toHaveAttribute("aria-pressed", "true");
  await extra.getByRole("button", { name: "Close", exact: true }).click();

  // Bills fund: one liquid fund for known payments.
  const inMonths = (n: number) => {
    const d = new Date();
    d.setMonth(d.getMonth() + n);
    d.setDate(10);
    return d.toISOString().slice(0, 10);
  };
  await quick("New goal");
  await page.getByRole("button", { name: /^Bills fund/ }).click();
  await expect(page.getByLabel("Name")).toHaveValue("Bills fund");
  await page.getByRole("button", { name: "+ Health insurance" }).click();
  await page.getByLabel("Health insurance amount").fill("24000");
  await page.getByLabel("Health insurance next due").fill(inMonths(4));
  await page.getByRole("button", { name: "+ Gym" }).click();
  await page.getByLabel("Gym amount").fill("12000");
  await page.getByLabel("Gym how often").selectOption("6");
  await page.getByLabel("Gym next due").fill(inMonths(1));
  await page.screenshot({
    path: "test-results/bills-form-375.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Create goal" }).click();
  await expect(
    page.getByRole("button", { name: /^Bills fund/ }),
  ).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByText("Needs today")).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "Upcoming payments" }),
  ).toBeVisible();
  // Safe money only: the equity funds don't go to a bills fund.
  const billsCard = page.getByRole("button", { name: /^Bills fund/ });
  await expect(billsCard).toContainText("0%");

  // Add a liquid fund and the app picks it for the bills fund.
  await addHolding(async () => {
    await page.getByLabel("Fund category").selectOption("liquid_fund");
    await page.getByLabel("Nickname (optional)").fill("Bills liquid fund");
    await page.getByLabel("Value today").fill("30000");
    await page.getByLabel("Monthly SIP").fill("5000");
  });
  await go("/goals");
  // Reached goals move to their own group, closed until you open it.
  await page.getByRole("button", { name: /^Reached/ }).click();
  await billsCard.click();
  await expect(billsCard).toContainText("100%");
  await expect(
    page.getByRole("list").filter({ has: billsCard }),
  ).toHaveAttribute("id", "goals-reached-list");
  await expect(billsCard).toContainText(/Next: Gym, \d+ \w{3}/);
  await expect(
    page.getByRole("region", { name: "Bills fund money" }),
  ).toContainText("Bills liquid fund");
  o = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(o, "bills fund overflows at 375px").toBeLessThanOrEqual(0);
  await page.screenshot({
    path: "test-results/bills-fund-375.png",
    fullPage: true,
  });

  // Home is off: /today opens Cards.
  await page.goto("/today");
  await expect(page).toHaveURL(/\/cards$/);
  await page.goto("/goals");

  // Import a CAS statement: bad files are refused with a plain reason.
  const PP = "Parag Parikh Flexi Cap Fund - Direct Plan Growth";
  const LIQ = "Edelweiss Liquid Fund - Direct Growth";
  const MYST = "Quant Mystery Opportunities Fund - Direct Growth";
  // Goals: Update by What you own offers importing a statement.
  await go("/goals");
  await page.getByRole("button", { name: "Update values" }).click();
  await page.getByRole("link", { name: "import a statement" }).click();
  await expect(page).toHaveURL(/\/import$/);
  await page.getByRole("button", { name: "How to get your statement" }).click();
  await expect(
    page.getByRole("heading", { name: "Getting your CAS" }),
  ).toBeVisible();
  await expect(page.getByText(/camsonline\.com/)).toBeVisible();
  await page.getByRole("tab", { name: "Stocks & demat" }).click();
  await expect(page.getByText(/cdslindia\.com/)).toBeVisible();
  await page.screenshot({ path: "test-results/cas-guide-375.png" });
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Import a statement" }),
  ).toBeVisible();
  await page.getByLabel("Statement PDF").setInputFiles({
    name: "notes.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("hello"),
  });
  await page.getByRole("button", { name: /Read statement/ }).click();
  await expect(page.getByText(/^This isn't a PDF\./)).toBeVisible();
  await page
    .getByLabel("Statement PDF")
    .setInputFiles("tests/e2e/fixtures/locked.pdf");
  await page.getByLabel("PDF password").fill("wrong");
  await page.getByRole("button", { name: /Read statement/ }).click();
  await expect(
    page.getByText("That password didn't open the statement."),
  ).toBeVisible();

  // The test statement: review, answer the questions, save.
  await page.getByLabel("PDF password").fill("fixture");
  await page.getByRole("button", { name: /Read statement/ }).click();
  await expect(page.getByText("CAMS statement · 30 Sep 2026")).toBeVisible();
  await expect(
    page.getByText(/^4 holdings read\. Every value checks out/),
  ).toBeVisible();
  await expect(page.getByText("What kind of fund is this?")).toBeVisible();
  await expect(page.getByLabel(`${MYST}: kind of fund`)).toHaveValue("");
  // Can't move on until every question is answered.
  await expect(
    page.getByRole("button", { name: "Answer 1 question to continue" }),
  ).toBeDisabled();
  await expect(page.getByLabel(`${PP}: kind of fund`)).toHaveValue("flexi_cap");
  await expect(page.getByLabel(`${LIQ}: monthly SIP`)).toHaveValue("5,000");
  await page
    .getByLabel(`${PP}: this is`)
    .selectOption({ label: "Update “Index SIP”" });
  await page
    .getByLabel(`${LIQ}: this is`)
    .selectOption({ label: "Update “Bills liquid fund”" });
  await page.getByLabel(`${MYST}: kind of fund`).selectOption("flexi_cap");
  await expect(page.getByLabel(`${MYST}: goal`)).toHaveCount(0);
  await page.getByLabel("Stocks in demat: this is").selectOption("skip");
  // Answered questions clear, and a fund picked by hand shows its old value.
  await expect(page.getByText("What kind of fund is this?")).toHaveCount(0);
  await expect(page.getByText(/needs? a quick check/)).toHaveCount(0);
  await expect(page.getByText("was ₹4,00,000")).toBeVisible();
  o = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(o, "/import overflows at 375px").toBeLessThanOrEqual(0);
  await page.screenshot({
    path: "test-results/import-review-375.png",
    fullPage: true,
  });
  // Nothing is saved until the changes are confirmed.
  await page.getByRole("button", { name: /Review changes/ }).click();
  await expect(page.getByText("Do these values look right?")).toBeVisible();
  await expect(page.getByRole("region", { name: "Will update" })).toContainText(
    "Index SIP",
  );
  await expect(page.getByRole("region", { name: "Will update" })).toContainText(
    "Current amount ₹4,00,000 → ₹4,20,000",
  );
  await expect(page.getByRole("region", { name: "Will add" })).toContainText(
    MYST,
  );
  await expect(page.getByRole("region", { name: "Will skip" })).toContainText(
    "Stocks in demat",
  );
  await page.screenshot({
    path: "test-results/import-confirm-375.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Go back" }).click();
  await expect(page.getByLabel(`${MYST}: kind of fund`)).toHaveValue(
    "flexi_cap",
  );
  await page.getByRole("button", { name: /Review changes/ }).click();
  await page.getByRole("button", { name: "Yes, save" }).click();
  await expect(
    page.getByText("Updated 2 and added 1 investment."),
  ).toBeVisible();
  // Current balances are confirmed without performance commentary.
  await expect(
    page.getByText("Your goals now use the values from this statement."),
  ).toBeVisible();
  await expect(
    page.getByText(/^Up ₹[\d,]+ since your last update$/),
  ).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "What changed" })).toHaveCount(
    0,
  );
  await page.screenshot({
    path: "test-results/import-confirmed-375.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Back to your goals" }).click();
  // The bills fund keeps its liquid fund, now at the statement's value.
  await page.getByRole("button", { name: /^Reached/ }).click();
  await page.getByRole("button", { name: /^Bills fund/ }).click();
  await expect(
    page.getByRole("region", { name: "Bills fund money" }),
  ).toContainText("Bills liquid fund");
  await expect(page.getByRole("button", { name: /^Bills fund/ })).toContainText(
    "100%",
  );

  // Importing again matches every fund by its ISIN, with the category kept.
  await quick("Import statement");
  await page
    .getByLabel("Statement PDF")
    .setInputFiles("tests/e2e/fixtures/locked.pdf");
  await page.getByLabel("PDF password").fill("fixture");
  await page.getByRole("button", { name: /Read statement/ }).click();
  await expect(page.getByText("CAMS statement · 30 Sep 2026")).toBeVisible();
  for (const name of [PP, LIQ, MYST])
    await expect(page.getByLabel(`${name}: this is`)).not.toHaveValue("new");
  await expect(page.getByLabel(`${MYST}: kind of fund`)).toHaveValue(
    "flexi_cap",
  );
  await expect(page.getByText("What kind of fund is this?")).toHaveCount(0);
  await page.getByLabel("Stocks in demat: this is").selectOption("skip");
  await page.getByRole("button", { name: /Review changes/ }).click();
  await expect(
    page.getByRole("region", { name: "Already up to date" }),
  ).toContainText("Index SIP");
  // Nothing changed, but saving still counts as this month's update.
  await expect(page.getByRole("button", { name: "Yes, save" })).toBeEnabled();
  await page.getByRole("button", { name: "Go back" }).click();

  // Net worth joined Goals: the total at the top, then what you own and owe.
  await tab("Goals").click();
  await expect(page.getByRole("group", { name: "Net worth" })).toContainText(
    "Owe",
  );
  // Show trend opens net worth and savings over time; Hide trend folds it.
  const summary = page.getByRole("region", { name: "Goals summary" });
  await summary.getByRole("button", { name: "Show trend" }).click();
  await expect(
    summary.getByRole("img", { name: /^Net worth: .* today$/ }),
  ).toBeVisible();
  await expect(
    summary.getByRole("img", { name: /^Savings: .* today$/ }),
  ).toBeVisible();
  await summary.getByRole("button", { name: "Hide trend" }).click();
  await expect(summary.getByRole("img")).toHaveCount(0);
  await expect(
    page.getByRole("region", { name: "What you owe" }),
  ).toBeVisible();
  // A loan's sheet works out what a prepayment saves, without saving it.
  await page
    .getByRole("region", { name: "What you owe" })
    .getByRole("button", { name: "Manage Close my loan" })
    .click();
  await page.getByText("What if I prepay?").click();
  const prepay = page.getByRole("region", { name: "Prepayment check" });
  await prepay.getByLabel("If you prepay").fill("200000");
  await expect(prepay).toContainText("Interest saved");
  await expect(prepay).toContainText(/Ends sooner by\s*\d+ EMIs/);
  // Edit loan changes the name, EMI fields and close-by date.
  await page.getByRole("button", { name: "Edit loan" }).click();
  await expect(page.getByLabel("Close it by (optional)")).not.toHaveValue("");
  await expect(page.getByLabel("Left to pay")).toHaveValue("10,00,000");
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue(
    "Close my loan",
  );
  await expect(page.getByLabel("EMI", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Cancel" }).click();
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "What you own" }),
  ).toBeVisible();
  await expect(page.getByText("Where your money is")).toBeVisible();
  // An open goal shows the holdings under it and its figures in one row.
  await page.getByRole("button", { name: /^House/ }).click();
  await expect(
    page.getByRole("button", { name: "Edit Index SIP in House" }),
  ).toBeVisible();
  await expect(
    page.getByRole("group", { name: "House figures", exact: true }),
  ).toContainText("Needs a month");
  await expect(
    page
      .getByRole("group", { name: "Where your money is" })
      .getByRole("button", { name: /^Equity:/ }),
  ).toBeVisible();
  await expect(page.getByRole("list", { name: "Holdings" })).toContainText(
    "Index SIP",
  );
  await page
    .getByRole("group", { name: "Where your money is" })
    .getByRole("button", { name: /^Equity:/ })
    .click();
  await expect(
    page.getByRole("button", { name: "Clear asset filter" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Clear asset filter" }).click();
  // Search only appears once there are 8 or more holdings; there is no sort.
  await expect(
    page.getByRole("searchbox", { name: "Search holdings" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("combobox", { name: "Sort holdings" }),
  ).toHaveCount(0);
  o = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(o, "/goals overflows at 375px").toBeLessThanOrEqual(0);
  // Edit, update or import right from Portfolio.
  await expect(
    page.getByRole("link", { name: "Import CAS", exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "Edit Index SIP", exact: true })
    .click();
  await expect(page.getByRole("dialog", { name: "Index SIP" })).toBeVisible();
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await page.getByRole("button", { name: "Update values" }).click();
  await expect(
    page.getByText(/Type in what each investment is worth today/),
  ).toBeVisible();
  // Funds from the CAS fill from today's prices; nothing saves until Save.
  await page
    .getByRole("button", { name: "Fill funds with today's prices" })
    .click();
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: /^Filled 1 fund with prices of 4 Dec/ }),
  ).toBeVisible();
  await expect(page.getByText(/^From price · Was/)).toBeVisible();
  await expect(
    page.getByRole("button", { name: /^Save 1 change$/ }),
  ).toBeVisible();
  await page.screenshot({ path: "test-results/prices-375.png" });
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Add an investment or saving" }),
  ).toBeVisible();
  await page.screenshot({
    path: "test-results/portfolio-375.png",
    fullPage: true,
  });

  // Ask: hidden from the header, opened from Settings. Off until turned on,
  // asks a follow-up, answers with your own names.
  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByRole("link", { name: "Open Ask" }).click();
  // Card questions are answered locally; AI sits behind its own fold.
  await page
    .getByText("Enable AI for broader questions", { exact: true })
    .click();
  await page.getByText("What's sent to the AI", { exact: true }).click();
  await expect(page.getByText("Sent through OpenRouter:")).toBeVisible();
  await page.screenshot({
    path: "test-results/ask-consent-375.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Turn on Ask" }).click();
  // Once on, money questions sit under My money (My cards stays local).
  await page.getByRole("button", { name: "My money", exact: true }).click();
  // Plan a withdrawal was removed (14 Dec 2026), so no withdrawal starter.
  await expect(
    page.getByRole("button", { name: /withdraw ₹10,000 from/ }),
  ).toHaveCount(0);
  // "Where should 10k go?": asks once or monthly, then the app's own split,
  // with a made-up figure caught and rewritten, and a button to add it.
  await page.getByLabel("Your question").fill("Where should 10k go?");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(
    page.getByText("Is ₹10,000 a one-time amount, or every month?"),
  ).toBeVisible();
  await page.getByRole("button", { name: "₹10,000 once" }).click();
  const split = page.locator(`ol[aria-label="Conversation"] > li`).last();
  await expect(split).toContainText(
    /as the app worked out|Nothing needs it right now/,
  );
  await expect(split).not.toContainText("₹1,23,456");
  await expect(split).not.toContainText("Couldn't check");
  await page.screenshot({ path: "test-results/ask-375.png", fullPage: true });
  // Goals here are all covered already, so there's nothing to add.
  await expect(
    split.getByRole("button", { name: "Add to This month" }),
  ).toHaveCount(0);
  // What reached the AI: codes and rounded amounts, none of your names.
  const sent = JSON.stringify(
    await (await page.request.get("http://127.0.0.1:5329/last")).json(),
  );
  for (const name of [
    "Bank FD",
    "House",
    "Index SIP",
    "Quant Mystery",
    "Bills liquid fund",
    email,
  ]) {
    expect(sent, `${name} was sent to the AI`).not.toContain(name);
  }
  expect(sent).toContain("[G1] house goal");
  // The AI portfolio review is hidden for now.
  await tab("Goals").click();
  await expect(
    page.getByRole("region", { name: "Portfolio overview" }),
  ).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Portfolio review" }),
  ).toHaveCount(0);

  // Ask can be turned off in Settings.
  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByRole("button", { name: "Turn Ask off" }).click();
  await expect(page.getByText("Turned off")).toBeVisible();
  await page.getByRole("link", { name: "Open Ask" }).click();
  await page
    .getByText("Enable AI for broader questions", { exact: true })
    .click();
  await expect(page.getByRole("button", { name: "Turn on Ask" })).toBeVisible();

  // Invites: hidden from normal users; admins can invite and remove people.
  await page.getByRole("link", { name: "Settings" }).click();
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
  await expect(page.getByText("Invite people")).toHaveCount(0);
  const service = createClient(SUPABASE_URL, SECRET, {
    auth: { persistSession: false },
  });
  await service.from("app_admins").insert({ email });
  const friend = `friend-${Date.now()}@example.test`;
  try {
    await page.reload();
    await expect(page.getByText("Invite people")).toBeVisible();
    const people = page.getByRole("list", { name: "Invited people" });
    await expect(people).toContainText(email);
    await expect(
      people.getByRole("button", { name: `Remove invite for ${email}` }),
    ).toHaveCount(0);
    await page.getByLabel("Their email").fill(friend.toUpperCase());
    await page.getByLabel("Note (optional)").fill("Riya");
    await page.getByRole("button", { name: "Invite", exact: true }).click();
    await expect(
      page.getByText("Invited. Now send them the message."),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Send invite message" }),
    ).toBeVisible();
    await expect(people).toContainText(friend);
    await expect(people).toContainText("Riya");
    await page.screenshot({
      path: "test-results/invites-375.png",
      fullPage: true,
    });
    await people
      .getByRole("button", { name: `Remove invite for ${friend}` })
      .click();
    await expect(page.getByText(`Removed ${friend}.`)).toBeVisible();
    await expect(people).not.toContainText(friend);
  } finally {
    await service.from("app_admins").delete().eq("email", email);
    await service.from("allowed_emails").delete().eq("email", friend);
  }

  // Status, the first page: Overall (or This month), what's due
  // this month, money coming back to you, and your cards.
  await tab("Status").click();
  await expect(
    page.getByRole("heading", { name: "Status", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Add your cards with their bill and due days."),
  ).toBeVisible();
  // No Add a card button for now (owner, 21 Dec 2026); ?do=card opens it.
  await expect(
    page.getByRole("button", { name: "Add a card", exact: true }),
  ).toHaveCount(0);
  await go("/cards?do=card");
  await page.getByLabel("Card name").fill("Regalia Gold");
  await page.getByLabel("Annual fee").fill("2500");
  await page.getByLabel("Card year starts").fill("2026-04-10");
  await page.getByLabel("Bill day").fill("20");
  await page.getByLabel("Due day").fill("8");
  await page.getByRole("radio", { name: "teal" }).click();
  await page.getByRole("button", { name: "Save card", exact: true }).click();
  const face = page.getByRole("link", { name: "Open Regalia Gold" });
  await expect(face).toContainText("Bill on 20th · Due on 8th");
  await expect(face).toContainText("No bill to pay");
  // A line about money instead of a visible title; the title stays for
  // screen readers.
  await expect(page.getByText("Write a note for the top")).toHaveCount(0);
  await page.screenshot({ path: "test-results/status-line-375.png" });
  // The bank balance is in the big card, outside net worth. Tap "In your
  // bank" to change it.
  const statusCard = page.getByRole("region", { name: "Status" });
  const credit = statusCard;
  await expect(statusCard).toContainText("Not added yet");
  await statusCard.getByRole("button", { name: "In your bank" }).click();
  await page.getByLabel("Amount in the bank").fill("72810");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(statusCard).toContainText("₹72,810");
  // A new bill is unpaid: it shows under Debit with its due date
  // worked out from the card's days, and the big number is the bank minus
  // what's on the cards minus other bills this month.
  await page.getByRole("button", { name: "Add a card bill" }).click();
  await page.getByLabel("Statement month").fill("2026-09");
  await expect(page.getByLabel("Due date")).toHaveValue("2026-10-08");
  await page.getByLabel("Bill amount").fill("100000");
  await page.getByRole("button", { name: "Add bill", exact: true }).click();
  const debit = page.getByRole("region", { name: "Debit", exact: true });
  const regalia = debit
    .getByRole("listitem")
    .filter({ hasText: "Regalia Gold" });
  await expect(regalia).toContainText("₹1,00,000");
  await expect(regalia).toContainText("Overdue, was due 8 Oct");
  const rupees = (t: string) => Number(t.replace(/[^\d]/g, ""));
  const formatRupees = (n: number) =>
    `₹${new Intl.NumberFormat("en-IN").format(n)}`;
  const signedINR = (n: number) =>
    `${n < 0 ? "−" : ""}₹${new Intl.NumberFormat("en-IN").format(Math.abs(n))}`;
  // "₹30,281 left" or "₹61,009 short".
  const leftOrShort = (n: number) =>
    `${n > 0 ? "+" : n < 0 ? "−" : ""}₹${new Intl.NumberFormat("en-IN").format(Math.abs(n))}`;
  // No outstanding typed yet, so the big number is This month: the bank
  // minus what's due now (the bill and any EMIs this month).
  await expect(statusCard).toContainText("Cashflow");
  await expect(statusCard).not.toContainText("Outstanding");
  const big = statusCard.getByTestId("status-amount");
  // Short shows as a minus, no word (owner, 25 Dec 2026).
  await expect(big).toContainText("−₹");
  await expect(big).not.toContainText(/short|left/);
  const bigText = await big.innerText();
  const toPay = 72810 + rupees(bigText);
  expect(toPay).toBeGreaterThanOrEqual(100000);
  await expect(debit).toContainText(
    "Card bills are already counted in Outstanding.",
  );
  // The face shows its own bill as the big number, with its due date.
  await expect(face).toContainText(/₹1,00,000Bill · (Due|Overdue since) 8 Oct/);
  // Marking it paid takes it off the list; the bank stays as typed.
  await regalia
    .getByRole("button", { name: "Mark Regalia Gold bill paid" })
    .click();
  await expect(page.getByText("Regalia Gold bill marked paid.")).toBeVisible();
  await expect(regalia).toHaveCount(0);
  await expect(statusCard).toContainText(leftOrShort(72810 - (toPay - 100000)));
  await expect(credit).toContainText("₹72,810");
  // The toast offers to take the bill off the bank too; Undo puts it back.
  await page
    .getByRole("button", { name: "Also take ₹1,00,000 off bank" })
    .click();
  await expect(page.getByText(/Bank balance is now .*27,190\./)).toBeVisible();
  await expect(credit).toContainText("27,190");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(page.getByText("Bank balance put back.")).toBeVisible();
  await expect(credit).toContainText("₹72,810");
  // Bank alert emails sent by the Gmail script move the bank balance until
  // it's typed again: money out comes off, money in goes on.
  {
    const db = createClient(SUPABASE_URL, SECRET, {
      auth: { persistSession: false },
    });
    const { data: users } = await db.auth.admin.listUsers({ perPage: 1000 });
    const userId = users.users.find((u) => u.email === email)!.id;
    const key = `e2e-bank-key-${Date.now()}-0123456789abcdef`;
    const { createHash } = await import("node:crypto");
    const { error } = await db.from("card_alert_keys").insert({
      user_id: userId,
      key_hash: createHash("sha256").update(key).digest("hex"),
    });
    if (error) throw error;
    const date = new Date().toISOString();
    const emails = [
      {
        id: `e2e-upi-${Date.now()}`,
        from: "Kotak Bank <bankalerts@kotak.bank.in>",
        subject: "Alert: UPI debit transaction successful",
        date,
        body: "Rs.102.00 has been successfully debited from your Kotak Bank Account ending 2077 on 10-12-26 to CORNER SHOP under UPI Reference Number (RRN) 331851083929.",
      },
      {
        id: `e2e-neft-${Date.now()}`,
        from: "bankalerts@kotak.bank.in",
        subject: "Payment Received",
        date,
        body: "Rs. 500.00 has been credited to your Kotak Bank a/c XX2077 on 10-DEC-2026 08:05:11 via NEFT transaction from A FRIEND. Your Unique Transaction Reference Number (UTR) is: X1.",
      },
    ];
    const sync = () =>
      page.request.post("/sync/card-alerts", {
        headers: { authorization: `Bearer ${key}` },
        data: { emails },
      });
    expect(await (await sync()).json()).toMatchObject({ bankAdded: 2 });
    // Sending the same emails again changes nothing.
    expect(await (await sync()).json()).toMatchObject({ bankAdded: 0 });
    await page.reload();
    await expect(credit).toContainText("₹73,208");
    // No "₹X out since" line on the card; the moves are in the bank sheet.
    await expect(credit).not.toContainText(/out since/);
    await credit.getByRole("button", { name: "In your bank" }).click();
    const moves = page.getByRole("list", { name: "Bank payments from email" });
    await expect(moves).toContainText("CORNER SHOP");
    await expect(moves).toContainText("A FRIEND");
    // Typing the balance again starts afresh from what was typed.
    await page.getByLabel("Amount in the bank").fill("72810");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(credit).toContainText("₹72,810");
  }
  // Logging the same month again doesn't overwrite it.
  await page.getByRole("button", { name: "Add a card bill" }).click();
  await page.getByLabel("Statement month").fill("2026-09");
  await page.getByLabel("Bill amount").fill("1");
  await page.getByRole("button", { name: "Add bill", exact: true }).click();
  await expect(
    page.getByText("That month already has a bill. Edit it instead."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Close", exact: true }).click();
  // Money someone owes you shows under Credit; it counts in
  // Overall, not This month. Something else to pay comes off This month and
  // the tick removes the line.
  const left = 72810 - (toPay - 100000);
  const back = page.getByRole("region", { name: "Credit", exact: true });
  await page.getByRole("button", { name: "Add a credit" }).click();
  await page.getByLabel("What is it").fill("Friend");
  await page.getByLabel("Amount").fill("5000");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(back.getByRole("list", { name: "Owed to you" })).toContainText(
    "₹5,000",
  );
  await expect(statusCard).toContainText(leftOrShort(left));
  await page.getByRole("button", { name: "Add something to pay" }).click();
  await page.getByLabel("What for").fill("Rent share");
  await page.getByLabel("Amount").fill("2000");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  const rent = debit.getByRole("listitem").filter({ hasText: "Rent share" });
  await expect(rent).toContainText("₹2,000");
  await expect(statusCard).toContainText(leftOrShort(left - 2000));
  await rent.getByRole("button", { name: "Mark Rent share paid" }).click();
  await expect(rent).toHaveCount(0);
  // No Got it button (owner, 25 Dec 2026): open the row and Remove it.
  await back.getByRole("button", { name: "Update Friend" }).click();
  await page.getByRole("button", { name: "Remove", exact: true }).click();
  await page.getByRole("button", { name: "Tap again to remove" }).click();
  await expect(back.getByRole("list", { name: "Owed to you" })).toHaveCount(0);
  await expect(statusCard).toContainText(leftOrShort(left));
  await page.screenshot({ path: "test-results/cards-375.png", fullPage: true });
  // Milestones are on the card's own page; paid and unpaid bills both count.
  // Status has no separate milestones link.
  await expect(
    page.getByRole("link", { name: /^Card milestones/ }),
  ).toHaveCount(0);
  await page.getByRole("link", { name: "Open Regalia Gold" }).click();
  await page
    .getByRole("button", { name: "Add a Regalia Gold milestone" })
    .click();
  await page.getByRole("button", { name: "+ Annual fee waiver" }).click();
  await page.getByLabel("Spend target").fill("400000");
  await page
    .getByRole("button", { name: "Add milestone", exact: true })
    .click();
  const feeBar = page.getByRole("progressbar", {
    name: "Annual fee waiver progress",
  });
  await expect(feeBar).toHaveAttribute("aria-valuenow", "25");
  await expect(page.getByText("Counted from 1 bill")).toBeVisible();
  // No cheat sheet.
  await expect(page.getByText(/Which card to use|Visit log/)).toHaveCount(0);
  await page.getByRole("link", { name: "Status" }).first().click();
  await page.getByRole("button", { name: "Add a card bill" }).click();
  await page.getByLabel("Statement month").fill("2026-10");
  await page.getByLabel("Bill amount").fill("300000");
  await page.getByRole("button", { name: "Add bill", exact: true }).click();
  await page.getByRole("link", { name: "Open Regalia Gold" }).click();
  await expect(feeBar).toHaveAttribute("aria-valuenow", "100");
  await expect(page.getByText(/^✓ Target of ₹[\d,]+ reached$/)).toBeVisible();
  // A reached target drops the working out, and there's no "Spent so far,
  // from the bank" any more.
  await expect(page.getByText(/eligible spending|Counted from/)).toHaveCount(0);
  await expect(page.getByText("Spent so far, from the bank")).toHaveCount(0);
  o = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(o, "milestones overflow at 375px").toBeLessThanOrEqual(0);
  await page.screenshot({
    path: "test-results/milestones-375.png",
    fullPage: true,
  });

  // Each card has its own page: bills, outstanding, milestones.
  await page.getByRole("link", { name: "Status" }).first().click();
  await page.getByRole("link", { name: "Open Regalia Gold" }).click();
  await expect(
    page.getByRole("list", { name: "Bill history" }).getByRole("listitem"),
  ).toHaveCount(2);
  // Lounge visits were removed: no section on the card page.
  await expect(page.getByText(/lounge/i)).toHaveCount(0);
  await page.getByRole("button", { name: "Outstanding", exact: true }).click();
  await page
    .getByLabel("Outstanding today, billed and unbilled")
    .fill("350000");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Edit total outstanding" }),
  ).toContainText("₹3,50,000");
  // Typed today, so it shows the time, not the date.
  await expect(
    page.getByRole("button", { name: "Edit total outstanding" }),
  ).toContainText(/Updated \d{1,2}:\d{2} [ap]m/);
  // Spends from alert emails list under the card with a readable name and
  // the time; the cross removes one.
  {
    const cardId = new URL(page.url()).pathname.split("/").pop()!;
    const db = createClient(SUPABASE_URL, SECRET, {
      auth: { persistSession: false },
    });
    const { data: row } = await db
      .from("credit_cards")
      .select("user_id")
      .eq("id", cardId)
      .single();
    const at = new Date(Date.now() + 1000).toISOString();
    const { error } = await db.from("card_transactions").insert(
      [
        ["AMAZON PAY INDIA PRIVA", 2000],
        ["SWIGGY LIMITED", 494],
      ].map(([merchant, amount], i) => ({
        user_id: row!.user_id,
        card_id: cardId,
        amount,
        merchant,
        happened_at: at,
        source_id: `e2e-${i}`,
      })),
    );
    if (error) throw error;
    await page.reload();
    const spendList = page.getByRole("list", {
      name: "Spends from alert emails",
    });
    await expect(spendList).toContainText("Amazon Pay India");
    await expect(spendList).toContainText(/Today, \d{1,2}:\d{2} [ap]m/);
    await spendList.screenshot({ path: "test-results/card-spends-375.png" });
    // Spending, from Status: this month by category, then by card.
    const back = page.url();
    await go("/cards");
    await page.getByRole("link", { name: "Spending this month" }).click();
    await expect(
      page.getByRole("heading", { name: "Spending", exact: true }),
    ).toBeVisible();
    // Card spends plus a UPI payment from the bank alert earlier: one big
    // total, then a line on where most went.
    const spent = page.getByRole("region", { name: "Spent" });
    await expect(spent).toContainText("Spent so far");
    await expect(spent).toContainText("₹2,596");
    await expect(spent).toContainText(/Most went to Shopping \(\d+%\)\./);
    const byCategory = page.getByRole("list", { name: "By category" });
    await expect(byCategory).toContainText("Shopping");
    await expect(byCategory).toContainText("Food");
    await expect(byCategory).toContainText("UPI");
    await page.screenshot({
      path: "test-results/spending-category-375.png",
      fullPage: true,
    });
    await page.getByRole("tab", { name: "By card" }).click();
    // By card leaves UPI out, and says so.
    await expect(
      page.getByText(/paid by UPI isn't on a card/).filter({ visible: true }),
    ).toBeVisible();
    await expect(page.getByRole("list", { name: "By card" })).toContainText(
      "Regalia Gold",
    );
    await page.screenshot({
      path: "test-results/spending-375.png",
      fullPage: true,
    });
    // Pick dates: the first of the month to today holds the same spends.
    await page.getByRole("button", { name: "Pick dates" }).click();
    await page.getByRole("button", { name: "Show" }).click();
    await expect(page).toHaveURL(/from=\d{4}-\d{2}-01&to=/);
    await expect(spent).toContainText("₹2,596");
    await expect(spent).toContainText(/\d+ days?, about ₹[\d,]+ a day\./);
    await page.screenshot({
      path: "test-results/spending-dates-375.png",
      fullPage: true,
    });
    await page.getByRole("button", { name: "By month" }).click();
    await expect(spent).toContainText("Spent so far");
    // Tap a category to see each spend in it, then move one: every spend
    // from that merchant goes to the category you pick.
    await page.getByRole("tab", { name: "By category" }).click();
    await page.getByRole("button", { name: /^Food, ₹494, 1 spend$/ }).click();
    const food = page.getByRole("list", { name: "Food spends" });
    await expect(food).toContainText("Regalia Gold");
    await food
      .getByRole("button", { name: /Pick a category for Swiggy/i })
      .click();
    await page.getByRole("radio", { name: "Fun" }).click();
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(byCategory).not.toContainText("Food");
    await expect(byCategory).toContainText("Fun");
    await page.screenshot({
      path: "test-results/spending-tag-375.png",
      fullPage: true,
    });
    // Back where the fixed words put it: the tag goes.
    await page.getByRole("button", { name: /^Fun, ₹494, 1 spend$/ }).click();
    await page
      .getByRole("list", { name: "Fun spends" })
      .getByRole("button", { name: /Pick a category for Swiggy/i })
      .click();
    await page.getByRole("radio", { name: "Food" }).click();
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(byCategory).toContainText("Food");
    await go(back);
    for (const amount of ["₹2,000", "₹494"])
      await page
        .getByRole("button", { name: `Remove ${amount} spend` })
        .click();
    await expect(spendList).toHaveCount(0);
  }
  // Unbilled spend (outstanding less unpaid bills) is a line in the bills.
  await expect(
    page.getByRole("button", { name: "Unbilled, update outstanding" }),
  ).toContainText("Since your last bill");
  // An EMI on the card: the first one is billed today, the rest is ahead.
  await page
    .getByRole("button", { name: "Add an EMI on Regalia Gold" })
    .click();
  await page.getByLabel("What it's for").fill("Phone");
  await page.getByLabel("Amount", { exact: true }).fill("60000");
  await page.getByLabel("EMI amount").fill("10500");
  await page.getByLabel("Months").fill("6");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Edit Phone EMI" }),
  ).toContainText("1 of 6 billed");
  await expect(
    page.getByRole("button", { name: "Edit total outstanding" }),
  ).toContainText("of EMIs not billed yet");
  // This milestone is already reached, so its working out (which would
  // list the EMI purchase) isn't shown; the maths is in cards.test.ts.
  await expect(page.getByText(/in EMI purchases/)).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Add a Regalia Gold milestone" }),
  ).toBeVisible();
  o = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(o, "card page overflows at 375px").toBeLessThanOrEqual(0);
  await page.screenshot({ path: "test-results/card-375.png", fullPage: true });
  // Status counts the outstanding in Overall and Outstanding. Overall
  // leaves out the EMIs not billed yet.
  await page.getByRole("link", { name: "Status" }).first().click();
  await expect(page.getByRole("region", { name: "Status" })).toContainText(
    "Overall",
  );
  await expect(page.getByRole("region", { name: "Status" })).toContainText(
    "Outstanding",
  );
  // The "with future EMIs" line was removed (owner, 24 Dec 2026).
  await expect(page.getByRole("region", { name: "Status" })).not.toContainText(
    "with future EMIs",
  );
  await expect(page.getByRole("region", { name: "Status" })).not.toContainText(
    "EMIs ahead",
  );
  // A bill is generated: it's the big number, and the outstanding sits
  // small under it (owner, 25 Dec 2026).
  await expect(
    page.getByRole("link", { name: "Open Regalia Gold" }),
  ).toContainText(
    /₹3,00,000Bill · .*Outstanding ₹3,50,000 · Updated \d{1,2}:\d{2} [ap]m/,
  );
  await page.screenshot({
    path: "test-results/status-375.png",
    fullPage: true,
  });

  // Status has I have extra money among its quick buttons. A one-time amount
  // first covers what Status is short, kept in the bank.
  await go("/cards");
  // Short shows as a minus on the big number.
  // Overall has no sign, only its colour: short is marked on the number.
  const statusShort = await page
    .getByRole("region", { name: "Status" })
    .getByTestId("status-amount")
    .getAttribute("data-short");
  await page.getByRole("button", { name: "I have extra money" }).click();
  const extraSheet = page.getByRole("dialog", { name: "I have extra money" });
  await expect(extraSheet).toBeVisible();
  await extraSheet.getByLabel("How much?").fill("1000000");
  await expect(
    extraSheet.getByRole("group", { name: "Keep in the bank" }),
  ).toHaveCount(statusShort ? 1 : 0);
  await page.getByRole("button", { name: "Close", exact: true }).click();
  // Status opens its sheets from links too (?do=...). Money coming back and
  // To pay are the + Add on each list, not round buttons.
  await expect(
    page.getByRole("button", { name: "Money coming back", exact: true }),
  ).toHaveCount(0);
  await go("/cards?do=bill");
  await expect(
    page.getByRole("dialog", { name: "Add a Regalia Gold bill" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await expect(page).toHaveURL(/\/cards$/);
  await page.getByRole("button", { name: "Add a credit" }).click();
  await expect(
    page.getByRole("dialog", { name: "Money coming back" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await page.getByRole("button", { name: "Add something to pay" }).click();
  await expect(
    page.getByRole("dialog", { name: "Something to pay" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Close", exact: true }).click();

  // Help, What's new and the tour are gone; old links go to Cards.
  await page.getByRole("link", { name: "Settings" }).click();
  await expect(
    page.getByText(/What's new|Help and common questions|Take the tour/),
  ).toHaveCount(0);
  for (const old of ["/help", "/whats-new"]) {
    await page.goto(old);
    await expect(page).toHaveURL(/\/cards$/);
  }

  // Not sure how much? The calculator works it out and fills the goal in.
  await quick("New goal");
  await page.getByRole("button", { name: /^Retirement/ }).click();
  await page.getByRole("button", { name: /Work it out/ }).click();
  await page.getByLabel("Your age").fill("30");
  await page.getByLabel("Monthly spending today").fill("50000");
  await expect(
    page.getByText(/That takes about ₹[\d.]+ Cr at 60/),
  ).toBeVisible();
  await page.getByRole("button", { name: /^Use ₹/ }).click();
  await expect(page.getByLabel("How much do you need?")).not.toHaveValue("");
  // Back is named after the screen you came from, not always "Your goals".
  await page.getByRole("main").getByRole("link").first().click();

  // Budget, like the owner's sheet: salary, fixed costs and EMIs, Save and
  // invest, and Personal is what's left.
  await tab("Budget").click();
  await expect(
    page.getByRole("heading", { name: "Budget", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Add your salary" }).click();
  await page.getByLabel("Salary in hand, a month").fill("200000");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByRole("button", { name: "Add a fixed cost" }).click();
  await page.getByLabel("Name").fill("Rent");
  await page.getByLabel("Amount a month").fill("23000");
  // Each line has a type; a new one starts as Expenses.
  await expect(
    page.getByRole("radio", { name: "Expenses", exact: true }),
  ).toHaveAttribute("aria-checked", "true");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("button", { name: "Edit Rent" })).toContainText(
    "₹23,000",
  );
  // No What your goals need section on Budget (owner removed it).
  await expect(
    page.getByRole("heading", { name: "What your goals need" }),
  ).toHaveCount(0);
  // A new budget starts with your loans' EMIs as lines (the card EMI added
  // on the card page too). After that they're ordinary lines: rename,
  // change or delete them, and loans add nothing more (owner, 16 Dec 2026).
  const emiRow = page.getByRole("button", { name: "Edit Close my loan EMI" });
  await expect(emiRow).toBeVisible();
  const phoneRow = page.getByRole("button", { name: "Edit Phone EMI" });
  await expect(phoneRow).toContainText("₹10,500");
  await emiRow.click();
  await page.getByLabel("Name").fill("Car loan");
  await page.getByLabel("Amount a month").fill("10000");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  const carRow = page.getByRole("button", { name: "Edit Car loan" });
  await expect(carRow).toContainText("₹10,000");
  await expect(emiRow).toHaveCount(0);
  // A line from a loan counts as an EMI.
  await expect(carRow).toContainText("EMI");
  await phoneRow.click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page
    .getByRole("button", { name: "Tap again to delete", exact: true })
    .click();
  await expect(phoneRow).toHaveCount(0);
  await page.reload();
  await expect(carRow).toContainText("₹10,000");
  await expect(phoneRow).toHaveCount(0);
  const emis = 10000;
  // Personal is what you set; Save and invest gets the rest.
  await page.getByRole("button", { name: "Edit Personal" }).click();
  await page.getByLabel("Personal, a month").fill("100000");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Edit Save and invest" }),
  ).toContainText(formatRupees(200000 - 23000 - emis - 100000));
  await page.getByRole("button", { name: "Edit Save and invest" }).click();
  await page.getByLabel("Save and invest, a month").fill("50000");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  const personal = page.getByRole("region", { name: "Personal" });
  await expect(personal).toContainText(
    signedINR(200000 - 23000 - emis - 50000),
  );
  // Where the salary goes, as shares that add up to 100.
  await expect(personal).toContainText("Expenses");
  await expect(personal).toContainText("EMI");
  await expect(personal).toContainText(/\d+%/);
  // Save and invest is split by goal, in the Goals order, with the holdings
  // linked to each goal under it. Amounts round to ₹100; the total is exact.
  const byGoal = page.getByRole("list", { name: "Save and invest by goal" });
  // A loan with a Close it by date is a row too, before other goals (owner,
  // 26 Dec 2026), with its money on the loan.
  await expect(byGoal.getByRole("listitem").first()).toContainText(
    /Close my loanNeeds ₹[\d,]+ a month/,
  );
  const loanRow = byGoal.getByRole("button", { name: /^Close my loan/ });
  await loanRow.click();
  await expect(
    page.getByRole("list", { name: "Close my loan investments" }),
  ).toContainText("Set aside to close this loan by its date.");
  await loanRow.click();
  await expect(
    byGoal.getByRole("listitem").filter({ hasText: "Bills fund" }).first(),
  ).toBeVisible();
  // Every goal folds, even with one investment (owner, 26 Dec 2026): tap
  // its name to see where the money goes.
  const billsRow = byGoal.getByRole("button", { name: /^Bills fund/ });
  await billsRow.click();
  await expect(billsRow).toHaveAttribute("aria-expanded", "true");
  await billsRow.click();
  // Tap its name to see the investments under it. No arrow (owner, 16 Dec
  // 2026).
  const houseRow = byGoal.getByRole("button", { name: /^House/ });
  await houseRow.click();
  await expect(houseRow).toHaveAttribute("aria-expanded", "true");
  const houseSplit = page.getByRole("list", { name: "House investments" });
  await expect(houseSplit).toContainText("Index SIP");
  // The amounts under a goal end where the goal's total does.
  const rightOf = async (l: import("@playwright/test").Locator) => {
    const b = (await l.boundingBox())!;
    return Math.round(b.x + b.width);
  };
  expect(
    await rightOf(
      houseSplit.getByRole("button", { name: "Edit Index SIP in House" }),
    ),
  ).toBe(
    await rightOf(page.getByRole("button", { name: "Edit House amounts" })),
  );
  // Every goal's total is flush right, folding or not.
  expect(
    await rightOf(
      page.getByRole("button", { name: "Edit Bills fund amounts" }),
    ),
  ).toBe(
    await rightOf(page.getByRole("button", { name: "Edit House amounts" })),
  );
  await expect(houseSplit).toContainText("Bank FD");
  const total = page
    .getByRole("region", { name: "Save and invest" })
    .getByText("Total");
  await expect(total.locator("..")).toContainText("₹50,000");
  // One Edit for the whole goal; what you set stays, the rest fills around it.
  await page.getByRole("button", { name: "Edit House amounts" }).click();
  const editHouse = page.getByRole("dialog", { name: "House" });
  await editHouse.getByLabel("Index SIP").fill("7000");
  await editHouse.getByRole("button", { name: "Save", exact: true }).click();
  await expect(editHouse).toHaveCount(0);
  await expect(houseSplit).toContainText(/Index SIP\s*₹7,000/);
  await expect(houseRow).toContainText("Set by you");
  await expect(total.locator("..")).toContainText("₹50,000");
  o = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(o, "/goals/budget overflows at 375px").toBeLessThanOrEqual(0);
  await page.screenshot({
    path: "test-results/budget-375.png",
    fullPage: true,
  });
  // Ideas are what-if copies: edits stay in the idea until Use this budget.
  const budgetPersonal = 200000 - 23000 - emis - 50000;
  await page.getByRole("button", { name: "New idea" }).click();
  await page.getByLabel("Name").fill("New job");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  const ideas = page.getByRole("navigation", { name: "Budget ideas" });
  await expect(ideas.getByRole("link", { name: "New job" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(
    page.getByRole("region", { name: "About this idea" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Edit Salary" }).click();
  await page.getByLabel("Salary in hand, a month").fill("230000");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  // A raise goes to Save and invest; Personal stays what you set.
  await expect(personal).toContainText(signedINR(budgetPersonal));
  await expect(
    page.getByText("Save and invest +₹30,000 a month"),
  ).toBeVisible();
  await page.screenshot({ path: "test-results/budget-idea-375.png" });
  // Inside an idea too: hand the amounts back to the app.
  await byGoal.getByRole("button", { name: /^House/ }).click();
  await page.getByRole("button", { name: "Edit House amounts" }).click();
  await page.getByRole("button", { name: "Let the app set this" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(
    byGoal.getByRole("button", { name: /^House/ }),
  ).not.toContainText("Set by you");
  await ideas.getByRole("link", { name: "Your budget" }).click();
  await expect(
    page.getByRole("region", { name: "About this idea" }),
  ).toHaveCount(0);
  await expect(personal).toContainText(signedINR(budgetPersonal));
  await ideas.getByRole("link", { name: "New job" }).click();
  await page.getByRole("button", { name: "Use this budget" }).click();
  await page
    .getByRole("button", { name: "Tap again to replace your budget" })
    .click();
  await expect(
    page.getByRole("region", { name: "About this idea" }),
  ).toHaveCount(0);
  await expect(personal).toContainText(signedINR(budgetPersonal));
  await expect(
    page.getByRole("button", { name: "Edit Save and invest" }),
  ).toContainText("₹80,000");
  await ideas.getByRole("link", { name: "New job" }).click();
  await page.getByRole("button", { name: "Rename" }).click();
  await page.getByRole("button", { name: "Delete idea" }).click();
  await page
    .getByRole("button", { name: "Tap again to delete this idea" })
    .click();
  await expect(ideas.getByRole("link", { name: "New job" })).toHaveCount(0);
  // A loan added straight from What you owe, no goal (owner, 24 Dec 2026).
  await go("/goals");
  await page.getByRole("button", { name: "Add a loan" }).click();
  const addLoanSheet = page.getByRole("dialog", { name: "Add a loan" });
  await addLoanSheet.getByLabel("Name").fill("Bike loan");
  await addLoanSheet.getByLabel("Left to pay").fill("50000");
  await addLoanSheet.getByLabel("EMI amount").fill("3000");
  await addLoanSheet.getByLabel("EMI date").fill("10");
  await addLoanSheet.getByRole("button", { name: "Add loan" }).click();
  await expect(addLoanSheet).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Manage Bike loan" }),
  ).toBeVisible();
  // Its repaid bar starts from what was owed when added.
  await expect(
    page.getByRole("button", { name: "Manage Bike loan" }),
  ).toContainText("0% repaid");
  await page.getByRole("button", { name: "Manage Bike loan" }).click();
  await page.getByRole("button", { name: "Edit loan" }).click();
  await page.getByRole("button", { name: "Delete loan" }).click();
  await page.getByRole("button", { name: "Delete loan for good" }).click();
  await expect(
    page.getByRole("button", { name: "Manage Bike loan" }),
  ).toHaveCount(0);
  // A loan with no EMI (a credit line, money you owe someone): just what's
  // owed, no EMI in the budget.
  await go("/goals");
  await page.getByRole("button", { name: "Add a loan" }).click();
  await addLoanSheet.getByLabel("Name").fill("Friend loan");
  await addLoanSheet.getByRole("radio", { name: "A person" }).click();
  await expect(addLoanSheet.getByLabel("EMI date")).toHaveCount(0);
  await expect(
    addLoanSheet.getByRole("radiogroup", { name: "Do you pay an EMI?" }),
  ).toHaveCount(0);
  await addLoanSheet.getByLabel("Left to pay").fill("25000");
  await addLoanSheet.getByRole("button", { name: "Add loan" }).click();
  const friendLoan = page.getByRole("button", { name: "Manage Friend loan" });
  await expect(friendLoan).toContainText("0% repaid");
  await expect(friendLoan).not.toContainText("ends");
  await go("/goals/budget");
  await expect(
    page.getByRole("button", { name: "Edit Car loan" }),
  ).toBeVisible();
  // A loan added later doesn't add a line.
  await expect(
    page.getByRole("button", { name: "Edit Friend loan EMI" }),
  ).toHaveCount(0);
  // Its sheet logs payments (amount, day, note); each comes off what's owed
  // and removing one puts it back.
  await go("/goals");
  await page.getByRole("button", { name: "Manage Friend loan" }).click();
  await expect(
    page.getByRole("region", { name: "Prepayment check" }),
  ).toHaveCount(0);
  const payments = page.getByRole("region", { name: "Payments" });
  const friendSummary = page.getByRole("region", {
    name: "Friend loan summary",
  });
  await expect(friendSummary).toContainText("₹25,000 left to pay");
  // One Log payment button opens the small form.
  await expect(payments.getByLabel("Amount paid")).toHaveCount(0);
  await payments.getByRole("button", { name: "Log payment" }).click();
  await payments.getByLabel("Amount paid").fill("5000");
  await payments.getByLabel("Note (optional)").fill("Paid by UPI");
  await payments.getByRole("button", { name: "Log payment" }).click();
  await expect(friendSummary).toContainText("₹20,000 left to pay");
  await expect(payments.getByLabel("Amount paid")).toHaveCount(0);
  const log = payments.getByRole("list", { name: "Payment log" });
  await expect(log).toContainText("₹5,000");
  await expect(log).toContainText("Paid by UPI");
  // What it was for, then the date; the amount and the bin sit on one line.
  const row = log.getByRole("listitem").first();
  await expect(row).toContainText(/Paid by UPI\s*\d{1,2} \w{3} \d{4}/);
  const mid = async (l: import("@playwright/test").Locator) => {
    const b = (await l.boundingBox())!;
    return b.y + b.height / 2;
  };
  expect(
    Math.abs(
      (await mid(row.getByText("₹5,000"))) -
        (await mid(row.getByRole("button", { name: /^Remove the / }))),
    ),
  ).toBeLessThan(3);
  await row.screenshot({ path: "test-results/loan-payment-375.png" });
  await payments.getByRole("button", { name: "Log payment" }).click();
  await payments.getByLabel("Amount paid").fill("30000");
  await payments.getByRole("button", { name: "Log payment" }).click();
  await expect(payments).toContainText("That's more than you owe (₹20,000).");
  // Tapping a payment fills the form to change it; what's owed moves by
  // the difference.
  await log.getByRole("button", { name: /^Edit the / }).click();
  await expect(payments.getByLabel("Amount paid")).toHaveValue("5,000");
  await expect(payments.getByLabel("Note (optional)")).toHaveValue(
    "Paid by UPI",
  );
  await payments.getByLabel("Amount paid").fill("6000");
  await payments.getByRole("button", { name: "Save changes" }).click();
  await expect(friendSummary).toContainText("₹19,000 left to pay");
  await expect(log).toContainText("₹6,000");
  await expect(
    payments.getByRole("button", { name: "Log payment" }),
  ).toBeVisible();
  await log.getByRole("button", { name: /^Remove the / }).click();
  await log.getByRole("button", { name: /^Tap again to remove/ }).click();
  await expect(friendSummary).toContainText("₹25,000 left to pay");
  await expect(log).toHaveCount(0);
  await page.getByRole("button", { name: "Close", exact: true }).click();
  // Loans live under What you owe: Status has no Paying back rows
  // (owner, 26 Dec 2026), but what's left still counts in Overall.
  await go("/cards");
  await expect(page.getByRole("region", { name: "Paying back" })).toHaveCount(
    0,
  );
  // Left out of Overall from Edit loan.
  await go("/goals");
  await friendLoan.click();
  await page.getByRole("button", { name: "Edit loan" }).click();
  await page.getByLabel(/Count in Overall on Status/).uncheck();
  await expect(page.getByText(/Left out of the big number/)).toBeVisible();
  await page.getByLabel(/Count in Overall on Status/).check();
  // Show on Status (owner, 28 Dec 2026): the loan's progress on Status.
  await page.getByLabel(/Show on Status/).check();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await go("/cards");
  const payingBack = page.getByRole("region", { name: "Paying back" });
  await expect(payingBack).toContainText("Friend loan");
  await expect(payingBack).toContainText("0% repaid");
  await page.screenshot({
    path: "test-results/paying-back-375.png",
    fullPage: true,
  });
  await payingBack.getByRole("button", { name: "Manage Friend loan" }).click();
  await page.getByRole("button", { name: "Edit loan" }).click();
  await page.getByLabel(/Show on Status/).uncheck();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await expect(payingBack).toHaveCount(0);
  // A loan from your own savings, added on Goals: it becomes money coming
  // back on Status, linked, in one go.
  await go("/goals");
  await page.getByRole("button", { name: "Add a loan" }).click();
  await addLoanSheet.getByLabel("Name").fill("Own savings");
  await addLoanSheet.getByRole("radio", { name: "My savings" }).click();
  await expect(addLoanSheet).toContainText("stays out of net worth");
  await addLoanSheet.getByLabel("Left to pay").fill("3000");
  await addLoanSheet.getByRole("button", { name: "Add loan" }).click();
  const ownLoan = page.getByRole("button", { name: "Manage Own savings" });
  await expect(ownLoan).toContainText("₹3,000");
  await go("/cards");
  const ownRow = page.getByRole("button", { name: "Update Own savings" });
  await expect(ownRow).toContainText("₹3,000");
  await expect(ownRow).toContainText("Follows Own savings");
  await go("/goals");
  await ownLoan.click();
  await page.getByRole("button", { name: "Edit loan" }).click();
  await page.getByRole("button", { name: "Delete loan" }).click();
  await page.getByRole("button", { name: "Delete loan for good" }).click();
  await expect(ownLoan).toHaveCount(0);
  await go("/cards");
  await ownRow.click();
  const ownSheet = page.getByRole("dialog", { name: "Update Own savings" });
  await ownSheet.getByRole("button", { name: "Remove" }).click();
  await ownSheet.getByRole("button", { name: "Tap again to remove" }).click();
  await expect(ownRow).toHaveCount(0);
  // Money coming back can follow a loan (owner, 28 Dec 2026: a loan from
  // your own savings): it's what's left, and a payment lowers it too.
  await go("/cards");
  await page.getByRole("button", { name: "Add a credit" }).click();
  const selfCredit = page.getByRole("dialog", { name: "Money coming back" });
  await selfCredit.getByLabel("What is it").fill("Self loan");
  await selfCredit.getByLabel("Amount").fill("1000");
  await selfCredit.getByRole("button", { name: "Save" }).click();
  await page.getByRole("button", { name: "Update Self loan" }).click();
  const selfSheet = page.getByRole("dialog", { name: "Update Self loan" });
  await selfSheet
    .getByLabel("Pay yourself back (optional)")
    .selectOption({ label: "Friend loan (₹25,000 left)" });
  await expect(selfSheet).toContainText("Payments you log there lower it too.");
  await selfSheet.getByRole("button", { name: "Save" }).click();
  const selfRow = page.getByRole("button", { name: "Update Self loan" });
  await expect(selfRow).toContainText("₹25,000");
  await expect(selfRow).toContainText("Follows Friend loan");
  await go("/goals");
  await friendLoan.click();
  await payments.getByRole("button", { name: "Log payment" }).click();
  await payments.getByLabel("Amount paid").fill("4000");
  await payments.getByRole("button", { name: "Log payment" }).click();
  await expect(friendSummary).toContainText("₹21,000 left to pay");
  await go("/cards");
  await expect(selfRow).toContainText("₹21,000");
  await page.screenshot({
    path: "test-results/self-loan-375.png",
    fullPage: true,
  });
  // Unlink, remove, and put the payment back for what follows.
  await selfRow.click();
  await selfSheet
    .getByLabel("Pay yourself back (optional)")
    .selectOption({ label: "No" });
  await selfSheet.getByRole("button", { name: "Save" }).click();
  await expect(selfRow).not.toContainText("Follows");
  await selfRow.click();
  await selfSheet.getByRole("button", { name: "Remove" }).click();
  await selfSheet.getByRole("button", { name: "Tap again to remove" }).click();
  await expect(selfRow).toHaveCount(0);
  // Adding money coming back can make its loan on Goals in one go.
  await page.getByRole("button", { name: "Add a credit" }).click();
  await selfCredit.getByLabel("What is it").fill("Savings loan");
  await selfCredit.getByLabel("Amount").fill("5000");
  await selfCredit
    .getByLabel("Pay yourself back (optional)")
    .selectOption({ label: "New loan on Goals" });
  await selfCredit.getByRole("button", { name: "Save" }).click();
  const savingsRow = page.getByRole("button", { name: "Update Savings loan" });
  await expect(savingsRow).toContainText("Follows Savings loan");
  await go("/goals");
  const savingsLoan = page.getByRole("button", {
    name: "Manage Savings loan",
  });
  await expect(savingsLoan).toContainText("₹5,000");
  // Deleting the loan leaves the money coming back on its own; remove it.
  await savingsLoan.click();
  await page.getByRole("button", { name: "Edit loan" }).click();
  await page.getByRole("button", { name: "Delete loan" }).click();
  await page.getByRole("button", { name: "Delete loan for good" }).click();
  await expect(savingsLoan).toHaveCount(0);
  await go("/cards");
  await savingsRow.click();
  const savingsSheet = page.getByRole("dialog", {
    name: "Update Savings loan",
  });
  await savingsSheet.getByRole("button", { name: "Remove" }).click();
  await savingsSheet
    .getByRole("button", { name: "Tap again to remove" })
    .click();
  await expect(savingsRow).toHaveCount(0);
  await go("/goals");
  await friendLoan.click();
  await log.getByRole("button", { name: /^Remove the / }).click();
  await log.getByRole("button", { name: /^Tap again to remove/ }).click();
  await expect(friendSummary).toContainText("₹25,000 left to pay");
  await page.getByRole("button", { name: "Close", exact: true }).click();
  // Goals show status only: no SIP lines.
  await page.goto("/goals");
  await page.getByRole("button", { name: /^House/ }).click();
  await expect(
    page.getByRole("link", { name: /a month from your SIPs/ }),
  ).toHaveCount(0);

  // A fund: a set amount each month, no target or date. Budget sets it
  // aside from Save and invest.
  await quick("New goal");
  await page.getByRole("button", { name: /^Fund/ }).click();
  await expect(page.getByLabel("How much do you need?")).toHaveCount(0);
  await expect(page.getByLabel("By when?")).toHaveCount(0);
  await page.getByLabel("Name").fill("Fun fund");
  await page.getByLabel("Each month").fill("3000");
  await page.getByRole("button", { name: "Create goal" }).click();
  const funFund = page.getByRole("button", { name: /^Fun fund/ });
  await expect(funFund).toContainText("₹0 saved · ₹3,000 a month");
  await expect(funFund.getByRole("progressbar")).toHaveCount(0);
  await page.goto("/goals/budget");
  await expect(
    page.getByRole("button", { name: "Edit Fun fund amounts" }),
  ).toBeVisible();

  await page.goto("/goals/budget");
  await page.getByRole("link", { name: "Goals", exact: true }).first().click();

  // Removed pages and old bookmarks return to Goals.
  await expect(
    page.getByRole("link", { name: "Your plan", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "Order essentials", exact: true }),
  ).toHaveCount(0);
  for (const old of ["/goals/plan", "/goals/order", "/goals/roadmap"]) {
    await page.goto(old);
    await expect(page).toHaveURL(/\/goals$/);
  }
  await page.goto("/liabilities/cards");
  await expect(page).toHaveURL(/\/cards$/);
  await page.goto("/liabilities");
  await expect(page).toHaveURL(/\/goals$/);

  // Removed salary-coverage links safely return to Budget.
  await page.goto("/goals/salary");
  await expect(page).toHaveURL(/\/goals\/budget$/);
  await expect(page.getByText(/^Covered till salary/)).toHaveCount(0);

  // Net worth's old links go to Goals.
  for (const old of ["/assets", "/assets/net-worth", "/portfolio"]) {
    await page.goto(old);
    await expect(page).toHaveURL(/\/goals$/);
  }
  await expect(page.getByRole("group", { name: "Net worth" })).toBeVisible();
  await expect(
    page.getByRole("region", { name: "What you owe" }),
  ).toBeVisible();

  // Household and the account with Mom: log a spend that counts with Mom,
  // Quick add two more with AI (checked, then saved together), and settle.
  await page.goto("/cards/household");
  await expect(page.getByText("All square")).toBeVisible();
  await page.getByRole("button", { name: "Log", exact: true }).click();
  const hh = page.getByRole("dialog", { name: "Household" });
  await hh.getByRole("radio", { name: "I paid" }).click();
  await hh.getByLabel("Amount").fill("2000");
  await hh.getByRole("button", { name: "Appliance" }).click();
  // Square with Mom, so Count with Mom starts off.
  await expect(hh.getByLabel(/Count with Mom/)).not.toBeChecked();
  await hh.getByLabel(/Count with Mom/).check();
  await expect(hh.getByText("After this: Mom owes you ₹2,000")).toBeVisible();
  await hh.getByRole("button", { name: "Save", exact: true }).click();
  await expect(hh).toHaveCount(0);
  await expect(page.getByText("Mom owes you ₹2,000")).toBeVisible();
  // Quick add uses AI, so it needs Ask on (turned off again below).
  await page.goto("/settings");
  await page.getByRole("button", { name: "Turn Ask on" }).click();
  await expect(
    page.getByRole("button", { name: "Turn Ask off" }),
  ).toBeVisible();
  await page.goto("/cards/household");
  await page.getByRole("button", { name: "Quick add" }).click();
  const qa = page.getByRole("dialog", { name: "Quick add" });
  await qa
    .getByLabel("What happened?")
    .fill("Ordered a mixer 3200, Mom bought groceries 1500");
  await qa.getByRole("button", { name: "Make logs" }).click();
  await expect(qa.getByLabel("Log 1 note")).toHaveValue("Mixer");
  await expect(qa.getByLabel("Log 2 kind")).toHaveValue("mom_paid");
  await qa.getByRole("button", { name: "Save all (2 logs)" }).click();
  await expect(qa).toHaveCount(0);
  // The mixer is only tracked (Count with Mom off); Mom paid 1,500.
  await expect(page.getByText("Mom owes you ₹500")).toBeVisible();
  await expect(page.getByText("₹6,700 spent, ₹1,500 by Mom")).toBeVisible();
  await page.screenshot({
    path: "test-results/household-375.png",
    fullPage: true,
  });
  // Mom owes you shows under Credit on Status, with Settle.
  await page.goto("/cards");
  await expect(
    page.getByRole("link", { name: "Open Household" }),
  ).toBeVisible();
  await page
    .getByRole("region", { name: "Household" })
    .screenshot({ path: "test-results/household-row.png" });
  await page.getByRole("button", { name: "Settle with Mom" }).click();
  const settle = page.getByRole("dialog", { name: "Household" });
  await expect(
    settle.getByRole("radio", { name: "Took off her monthly money" }),
  ).toHaveAttribute("aria-checked", "true");
  await expect(settle.getByText("After this: All square")).toBeVisible();
  await settle.getByRole("button", { name: "Save", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Settle with Mom" }),
  ).toHaveCount(0);
  await page.goto("/settings");
  await page.getByRole("button", { name: "Turn Ask off" }).click();
  await expect(page.getByRole("button", { name: "Turn Ask on" })).toBeVisible();

  // Home card: its spends show on Household by themselves, Unallocated (in
  // yellow) until given a type. One not for the home can be removed.
  await page.goto("/cards/household");
  await page.getByLabel("Home card").selectOption({ label: "Regalia Gold" });
  await expect(
    page.getByText(/Its spends show here by themselves/),
  ).toBeVisible();
  {
    const db = createClient(SUPABASE_URL, SECRET, {
      auth: { persistSession: false },
    });
    const { data: card } = await db
      .from("credit_cards")
      .select("id,user_id")
      .eq("label", "Regalia Gold")
      .order("created_at", { ascending: false })
      .limit(1)
      .single();
    const at = new Date(Date.now() + 1000).toISOString();
    const { error } = await db.from("card_transactions").insert(
      [
        ["BIGBASKET", 750],
        ["MOVIE TICKETS", 400],
      ].map(([merchant, amount], i) => ({
        user_id: card!.user_id,
        card_id: card!.id,
        amount,
        merchant,
        happened_at: at,
        source_id: `e2e-home-${i}`,
      })),
    );
    if (error) throw error;
  }
  await page.reload();
  await expect(page.getByText("Mom owes you ₹1,150")).toBeVisible();
  await expect(
    page.getByRole("button", { name: /^Change BIGBASKET/ }),
  ).toContainText("Unallocated");
  await page.getByRole("button", { name: /^Change MOVIE TICKETS/ }).click();
  await page.getByRole("button", { name: "Not a home spend" }).click();
  await page.getByRole("button", { name: "Tap again to remove" }).click();
  await expect(page.getByText("Mom owes you ₹750")).toBeVisible();
  await page.getByRole("button", { name: /^Change BIGBASKET/ }).click();
  const homeSpend = page.getByRole("dialog", { name: "Change log" });
  await homeSpend.getByRole("button", { name: "House", exact: true }).click();
  await homeSpend.getByRole("button", { name: "Save changes" }).click();
  await expect(homeSpend).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: /^Change BIGBASKET/ }),
  ).not.toContainText("Unallocated");
  // Back to square for the steps after: remove it and drop the home card.
  await page.getByRole("button", { name: /^Change BIGBASKET/ }).click();
  await page.getByRole("button", { name: "Not a home spend" }).click();
  await page.getByRole("button", { name: "Tap again to remove" }).click();
  await expect(page.getByText("All square")).toBeVisible();
  await page.getByLabel("Home card").selectOption({ label: "None" });

  // Backup: Status nudges until there's one this month; Settings downloads
  // every table as CSVs in one .zip.
  await page.goto("/cards");
  await expect(page.getByText("Time for this month's backup.")).toBeVisible();
  await page.goto("/settings");
  const backup = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download backup" }).click();
  const file = await backup;
  expect(file.suggestedFilename()).toMatch(
    /^tracker-backup-\d{4}-\d{2}-\d{2}\.zip$/,
  );
  const zip = (await import("node:fs")).readFileSync((await file.path())!);
  expect(zip.subarray(0, 4).toString("hex")).toBe("504b0304");
  expect(zip.toString("utf8")).toContain("goals.csv");
  expect(zip.toString("utf8")).toContain("Close my loan");
  await page.reload();
  await expect(page.getByText(/Last backup \d/)).toBeVisible();
  await page.goto("/cards");
  await expect(page.getByText("Time for this month's backup.")).toHaveCount(0);
  await page.goto("/settings");
  // Phone notifications: the e2e build has no push keys, so it says so.
  await expect(
    page.getByRole("heading", { name: "Phone notifications" }),
  ).toBeVisible();
  await expect(
    page.getByText(
      "Not set up yet: the app needs its notification keys first.",
    ),
  ).toBeVisible();

  // Theme from Settings.
  await page.getByRole("link", { name: "Settings" }).click();
  // Automatic follows the phone: White in light mode, Black in dark mode.
  const savedAuto = page.waitForResponse(
    (r) => r.request().method() === "POST",
  );
  await page.getByRole("radio", { name: "Automatic" }).click();
  await savedAuto;
  await expect(page.locator("html")).toHaveAttribute("data-theme", "white");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "black");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "black");
  await page.emulateMedia({ colorScheme: "light" });
  const savedBeige = page.waitForResponse(
    (r) => r.request().method() === "POST",
  );
  await page.getByRole("radio", { name: "Beige" }).click();
  await savedBeige;
  await expect(
    page.getByRole("radiogroup", { name: "Accent colour" }).getByRole("radio"),
  ).toHaveCount(11);
  // Saved as you tap: no Save button.
  const savedLook = page.waitForResponse(
    (r) => r.request().method() === "POST",
  );
  await page.getByRole("radio", { name: "Plum" }).click();
  await savedLook;
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "beige");
  await expect(page.locator("html")).toHaveAttribute("data-accent", "plum");
  await page.screenshot({
    path: "test-results/settings-375.png",
    fullPage: true,
  });

  // A second card, to swipe between.
  await go("/cards?do=card");
  await page.getByLabel("Card name").fill("Second card");
  await page.getByLabel("Bill day").fill("5");
  await page.getByLabel("Due day").fill("25");
  await page.getByRole("button", { name: "Save card", exact: true }).click();
  await expect(
    page.getByRole("link", { name: "Open Second card" }),
  ).toBeVisible();
  // Swiping back to the start: the first card snaps 16px in from the edge,
  // the page's gutter, not flush against the screen.
  const faces = page.getByRole("list", { name: "Card faces" });
  await expect(faces.getByRole("listitem")).toHaveCount(2);
  await faces.evaluate((el) => {
    el.scrollLeft = 40;
  });
  await page.waitForTimeout(400);
  await faces.evaluate((el) => {
    el.scrollLeft = 6;
  });
  await page.waitForTimeout(600);
  const firstLeft = await faces
    .getByRole("listitem")
    .first()
    .evaluate((e) => Math.round(e.getBoundingClientRect().left));
  expect(firstLeft).toBe(16);

  // Wishlist (its own tab) is a buying plan (owner, 26 Dec 2026): Personal
  // left till salary and the pot on top, your order of things, then each
  // want in the month it fits with a verdict. The type is picked from the
  // name as you type. Make it a goal fills a new goal.
  await page.goto("/goals");
  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Wishlist", exact: true })
    .click();
  await expect(page).toHaveURL(/\/wishlist$/);
  const about = page.getByRole("region", { name: "About your wishlist" });
  // Just what the wants are worth, and the pot (owner, 26 Dec 2026).
  await expect(about).toContainText("Your wants are worth");
  await expect(about).not.toContainText("Personal left");
  await expect(about).toContainText("Not started");
  await expect(page.getByText("Nothing on your wishlist yet.")).toBeVisible();
  await page.getByRole("button", { name: "Add a want" }).click();
  const sheet = page.getByRole("dialog", { name: "Add to your wishlist" });
  await sheet.getByLabel("What do you want?").fill("Electric guitar");
  // "guitar" picks Hobby on its own.
  await expect(sheet.getByRole("radio", { name: "Hobby" })).toBeChecked();
  await expect(
    sheet.getByRole("radio", { name: "Nice to have" }),
  ).toBeChecked();
  await sheet.getByLabel("Rough price").fill("40000");
  await sheet.getByRole("button", { name: "Save" }).click();
  const guitar = page.getByRole("button", { name: /^Electric guitar/ });
  await expect(about).toContainText("₹40,000");
  await expect(about).toContainText("1 want");
  await expect(
    page.getByRole("heading", { name: "Your order of things" }),
  ).toBeVisible();
  // Opened: what it costs you, and the buttons.
  await guitar.click();
  await expect(
    page.getByRole("group", { name: "What Electric guitar costs you" }),
  ).toContainText("Wanted for");
  await page.screenshot({
    path: "test-results/wishlist-375.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Edit Electric guitar" }).click();
  await expect(page.getByRole("dialog", { name: "Edit want" })).toBeVisible();
  await page.getByRole("link", { name: "Make it a goal" }).click();
  await expect(page).toHaveURL(/\/goals\/new\?/);
  await page.getByRole("button", { name: /^Something else/ }).click();
  await expect(page.getByLabel("Name")).toHaveValue("Electric guitar");
  await page.getByText("No fixed date: tell me when I'll get there").click();
  await page.getByRole("button", { name: "Create goal" }).click();
  await expect(page).toHaveURL(/\/goals\?open=/);
  await expect(
    page.getByRole("button", { name: /^Electric guitar/ }).first(),
  ).toBeVisible();
  await page.goto("/wishlist");
  await expect(page.getByText("Past wants (1)")).toBeVisible();
  await expect(page.getByText("Nothing on your wishlist yet.")).toBeVisible();

  // The Wishlist pot: a prefilled amount, what Personal becomes, Save. It
  // goes on Budget as a Wishlist pot line.
  await about.getByRole("button", { name: "Start a pot" }).click();
  const potSheet = page.getByRole("dialog", { name: "Wishlist pot" });
  await expect(potSheet).toContainText("Suggested:");
  await expect(potSheet.getByLabel("A month")).not.toHaveValue("");
  await potSheet.getByLabel("A month").fill("5000");
  await expect(potSheet).toContainText("Personal becomes");
  await potSheet.getByRole("button", { name: "Save" }).click();
  await expect(potSheet).toHaveCount(0);
  await expect(about).toContainText("₹5,000 a month");
  await expect(about).toContainText("Fills from your next salary");

  // A Really want gets a star. Bought from its row; "Was it worth it?" waits
  // two weeks, with Rate it now before that.
  await page.getByRole("button", { name: "Add a want" }).click();
  await sheet.getByLabel("What do you want?").fill("Headphones");
  await sheet.getByText("Gadget", { exact: true }).click();
  await sheet.getByText("Really want", { exact: true }).click();
  await sheet.getByLabel("Rough price").fill("800");
  await page.screenshot({ path: "test-results/wishlist-sheet-375.png" });
  await sheet.getByRole("button", { name: "Save" }).click();
  const phones = page.getByRole("button", { name: /^Headphones/ });
  await expect(phones).toContainText("(really want)");
  await phones.click();
  await page.getByRole("button", { name: "Bought Headphones" }).click();
  await expect(phones).toHaveCount(0);
  await page.getByText("Past wants (2)").click();
  await expect(
    page.getByText(/^Bought · asks if it was worth it on /),
  ).toBeVisible();
  await page.getByRole("button", { name: /Rate Headphones now$/ }).click();
  await page
    .getByRole("group", { name: "Was Headphones worth it?" })
    .getByRole("button", { name: "Worth it", exact: true })
    .click();
  await expect(page.getByText("Bought · worth it")).toBeVisible();
  await page.screenshot({ path: "test-results/wishlist-past-375.png" });

  // Archive keeps the want in Past wants; Put back returns it to the list.
  await page.getByRole("button", { name: "Add a want" }).click();
  await sheet.getByLabel("What do you want?").fill("Smart watch");
  await sheet.getByText("Gadget", { exact: true }).click();
  await sheet.getByRole("button", { name: "Save" }).click();
  const watch = page.getByRole("button", { name: /^Smart watch/ });
  await expect(watch).toContainText("Add a rough price to plan it");
  await watch.click();
  await page.getByRole("button", { name: "Edit Smart watch" }).click();
  await page.getByRole("button", { name: "Archive", exact: true }).click();
  await expect(watch).toHaveCount(0);
  await expect(page.getByText("Past wants (3)", { exact: true })).toBeVisible();
  await expect(page.getByText("Archived", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Put back: Smart watch" }).click();
  await expect(watch).toBeVisible();
  await expect(page.getByText("Past wants (2)", { exact: true })).toBeVisible();

  // Archived again, then added again from the add sheet: it comes back
  // counted twice. (Its row is still open from before.)
  if ((await watch.getAttribute("aria-expanded")) !== "true")
    await watch.click();
  await page.getByRole("button", { name: "Edit Smart watch" }).click();
  await page.getByRole("button", { name: "Archive", exact: true }).click();
  await expect(watch).toHaveCount(0);
  await page.getByRole("button", { name: "Add a want" }).click();
  await sheet.getByLabel("What do you want?").fill("smart");
  await sheet.getByRole("button", { name: "Add Smart watch again" }).click();
  await expect(sheet).toHaveCount(0);
  await expect(watch).toContainText("2×");

  // Stopping the pot gives the money back to Personal.
  await about.getByRole("button", { name: "Change the pot" }).click();
  await potSheet.getByRole("button", { name: "Stop the pot" }).click();
  await potSheet
    .getByRole("button", { name: "Tap again to stop the pot" })
    .click();
  await expect(about).toContainText("Not started");

  // The Status card: Overall a day till salary.
  await page.goto("/cards");
  const paceCard = page.getByRole("region", { name: "Status" });
  await expect(
    paceCard.getByRole("group", { name: "Spending pace" }),
  ).toContainText(/a day • \d+ days? until salary/);
  // The label sits in the card's top right corner.
  await expect(paceCard).toContainText(/On track|Slow down/);
  await page.screenshot({ path: "test-results/status-pace-375.png" });

  // Laptop: a sidebar replaces the bottom tab bar, and Status spreads out.
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/cards");
  const sidebar = page.locator("aside");
  await expect(sidebar).toBeVisible();
  await expect(
    // The four sections, plus Spending and Household under Status.
    page.getByRole("navigation", { name: "Main" }).getByRole("link"),
  ).toHaveCount(6);
  await expect(sidebar.getByRole("link", { name: "Status" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(
    sidebar.getByRole("button", { name: "Add or update" }),
  ).toHaveCount(0);
  // A main column (the summary, then Debit) and a side column that
  // starts level with the summary, then the cards across the bottom.
  const heroBox = await page
    .getByRole("region", { name: "Status" })
    .boundingBox();
  const debitBox = await page
    .getByRole("heading", { name: "Debit", exact: true })
    .boundingBox();
  const creditBox = await page
    .getByRole("heading", { name: "Credit", exact: true })
    .boundingBox();
  expect(debitBox!.y).toBeGreaterThan(heroBox!.y + heroBox!.height);
  expect(creditBox!.x).toBeGreaterThan(heroBox!.x + heroBox!.width);
  const cardsBox = await page
    .getByRole("list", { name: "Card faces" })
    .boundingBox();
  expect(cardsBox!.y).toBeGreaterThan(debitBox!.y);
  expect(cardsBox!.width).toBeGreaterThan(heroBox!.width);
  await page.screenshot({ path: "test-results/status-1280.png" });
  // Spending opens from the sidebar, with both groupings in view (no tabs).
  await sidebar.getByRole("link", { name: "Spending" }).click();
  await expect(page).toHaveURL(/\/cards\/spends$/);
  await expect(sidebar.getByRole("link", { name: "Spending" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(
    page.getByRole("heading", { name: "By category" }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "By card" })).toBeVisible();
  await expect(page.getByRole("tab")).toHaveCount(0);
  // Budget: where the salary goes, across the top.
  await page.goto("/goals/budget");
  await expect(
    page.getByRole("region", { name: "Personal" }).getByText("Save and invest"),
  ).toBeVisible();
  await page.screenshot({ path: "test-results/budget-1280.png" });
  // Goals: net worth on top, goals on the left, what you own on the right.
  await page.goto("/goals");
  await expect(page.getByRole("group", { name: "Net worth" })).toBeVisible();
  const goalsBox = await page
    .getByRole("heading", { name: "Goals", level: 2 })
    .boundingBox();
  const ownBox = await page
    .getByRole("heading", { name: "What you own" })
    .boundingBox();
  expect(ownBox!.x).toBeGreaterThan(goalsBox!.x + goalsBox!.width);
  // What you owe sits under the goals, so both columns end close together.
  const oweBox = await page
    .getByRole("heading", { name: "What you owe" })
    .boundingBox();
  expect(oweBox!.x).toBeLessThan(ownBox!.x);
  expect(oweBox!.y).toBeGreaterThan(goalsBox!.y);
  await page.screenshot({
    path: "test-results/goals-1280.png",
    fullPage: true,
  });
  // Budget's Add to Debit: every line goes in once a month, to tick
  // off on Status. A second press is refused.
  await page.goto("/goals/budget");
  await page.getByRole("button", { name: "Add to Debit" }).click();
  await expect(
    page.getByText(/bills \(₹[\d,]+\) added to Debit/),
  ).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Add to Debit" }).click();
  await expect(
    page.getByText("This month's bills are already in Debit."),
  ).toBeVisible();
  await page.goto("/cards");
  await expect(
    page.getByRole("list", { name: "To pay" }).getByText("Personal"),
  ).toBeVisible();
});
