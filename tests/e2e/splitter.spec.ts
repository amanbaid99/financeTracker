// The Splitter (1 Jan 2027): the owner keeps a ledger with a person, the
// person gets a Splitter-only login, and both add to it. LOCAL Supabase only.
import { createClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";

const SUPABASE_URL = process.env.SUPABASE_URL ?? "http://127.0.0.1:54321";
const SECRET = process.env.SUPABASE_SECRET_KEY!;
const MAILPIT = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";
const run = Date.now();
const owner = `split-owner-${run}@example.test`;
const member = `split-member-${run}@example.test`;
const admin = createClient(SUPABASE_URL, SECRET, {
  auth: { persistSession: false },
});

async function signInCode(to: string): Promise<string> {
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
      const code = (msg.Text + msg.HTML).match(/\b(\d{6,10})\b/)?.[1];
      if (code) return code;
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("No sign-in email arrived");
}

async function signIn(page: Page, email: string) {
  await page.goto("/login");
  await page.getByRole("checkbox", { name: /privacy policy/ }).check();
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByRole("button", { name: "Email me a sign-in code" }).click();
  await expect(page.getByText("Check your inbox")).toBeVisible();
  await page
    .getByLabel("Code from the email", { exact: true })
    .fill(await signInCode(email));
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

// A save refreshes the page; wait for it before the next step.
async function settle(page: Page) {
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.waitForLoadState("networkidle");
}

test.afterAll(async () => {
  const { data } = await admin.auth.admin.listUsers({ perPage: 1000 });
  for (const u of data.users.filter((u) =>
    [owner, member].includes(u.email ?? ""),
  ))
    await admin.auth.admin.deleteUser(u.id);
  await admin.from("app_admins").delete().eq("email", owner);
  await admin.from("allowed_emails").delete().in("email", [owner, member]);
});

test("the Splitter, shared with a Splitter-only login", async ({ browser }) => {
  // The owner is an admin, as the real owner is, so they can give a login.
  await admin.from("allowed_emails").insert({ email: owner });
  await admin.from("app_admins").insert({ email: owner });

  const ownerCtx = await browser.newContext({
    viewport: { width: 375, height: 800 },
  });
  const page = await ownerCtx.newPage();
  await signIn(page, owner);
  await expect(page).toHaveURL(/\/cards$/);
  const { data: users } = await admin.auth.admin.listUsers({ perPage: 1000 });
  const ownerId = users.users.find((u) => u.email === owner)!.id;
  await admin
    .from("profiles")
    .update({ name: "Aman Test" })
    .eq("user_id", ownerId);

  // The Splitter has its own tab.
  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Splitter" })
    .click();
  await expect(page).toHaveURL(/\/split$/);
  await expect(page.getByText("Split money with someone")).toBeVisible();

  // Add a person with a login.
  await page.getByRole("button", { name: "Add a person" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByLabel("Name").fill("Riya");
  await sheet.getByLabel("Their login email (optional)").fill(member);
  await sheet.getByRole("button", { name: "Save" }).click();
  await settle(page);
  await expect(page.getByRole("tab", { name: "Riya" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(page.getByTestId("split-balance")).toHaveText("All settled");

  // An expense by form: ₹1,801, I paid, half each. The odd rupee is mine.
  await page.getByRole("button", { name: "Add expense" }).click();
  await sheet.getByLabel("Title").fill("Dinner");
  await sheet.getByLabel("Amount").fill("1801");
  await expect(sheet.getByTestId("split-shares")).toHaveText(
    "You ₹901 · Riya ₹900",
  );
  // Unequally: type your share, the rest is theirs. Both choices show.
  await sheet.getByRole("radio", { name: "Unequally", exact: true }).click();
  await sheet.getByLabel("Your share").fill("200");
  await expect(sheet.getByTestId("split-shares")).toHaveText(
    "You ₹200 · Riya ₹1,601",
  );
  await sheet.screenshot({ path: "test-results/split-unequal.png" });
  await sheet.getByRole("radio", { name: "Equally", exact: true }).click();
  await expect(sheet.getByTestId("split-shares")).toHaveText(
    "You ₹901 · Riya ₹900",
  );
  await sheet.getByRole("button", { name: "Add" }).click();
  await settle(page);
  await expect(page.getByTestId("split-balance")).toHaveText("₹900");
  await expect(page.getByTestId("split-who")).toHaveText("Riya owes you");

  // Type it: the reading is checked, the made-up amount is dropped.
  await page
    .getByLabel("What happened")
    .fill("cab 600 she paid, half each. coffee 450 I paid for her");
  await page.getByRole("button", { name: "Read it" }).click();
  const read = page.getByRole("list", { name: "Read from your text" });
  await expect(read.getByRole("listitem")).toHaveCount(2);
  await expect(read).not.toContainText("777");
  await expect(read).toContainText("Cab · ₹600");
  await expect(read).toContainText("Riya paid · half each");
  await expect(read).toContainText("all Riya's");
  await page.screenshot({
    path: "test-results/split-read.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Save all 2" }).click();
  await page.waitForLoadState("networkidle");
  // 900 - 300 + 450.
  await expect(page.getByTestId("split-balance")).toHaveText("₹1,050");
  await expect(
    page.getByRole("list", { name: "Entries" }).getByRole("listitem"),
  ).toHaveCount(3);

  // It shows as Credit on Status, and counts in Overall.
  await page.goto("/cards");
  await expect(
    page.getByRole("link", { name: "Open the Splitter with Riya" }),
  ).toContainText("₹1,050");
  await page.screenshot({
    path: "test-results/split-status.png",
    fullPage: true,
  });

  // Change an entry: the cab was ₹700. Then remove the coffee.
  await page.goto("/split");
  await page.getByRole("button", { name: "Open Cab" }).click();
  await sheet.getByLabel("Amount").fill("700");
  await sheet.getByRole("button", { name: "Save" }).click();
  await settle(page);
  await expect(page.getByTestId("split-balance")).toHaveText("₹1,000");
  await page.getByRole("button", { name: "Open Coffee" }).click();
  await sheet.getByRole("button", { name: "Remove" }).click();
  await sheet.getByRole("button", { name: "Yes, remove" }).click();
  await settle(page);
  await expect(page.getByTestId("split-balance")).toHaveText("₹550");

  // Tag one of your spends: a ₹2,000 UPI payment today.
  const spend = await admin
    .from("bank_transactions")
    .insert({
      user_id: ownerId,
      amount: 2000,
      kind: "debit",
      party: "THE GOOD RESTAURANT",
      happened_at: new Date().toISOString(),
      source_id: `e2e-split-${run}`,
    })
    .select("id")
    .single();
  expect(spend.error).toBeNull();
  await page.reload();
  await page.getByRole("button", { name: "Add expense" }).click();
  await sheet.getByLabel("Title").fill("Lunch");
  await sheet.getByLabel("Amount").fill("2000");
  await sheet.getByRole("checkbox", { name: /THE GOOD RESTAURANT/ }).click();
  await page.screenshot({ path: "test-results/split-sheet.png" });
  await sheet.getByRole("button", { name: "Add" }).click();
  await settle(page);
  await expect(page.getByTestId("split-balance")).toHaveText("₹1,550");
  await page.goto("/split");
  await page.screenshot({
    path: "test-results/split-owner.png",
    fullPage: true,
  });

  // The member signs in: only the shared ledger, no tabs, no other pages.
  const memberCtx = await browser.newContext({
    viewport: { width: 375, height: 800 },
  });
  const her = await memberCtx.newPage();
  await signIn(her, member);
  await expect(her).toHaveURL(/\/shared$/);
  await expect(her.getByRole("navigation", { name: "Main" })).toHaveCount(0);
  await expect(her.getByTestId("split-balance")).toHaveText("₹1,550");
  await expect(her.getByTestId("split-who")).toHaveText("You owe Aman");
  await expect(her.getByText("from your spends")).toHaveCount(0);
  await her.screenshot({
    path: "test-results/split-member.png",
    fullPage: true,
  });
  for (const path of [
    "/cards",
    "/goals",
    "/net-worth",
    "/settings",
    "/split",
  ]) {
    await her.goto(path);
    await expect(her).toHaveURL(/\/shared$/);
  }
  await expect(her.getByRole("tab", { name: "Riya" })).toHaveCount(0);

  // She pays back ₹1,000 with Settle up.
  await her.getByRole("button", { name: "Settle up" }).click();
  const hers = her.getByRole("dialog");
  await hers.getByLabel("Amount").fill("1000");
  await expect(
    hers.getByRole("radio", { name: "You paid Aman" }),
  ).toHaveAttribute("aria-checked", "true");
  await hers.getByRole("button", { name: "Add" }).click();
  await settle(her);
  await expect(her.getByTestId("split-balance")).toHaveText("₹550");

  // The owner sees it.
  await page.goto("/split");
  await expect(page.getByTestId("split-balance")).toHaveText("₹550");
  await expect(page.getByText("Riya paid you ₹1,000")).toBeVisible();

  // Taking her login away closes the ledger to her.
  await page.getByRole("button", { name: "Change Riya" }).click();
  await sheet.getByLabel("Their login email (optional)").fill("");
  await sheet.getByRole("button", { name: "Save" }).click();
  await settle(page);
  await her.goto("/shared");
  await expect(her).not.toHaveURL(/\/shared$/);

  // A share link opens the ledger with no login at all.
  const shareBox = page.getByRole("region", { name: "Share link" });
  await shareBox.getByRole("button", { name: "Make a link" }).click();
  const url = shareBox.getByTestId("share-url");
  await expect(url).toContainText("/s/");
  const link = new URL((await url.textContent())!).pathname;
  const anonCtx = await browser.newContext({
    viewport: { width: 375, height: 800 },
  });
  const anon = await anonCtx.newPage();
  await anon.goto(link);
  await expect(anon).toHaveURL(new RegExp(`${link}$`));
  await expect(anon.getByTestId("split-balance")).toHaveText("₹550");
  await expect(anon.getByTestId("split-who")).toHaveText("You owe Aman");
  await expect(anon.locator('link[rel="manifest"]')).toHaveAttribute(
    "href",
    `${link}/manifest`,
  );
  const manifest = await (await anon.request.get(`${link}/manifest`)).json();
  expect(manifest.start_url).toBe(link);
  // She adds a ₹400 coffee she paid for, split equally: she's owed ₹200.
  await anon.getByRole("button", { name: "Add expense" }).click();
  const anonSheet = anon.getByRole("dialog");
  await anonSheet.getByLabel("Amount").fill("400");
  await anonSheet.getByLabel("Title").fill("Coffee");
  await anonSheet.getByRole("button", { name: "Add" }).click();
  await settle(anon);
  await expect(anon.getByTestId("split-balance")).toHaveText("₹350");
  await anon.screenshot({
    path: "test-results/split-link.png",
    fullPage: true,
  });
  // Nothing else opens without a login.
  await anon.goto("/cards");
  await expect(anon).toHaveURL(/\/login/);
  await page.goto("/split");
  await expect(page.getByTestId("split-balance")).toHaveText("₹350");
  await page.screenshot({
    path: "test-results/split-share.png",
    fullPage: true,
  });
  // Turned off, the link stops working.
  await shareBox.getByRole("button", { name: "Turn off" }).click();
  await expect(
    shareBox.getByRole("button", { name: "Make a link" }),
  ).toBeVisible();
  await anon.goto(link);
  await expect(anon.getByTestId("split-balance")).toHaveCount(0);

  // Add from your spends (owner, 2 Jan 2027): the latest 50, 10 a page,
  // ticks kept across pages. The tagged lunch is already in.
  const base = Date.now();
  const shops = await admin
    .from("bank_transactions")
    .insert(
      Array.from({ length: 12 }, (_, i) => ({
        user_id: ownerId,
        amount: 100 + i,
        kind: "debit",
        party: `SHOP ${i + 1}`,
        happened_at: new Date(base + (i + 1) * 60_000).toISOString(),
        source_id: `e2e-pick-${run}-${i}`,
      })),
    )
    .select("id");
  expect(shops.error).toBeNull();
  await page.goto("/split");
  await page.getByRole("link", { name: "Add from your spends" }).click();
  await expect(
    page.getByRole("heading", { name: "Add from your spends" }),
  ).toBeVisible();
  const list = page.getByRole("list", { name: "Your spends" });
  await expect(list.getByRole("checkbox")).toHaveCount(10);
  await list.getByRole("checkbox", { name: /^SHOP 12, ₹111/ }).click();
  await page.getByRole("button", { name: "Older" }).click();
  await expect(page.getByText("Page 2 of 2")).toBeVisible();
  await expect(
    list.getByRole("checkbox", { name: /THE GOOD RESTAURANT/ }),
  ).toBeDisabled();
  await expect(list).toContainText("Added to Riya");
  await list.getByRole("checkbox", { name: /^SHOP 1, ₹100/ }).click();
  await page.getByRole("radio", { name: "All Riya's" }).click();
  await expect(page.getByTestId("pick-summary")).toHaveText(
    "2 spends, ₹211. Riya owes you ₹211.",
  );
  await page.screenshot({ path: "test-results/split-pick.png" });
  await page.getByRole("button", { name: "Add 2 to Riya" }).click();
  await expect(page).toHaveURL(/\/split$/);
  await expect(page.getByTestId("split-balance")).toHaveText("₹561");

  await admin.from("bank_transactions").delete().eq("id", spend.data!.id);
  await admin
    .from("bank_transactions")
    .delete()
    .in(
      "id",
      shops.data!.map((r) => r.id),
    );
  await ownerCtx.close();
  await memberCtx.close();
  await anonCtx.close();
});
