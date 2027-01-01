// Verifies Row Level Security with two real users against a Supabase project.
// Run against the LOCAL stack only: it creates and deletes users.
//   npm run test:rls
// Needs SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY and SUPABASE_SECRET_KEY.

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Database } from "@/lib/supabase/database.types";

const url = process.env.SUPABASE_URL ?? "http://127.0.0.1:54321";
const anonKey = process.env.SUPABASE_PUBLISHABLE_KEY!;
const secretKey = process.env.SUPABASE_SECRET_KEY!;

const run = Date.now();
const emailA = `rls-a-${run}@example.test`;
const emailB = `rls-b-${run}@example.test`;
const password = `pw-${run}-Secret!`;

type Client = SupabaseClient<Database>;
let admin: Client;
let a: Client;
let b: Client;
let idA = "";
let idB = "";

async function signedIn(email: string): Promise<Client> {
  const c = createClient<Database>(url, anonKey, {
    auth: { persistSession: false },
  });
  const { error } = await c.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return c;
}

beforeAll(async () => {
  if (!anonKey || !secretKey)
    throw new Error("Set SUPABASE_PUBLISHABLE_KEY and SUPABASE_SECRET_KEY");
  admin = createClient<Database>(url, secretKey, {
    auth: { persistSession: false },
  });
  await admin
    .from("allowed_emails")
    .insert([{ email: emailA }, { email: emailB }]);
  const ua = await admin.auth.admin.createUser({
    email: emailA,
    password,
    email_confirm: true,
  });
  const ub = await admin.auth.admin.createUser({
    email: emailB,
    password,
    email_confirm: true,
  });
  if (ua.error || ub.error) throw ua.error ?? ub.error;
  idA = ua.data.user!.id;
  idB = ub.data.user!.id;
  a = await signedIn(emailA);
  b = await signedIn(emailB);
});

afterAll(async () => {
  for (const id of [idA, idB])
    if (id) await admin.auth.admin.deleteUser(id).catch(() => {});
  await admin.from("allowed_emails").delete().in("email", [emailA, emailB]);
});

describe("allocation plan history", () => {
  it("keeps history owner-scoped and immutable", async () => {
    const insert = await a
      .from("allocation_plans")
      .insert({
        engine_version: "test",
        input_revision: "test",
        inputs: {},
        result: {},
      })
      .select("id")
      .single();
    expect(insert.error).toBeNull();
    const other = await b
      .from("allocation_plans")
      .select("id")
      .eq("id", insert.data!.id);
    expect(other.data).toEqual([]);
    const spoof = await b.from("allocation_plans").insert({
      user_id: idA,
      engine_version: "test",
      input_revision: "test",
      inputs: {},
      result: {},
    });
    expect(spoof.error).toBeTruthy();
    expect(
      (
        await a
          .from("allocation_plans")
          .update({ result: { changed: true } })
          .eq("id", insert.data!.id)
      ).error,
    ).toBeTruthy();
    expect(
      (await a.from("allocation_plans").delete().eq("id", insert.data!.id))
        .error,
    ).toBeTruthy();
  });
});

describe("invite list", () => {
  it("rejects signup for an email not on the list", async () => {
    const { error } = await admin.auth.admin.createUser({
      email: `stranger-${run}@example.test`,
      password,
      email_confirm: true,
    });
    expect(error).toBeTruthy();
  });

  it("users cannot read the invite list", async () => {
    const { data } = await a.from("allowed_emails").select("*");
    expect(data ?? []).toHaveLength(0);
  });

  it("creates a profile and settings row for each new user", async () => {
    const { data } = await a.from("profiles").select("user_id");
    expect(data).toEqual([{ user_id: idA }]);
  });
});

// Runs before "row level security", whose last test deletes user A.
describe("personal Radar", () => {
  let watchId = "";
  beforeAll(async () => {
    const access = await admin.from("radar_access").insert({ user_id: idA });
    if (access.error) throw access.error;
    const watch = await a
      .from("radar_watchlist")
      .insert({
        user_id: idA,
        exchange: "NSE",
        security_id: "123",
        symbol: "SYNTHETIC",
        name: "Synthetic research instrument",
        asset_type: "equity",
      })
      .select("id")
      .single();
    if (watch.error) throw watch.error;
    watchId = watch.data.id;
    const snapshot = await a.from("radar_snapshots").insert({
      user_id: idA,
      watch_id: watchId,
      source: "INDstocks",
      engine_version: "test",
      input_hash: "0".repeat(64),
      candles: [],
      analysis: {},
    });
    if (snapshot.error) throw snapshot.error;
  });
  it("only the entitled owner can read or manage the personal watchlist", async () => {
    expect((await a.from("radar_access").select("user_id")).data).toEqual([
      { user_id: idA },
    ]);
    expect((await b.from("radar_access").select("user_id")).data).toEqual([]);
    expect(
      (await b.from("radar_access").insert({ user_id: idB })).error,
    ).toBeTruthy();
    for (const table of ["radar_watchlist", "radar_snapshots"] as const) {
      expect((await b.from(table).select("id")).data).toEqual([]);
      expect((await a.from(table).select("id")).data?.length).toBeGreaterThan(
        0,
      );
    }
    expect(
      (
        await b.from("radar_watchlist").insert({
          user_id: idB,
          exchange: "NSE",
          security_id: "321",
          symbol: "SYNTHETIC",
          name: "Synthetic",
          asset_type: "equity",
        })
      ).error,
    ).toBeTruthy();
    expect(
      (
        await b
          .from("radar_watchlist")
          .update({ name: "Changed" })
          .eq("id", watchId)
          .select("id")
      ).data,
    ).toEqual([]);
    expect(
      (
        await b
          .from("radar_watchlist")
          .update({ holding_review: { targetSharePct: 100 } })
          .eq("id", watchId)
          .select("id")
      ).data,
    ).toEqual([]);
    expect((await b.rpc("radar_latest_snapshots")).data).toEqual([]);
    expect((await a.rpc("radar_latest_snapshots")).data?.length).toBe(1);
  });
  it("keeps rules opt-in and rejects invalid exit configurations", async () => {
    const own = await a
      .from("radar_watchlist")
      .select("rules_enabled,holding_confirmed")
      .eq("id", watchId)
      .single();
    expect(own.data).toEqual({
      rules_enabled: false,
      holding_confirmed: false,
    });
    expect(
      (
        await a
          .from("radar_watchlist")
          .update({ sell_above: 110 })
          .eq("id", watchId)
      ).error,
    ).toBeTruthy();
    expect(
      (
        await a
          .from("radar_watchlist")
          .update({ holding_confirmed: true, sell_above: 90, sell_below: 100 })
          .eq("id", watchId)
      ).error,
    ).toBeTruthy();
  });
  it("prevents ownership reassignment and cross-owner snapshot parents", async () => {
    await admin.from("radar_access").insert({ user_id: idB });
    try {
      expect(
        (
          await a
            .from("radar_watchlist")
            .update({ user_id: idB })
            .eq("id", watchId)
        ).error,
      ).toBeTruthy();
      expect(
        (
          await b.from("radar_snapshots").insert({
            user_id: idB,
            watch_id: watchId,
            source: "INDstocks",
            engine_version: "test",
            input_hash: "0".repeat(64),
            candles: [],
            analysis: {},
          })
        ).error,
      ).toBeTruthy();
    } finally {
      await admin.from("radar_access").delete().eq("user_id", idB);
    }
  });
});

describe("personal ratio budget", () => {
  it("keeps each saved plan private and prevents changing its owner", async () => {
    const plan = { version: 1, salary: 100000, buckets: [] };
    const inserted = await a
      .from("budget_ratio_plans")
      .upsert({ user_id: idA, plan });
    expect(inserted.error).toBeNull();
    const own = await a
      .from("budget_ratio_plans")
      .select("plan")
      .eq("user_id", idA)
      .single();
    expect(own.error).toBeNull();
    expect(own.data?.plan).toEqual(plan);
    const other = await b
      .from("budget_ratio_plans")
      .select("user_id")
      .eq("user_id", idA);
    expect(other.error).toBeNull();
    expect(other.data).toEqual([]);
    expect(
      (await b.from("budget_ratio_plans").insert({ user_id: idA, plan })).error,
    ).toBeTruthy();
    const update = await b
      .from("budget_ratio_plans")
      .update({ plan: {} })
      .eq("user_id", idA)
      .select("user_id");
    expect(update.error).toBeNull();
    expect(update.data).toEqual([]);
    expect(
      (
        await a
          .from("budget_ratio_plans")
          .update({ user_id: idB })
          .eq("user_id", idA)
      ).error,
    ).toBeTruthy();
    const deletion = await b
      .from("budget_ratio_plans")
      .delete()
      .eq("user_id", idA)
      .select("user_id");
    expect(deletion.error).toBeNull();
    expect(deletion.data).toEqual([]);
    expect(
      (await a.from("budget_ratio_plans").delete().eq("user_id", idA)).error,
    ).toBeNull();
  });
});

describe("CAS statements from email", () => {
  it("only the key's owner gets the statement, and only they can close it", async () => {
    const { createHash } = await import("node:crypto");
    const keyB = `key-cas-b-${run}-0123456789abcdef0123456789`;
    const hash = (k: string) => createHash("sha256").update(k).digest("hex");
    expect(
      (
        await b
          .from("card_alert_keys")
          .insert({ user_id: idB, key_hash: hash(keyB) })
      ).error,
    ).toBeNull();
    const anon = createClient<Database>(url, anonKey, {
      auth: { persistSession: false },
    });
    const statement = {
      source: "CAMS",
      detailed: true,
      statementDate: "2026-11-18",
      holdings: [{ key: "X" }],
      warnings: [],
    };
    const args = {
      p_email_id: `cas-${run}`,
      p_received_at: "2026-11-18T13:08:44Z",
      p_statement: statement,
    };
    // A wrong key is refused, for the check and for saving.
    const wrong = "wrong-key-that-is-long-enough-000000";
    expect(
      (await anon.rpc("check_alert_key", { p_key: wrong })).error?.code,
    ).toBe("28000");
    expect(
      (await anon.rpc("ingest_cas_statement", { p_key: wrong, ...args })).error,
    ).toBeTruthy();
    expect((await anon.rpc("check_alert_key", { p_key: keyB })).data).toBe(
      true,
    );
    // Nobody inserts directly.
    expect(
      (
        await a.from("pending_statements").insert({
          user_id: idA,
          email_id: "x",
          source: "CAMS",
          received_at: "2026-11-18T00:00:00Z",
          statement,
        })
      ).error,
    ).toBeTruthy();
    const first = await anon.rpc("ingest_cas_statement", {
      p_key: keyB,
      ...args,
    });
    expect(first.data).toEqual({ added: true });
    const again = await anon.rpc("ingest_cas_statement", {
      p_key: keyB,
      ...args,
    });
    expect(again.data).toEqual({ added: false });

    const mine = await b.from("pending_statements").select("id, status");
    expect(mine.data).toHaveLength(1);
    const id = mine.data![0].id;
    expect((await a.from("pending_statements").select("id")).data).toEqual([]);
    expect(
      (await anon.from("pending_statements").select("id")).data ?? [],
    ).toEqual([]);
    expect(
      (
        await a
          .from("pending_statements")
          .update({ status: "done" })
          .eq("id", id)
          .select("id")
      ).data,
    ).toEqual([]);
    expect(
      (await b.from("pending_statements").update({ user_id: idA }).eq("id", id))
        .error,
    ).toBeTruthy();
    expect(
      (await a.from("pending_statements").delete().eq("id", id).select("id"))
        .data,
    ).toEqual([]);
    expect(
      (
        await b
          .from("pending_statements")
          .update({ status: "done" })
          .eq("id", id)
      ).error,
    ).toBeNull();
    await b.from("card_alert_keys").delete().eq("user_id", idB);
  });
});

describe("budget ideas", () => {
  it("keeps each idea private and prevents changing its owner", async () => {
    const budget = {
      salary: 100000,
      fixed: [],
      save: 0,
      lines: [],
      fundIds: [],
      emiOverrides: {},
    };
    const inserted = await a
      .from("budget_ideas")
      .insert({ name: "Idea", budget })
      .select("id")
      .single();
    expect(inserted.error).toBeNull();
    const id = inserted.data!.id;
    const other = await b.from("budget_ideas").select("id").eq("id", id);
    expect(other.error).toBeNull();
    expect(other.data).toEqual([]);
    expect(
      (await b.from("budget_ideas").insert({ user_id: idA, name: "X", budget }))
        .error,
    ).toBeTruthy();
    const update = await b
      .from("budget_ideas")
      .update({ name: "Taken" })
      .eq("id", id)
      .select("id");
    expect(update.error).toBeNull();
    expect(update.data).toEqual([]);
    expect(
      (await a.from("budget_ideas").update({ user_id: idB }).eq("id", id))
        .error,
    ).toBeTruthy();
    const deletion = await b
      .from("budget_ideas")
      .delete()
      .eq("id", id)
      .select("id");
    expect(deletion.error).toBeNull();
    expect(deletion.data).toEqual([]);
    expect(
      (await a.from("budget_ideas").delete().eq("id", id)).error,
    ).toBeNull();
  });
});

describe("household and the account with Mom", () => {
  it("keeps every log with its owner", async () => {
    const ins = await a
      .from("household_entries")
      .insert({
        kind: "spent",
        amount: 3200,
        on_date: "2026-12-01",
        category: "Appliance",
      })
      .select("id")
      .single();
    expect(ins.error).toBeNull();
    const id = ins.data!.id;
    expect(
      (await b.from("household_entries").select("id").eq("id", id)).data,
    ).toEqual([]);
    expect(
      (
        await b.from("household_entries").insert({
          user_id: idA,
          kind: "spent",
          amount: 1,
          on_date: "2026-12-01",
        })
      ).error,
    ).toBeTruthy();
    expect(
      (
        await b
          .from("household_entries")
          .update({ amount: 1 })
          .eq("id", id)
          .select("id")
      ).data,
    ).toEqual([]);
    expect(
      (await b.from("household_entries").delete().eq("id", id).select("id"))
        .data,
    ).toEqual([]);
    expect(
      (await a.from("household_entries").update({ user_id: idB }).eq("id", id))
        .error,
    ).toBeTruthy();
    // Only the five kinds, and amounts above zero.
    expect(
      (
        await a
          .from("household_entries")
          .insert({ kind: "gift", amount: 1, on_date: "2026-12-01" })
      ).error,
    ).toBeTruthy();
    expect(
      (
        await a
          .from("household_entries")
          .insert({ kind: "spent", amount: 0, on_date: "2026-12-01" })
      ).error,
    ).toBeTruthy();
    expect(
      (await a.from("household_entries").delete().eq("id", id)).error,
    ).toBeNull();
  });
});

describe("on my mind", () => {
  it("keeps notes to their owner", async () => {
    const inserted = await a
      .from("mind_items")
      .insert({ text: "Guitar", kind: "want", price: 40000 })
      .select("id")
      .single();
    expect(inserted.error).toBeNull();
    const id = inserted.data!.id;
    const other = await b.from("mind_items").select("id").eq("id", id);
    expect(other.error).toBeNull();
    expect(other.data).toEqual([]);
    expect(
      (await b.from("mind_items").insert({ user_id: idA, text: "X" })).error,
    ).toBeTruthy();
    const update = await b
      .from("mind_items")
      .update({ text: "Taken" })
      .eq("id", id)
      .select("id");
    expect(update.error).toBeNull();
    expect(update.data).toEqual([]);
    expect(
      (await a.from("mind_items").update({ user_id: idB }).eq("id", id)).error,
    ).toBeTruthy();
    const deletion = await b
      .from("mind_items")
      .delete()
      .eq("id", id)
      .select("id");
    expect(deletion.error).toBeNull();
    expect(deletion.data).toEqual([]);
    expect((await a.from("mind_items").delete().eq("id", id)).error).toBeNull();
  });
});

describe("merchant categories", () => {
  it("keeps each tag private and prevents changing its owner", async () => {
    const inserted = await a
      .from("merchant_categories")
      .insert({ merchant: "thesouthstation", category: "food" })
      .select("id")
      .single();
    expect(inserted.error).toBeNull();
    const id = inserted.data!.id;
    const other = await b.from("merchant_categories").select("id").eq("id", id);
    expect(other.error).toBeNull();
    expect(other.data).toEqual([]);
    expect(
      (
        await b
          .from("merchant_categories")
          .insert({ user_id: idA, merchant: "x", category: "food" })
      ).error,
    ).toBeTruthy();
    const update = await b
      .from("merchant_categories")
      .update({ category: "fun" })
      .eq("id", id)
      .select("id");
    expect(update.error).toBeNull();
    expect(update.data).toEqual([]);
    expect(
      (
        await a
          .from("merchant_categories")
          .update({ user_id: idB })
          .eq("id", id)
      ).error,
    ).toBeTruthy();
    expect(
      (
        await a
          .from("merchant_categories")
          .insert({ merchant: "y", category: "upi" })
      ).error,
    ).toBeTruthy();
    // The new categories (30 Dec 2026) are allowed.
    const daily = await a
      .from("merchant_categories")
      .insert({ merchant: "z", category: "daily_travel" })
      .select("id")
      .single();
    expect(daily.error).toBeNull();
    await a.from("merchant_categories").delete().eq("id", daily.data!.id);
    const deletion = await b
      .from("merchant_categories")
      .delete()
      .eq("id", id)
      .select("id");
    expect(deletion.data).toEqual([]);
    expect(
      (await a.from("merchant_categories").delete().eq("id", id)).error,
    ).toBeNull();
  });
});

describe("spend categories", () => {
  it("lets you change only the category of your own bank spends", async () => {
    const row = await admin
      .from("bank_transactions")
      .insert({
        user_id: idA,
        amount: 120,
        kind: "debit",
        party: "A SHOP",
        happened_at: new Date().toISOString(),
        source_id: `rls-${Date.now()}`,
      })
      .select("id")
      .single();
    expect(row.error).toBeNull();
    const id = row.data!.id;
    const mine = await a
      .from("bank_transactions")
      .update({ category: "groceries" })
      .eq("id", id)
      .select("category");
    expect(mine.error).toBeNull();
    expect(mine.data).toEqual([{ category: "groceries" }]);
    // Not the amount, and not someone else's.
    expect(
      (await a.from("bank_transactions").update({ amount: 1 }).eq("id", id))
        .error,
    ).toBeTruthy();
    const theirs = await b
      .from("bank_transactions")
      .update({ category: "fun" })
      .eq("id", id)
      .select("id");
    expect(theirs.data ?? []).toEqual([]);
    expect(
      (
        await a
          .from("bank_transactions")
          .update({ category: "upi" })
          .eq("id", id)
      ).error,
    ).toBeTruthy();
    await admin.from("bank_transactions").delete().eq("id", id);
  });
});

describe("loan three-way sync", () => {
  it("keeps the goal and the money owed to you in step with the loan", async () => {
    const loan = await a
      .from("loans")
      .insert({
        name: "Mom",
        type: "other",
        outstanding: 52326,
        principal: 52326,
      })
      .select("id")
      .single();
    expect(loan.error).toBeNull();
    const goal = await a
      .from("goals")
      .insert({
        name: "Pay back Mom",
        type: "custom",
        target_today: 52326,
        loan_id: loan.data!.id,
      })
      .select("id")
      .single();
    expect(goal.error).toBeNull();
    const item = await a
      .from("runway_items")
      .insert({ kind: "owed_to_me", label: "Mom", amount: 67000 })
      .select("id")
      .single();
    expect(item.error).toBeNull();
    // B's goal on A's loan id isn't touched by A's change.
    const theirs = await b
      .from("goals")
      .insert({ name: "B", type: "custom", target_today: 1000 })
      .select("id")
      .single();
    expect(theirs.error).toBeNull();
    await a
      .from("loans")
      .update({ receivable_item_id: item.data!.id, receivable_extra: 14674 })
      .eq("id", loan.data!.id);
    // Paying ₹5,000: what's left goes down, the goal follows, owed stays.
    await a
      .from("loans")
      .update({ outstanding: 47326 })
      .eq("id", loan.data!.id);
    const g = await a
      .from("goals")
      .select("target_today")
      .eq("id", goal.data!.id)
      .single();
    expect(g.data?.target_today).toBe(47326);
    const owed = await a
      .from("runway_items")
      .select("amount")
      .eq("id", item.data!.id)
      .single();
    expect(owed.data?.amount).toBe(67000);
    // Borrowing more: the amount owed to you grows with it.
    await a
      .from("loans")
      .update({ principal: 60000, outstanding: 55000 })
      .eq("id", loan.data!.id);
    expect(
      (
        await a
          .from("runway_items")
          .select("amount")
          .eq("id", item.data!.id)
          .single()
      ).data?.amount,
    ).toBe(74674);
    expect(
      (
        await b
          .from("goals")
          .select("target_today")
          .eq("id", theirs.data!.id)
          .single()
      ).data?.target_today,
    ).toBe(1000);
    await a.from("goals").delete().eq("id", goal.data!.id);
    await a.from("loans").delete().eq("id", loan.data!.id);
    await a.from("runway_items").delete().eq("id", item.data!.id);
    await b.from("goals").delete().eq("id", theirs.data!.id);
  });
});

describe("spend splits", () => {
  it("splits only your own spends, with a share under the amount", async () => {
    const mine = (
      await admin
        .from("bank_transactions")
        .insert({
          user_id: idA,
          amount: 1000,
          kind: "debit",
          party: "A SHOP",
          happened_at: new Date().toISOString(),
          source_id: `rls-split-${Date.now()}`,
        })
        .select("id")
        .single()
    ).data!.id;
    // B can't split A's spend; A can't claim more than it cost.
    expect(
      (
        await b
          .from("spend_splits")
          .insert({ spend_source: "bank", spend_id: mine, your_share: 500 })
      ).error,
    ).toBeTruthy();
    expect(
      (
        await a
          .from("spend_splits")
          .insert({ spend_source: "bank", spend_id: mine, your_share: 5000 })
      ).error,
    ).toBeTruthy();
    const ok = await a
      .from("spend_splits")
      .insert({ spend_source: "bank", spend_id: mine, your_share: 500 })
      .select("id")
      .single();
    expect(ok.error).toBeNull();
    expect(
      (await b.from("spend_splits").select("id").eq("id", ok.data!.id)).data,
    ).toEqual([]);
    await a.from("spend_splits").delete().eq("id", ok.data!.id);
    await admin.from("bank_transactions").delete().eq("id", mine);
  });

  it("keeps the self loan log to its owner", async () => {
    const ok = await a
      .from("self_loan_entries")
      .insert({ kind: "took", amount: 1000, on_date: "2026-12-10" })
      .select("id")
      .single();
    expect(ok.error).toBeNull();
    expect(
      (await b.from("self_loan_entries").select("id").eq("id", ok.data!.id))
        .data,
    ).toEqual([]);
    expect(
      (
        await b.from("self_loan_entries").insert({
          user_id: idA,
          kind: "took",
          amount: 1,
          on_date: "2026-12-10",
        })
      ).error,
    ).toBeTruthy();
    await a.from("self_loan_entries").delete().eq("id", ok.data!.id);
  });

  it("shares one ledger with its member and keeps everything else closed", async () => {
    // A person without a login: only the owner sees them.
    const p = await a
      .from("split_people")
      .insert({ name: "Friend" })
      .select("id")
      .single();
    expect(p.error).toBeNull();
    const pid = p.data!.id;
    expect(
      (await b.from("split_people").select("id").eq("id", pid)).data,
    ).toEqual([]);
    expect(
      (
        await b.from("split_entries").insert({
          person_id: pid,
          kind: "expense",
          note: "Sneaky",
          amount: 100,
          paid_by: "member",
          owner_share: 50,
          on_date: "2027-01-01",
        })
      ).error,
    ).toBeTruthy();

    // Only an admin can give someone a login.
    expect(
      (
        await a
          .from("split_people")
          .update({ member_email: emailB })
          .eq("id", pid)
      ).error,
    ).toBeTruthy();
    await admin.from("app_admins").insert({ email: emailA });
    expect(
      (
        await a
          .from("split_people")
          .update({ member_email: emailA })
          .eq("id", pid)
      ).error,
    ).toBeTruthy();
    const invite = await a
      .from("split_people")
      .update({ member_email: emailB })
      .eq("id", pid)
      .select("owner_name")
      .single();
    expect(invite.error).toBeNull();

    // The member sees the ledger and adds to it.
    expect(
      (await b.from("split_people").select("id").eq("id", pid)).data,
    ).toHaveLength(1);
    expect((await b.rpc("split_is_member")).data).toBe(true);
    expect((await a.rpc("split_is_member")).data).toBe(false);
    const theirs = await b
      .from("split_entries")
      .insert({
        person_id: pid,
        kind: "expense",
        note: "Cab",
        amount: 600,
        paid_by: "member",
        owner_share: 300,
        on_date: "2027-01-01",
      })
      .select("id,user_id,created_by")
      .single();
    expect(theirs.error).toBeNull();
    // It belongs to the owner's ledger, added by the member.
    expect(theirs.data).toMatchObject({ user_id: idA, created_by: idB });
    expect(
      (await a.from("split_entries").select("id").eq("id", theirs.data!.id))
        .data,
    ).toHaveLength(1);
    // Both can change it; nobody can move its owner or author.
    expect(
      (
        await a
          .from("split_entries")
          .update({
            amount: 700,
            owner_share: 350,
            created_by: idA,
            user_id: idB,
          })
          .eq("id", theirs.data!.id)
          .select("user_id,created_by,amount")
          .single()
      ).data,
    ).toEqual({ user_id: idA, created_by: idB, amount: 700 });

    // The member can't manage people or add their own.
    expect(
      (
        await b
          .from("split_people")
          .update({ name: "Renamed" })
          .eq("id", pid)
          .select("id")
      ).data,
    ).toEqual([]);
    expect(
      (await b.from("split_people").insert({ name: "Mine" })).error,
    ).toBeTruthy();

    // Only the owner tags their own spends.
    const spend = await admin
      .from("bank_transactions")
      .insert({
        user_id: idA,
        amount: 600,
        kind: "debit",
        party: "CAB CO",
        happened_at: "2027-01-01T10:00:00Z",
        source_id: `rls-split-${run}`,
      })
      .select("id")
      .single();
    const tag = {
      person_id: pid,
      kind: "expense",
      note: "Cab",
      amount: 600,
      paid_by: "owner",
      owner_share: 300,
      on_date: "2027-01-01",
      spend_source: "bank",
      spend_id: spend.data!.id,
    };
    expect((await b.from("split_entries").insert(tag)).error).toBeTruthy();
    const tagged = await a
      .from("split_entries")
      .insert(tag)
      .select("id")
      .single();
    expect(tagged.error).toBeNull();
    // Not twice.
    expect((await a.from("split_entries").insert(tag)).error).toBeTruthy();

    // Taking the login away closes the ledger to them.
    await a.from("split_people").update({ member_email: null }).eq("id", pid);
    expect(
      (await b.from("split_entries").select("id").eq("person_id", pid)).data,
    ).toEqual([]);

    await a.from("split_people").delete().eq("id", pid);
    expect(
      (await admin.from("split_entries").select("id").eq("person_id", pid))
        .data,
    ).toEqual([]);
    await admin.from("bank_transactions").delete().eq("id", spend.data!.id);
    await admin.from("app_admins").delete().eq("email", emailA);
    await admin
      .from("allowed_emails")
      .delete()
      .eq("note", "Splitter")
      .eq("email", emailB);
  });

  it("opens one ledger through its share link, and nothing else", async () => {
    const anon = createClient<Database>(url, anonKey, {
      auth: { persistSession: false },
    });
    const p = await a
      .from("split_people")
      .insert({ name: "Link friend" })
      .select("id")
      .single();
    expect(p.error).toBeNull();
    const pid = p.data!.id;
    const args = {
      p_id: null,
      p_kind: "expense",
      p_note: "Coffee",
      p_amount: 400,
      p_paid_by: "member",
      p_owner_share: 200,
      p_on_date: "2027-01-01",
    };
    // No link yet: nothing opens, nothing saves.
    const guess = "x".repeat(32);
    expect((await anon.rpc("split_link_read", { t: guess })).data).toBeNull();
    expect(
      (await anon.rpc("split_link_save", { t: guess, ...args })).error,
    ).toBeTruthy();
    // Only the owner can set the link.
    const token = "L".repeat(40);
    await b.from("split_people").update({ share_token: token }).eq("id", pid);
    expect((await anon.rpc("split_link_read", { t: token })).data).toBeNull();
    expect(
      (
        await a
          .from("split_people")
          .update({ share_token: token })
          .eq("id", pid)
      ).error,
    ).toBeNull();
    // With it: that ledger, and saving and removing there.
    const read = await anon.rpc("split_link_read", { t: token });
    expect(read.data).toMatchObject({ person: { name: "Link friend" } });
    const saved = await anon.rpc("split_link_save", { t: token, ...args });
    expect(saved.error).toBeNull();
    expect(
      (await a.from("split_entries").select("note").eq("id", saved.data!)).data,
    ).toEqual([{ note: "Coffee" }]);
    // The tables themselves stay shut to a visitor with no login.
    expect(
      (await anon.from("split_entries").select("id").eq("person_id", pid)).data,
    ).toEqual([]);
    expect((await anon.from("split_people").select("id")).data).toEqual([]);
    // An entry from another ledger can't be reached through this link.
    const other = await a
      .from("split_people")
      .insert({ name: "Other friend" })
      .select("id")
      .single();
    const otherEntry = await a
      .from("split_entries")
      .insert({
        person_id: other.data!.id,
        kind: "settle",
        note: "Paid",
        amount: 50,
        paid_by: "owner",
        on_date: "2027-01-01",
      })
      .select("id")
      .single();
    expect(
      (
        await anon.rpc("split_link_delete", {
          t: token,
          p_id: otherEntry.data!.id,
        })
      ).data,
    ).toBe(false);
    expect(
      (
        await anon.rpc("split_link_save", {
          t: token,
          ...args,
          p_id: otherEntry.data!.id,
        })
      ).error,
    ).toBeTruthy();
    expect(
      (await anon.rpc("split_link_delete", { t: token, p_id: saved.data! }))
        .data,
    ).toBe(true);
    // Turned off, the link stops.
    await a.from("split_people").update({ share_token: null }).eq("id", pid);
    expect((await anon.rpc("split_link_read", { t: token })).data).toBeNull();
    await a.from("split_people").delete().in("id", [pid, other.data!.id]);
  });
});

describe("spend paybacks", () => {
  it("links only your own money in to your own spends", async () => {
    const add = (user_id: string, kind: string, n: number) =>
      admin
        .from("bank_transactions")
        .insert({
          user_id,
          amount: 500,
          kind,
          party: "A FRIEND",
          happened_at: new Date().toISOString(),
          source_id: `rls-payback-${kind}-${n}-${Date.now()}`,
        })
        .select("id")
        .single();
    const credit = (await add(idA, "credit", 1)).data!.id;
    const spend = (await add(idA, "debit", 2)).data!.id;
    const theirs = (await add(idB, "debit", 3)).data!.id;
    // B can't answer for A's money.
    expect(
      (
        await b
          .from("spend_paybacks")
          .insert({ credit_id: credit, spend_source: null, spend_id: null })
      ).error,
    ).toBeTruthy();
    // A can't link it to B's spend, or a credit as the spend.
    expect(
      (
        await a.from("spend_paybacks").insert({
          credit_id: credit,
          spend_source: "bank",
          spend_id: theirs,
          amount: 500,
        })
      ).error,
    ).toBeTruthy();
    expect(
      (
        await a.from("spend_paybacks").insert({
          credit_id: credit,
          spend_source: "bank",
          spend_id: credit,
          amount: 500,
        })
      ).error,
    ).toBeTruthy();
    // A spend needs an amount, and no spend means no amount.
    expect(
      (
        await a
          .from("spend_paybacks")
          .insert({ credit_id: credit, spend_source: "bank", spend_id: spend })
      ).error,
    ).toBeTruthy();
    const ok = await a
      .from("spend_paybacks")
      .insert({
        credit_id: credit,
        spend_source: "bank",
        spend_id: spend,
        amount: 500,
      })
      .select("id")
      .single();
    expect(ok.error).toBeNull();
    // One payment can pay back several spends (31 Dec 2026), but not the
    // same spend twice. B can't see or delete it.
    expect(
      (
        await a.from("spend_paybacks").insert({
          credit_id: credit,
          spend_source: "bank",
          spend_id: spend,
          amount: 500,
        })
      ).error,
    ).toBeTruthy();
    expect(
      (await b.from("spend_paybacks").select("id").eq("id", ok.data!.id)).data,
    ).toEqual([]);
    expect(
      (
        await b
          .from("spend_paybacks")
          .delete()
          .eq("id", ok.data!.id)
          .select("id")
      ).data,
    ).toEqual([]);
    expect(
      (await a.from("spend_paybacks").delete().eq("id", ok.data!.id)).error,
    ).toBeNull();
    await admin
      .from("bank_transactions")
      .delete()
      .in("id", [credit, spend, theirs]);
  });
});

describe("row level security", () => {
  let streamA = "";
  let goalA = "";
  let holdingA = "";
  let cardA = "";
  let loanA = "";

  beforeAll(async () => {
    const s = await a
      .from("income_streams")
      .insert({
        user_id: idA,
        label: "Salary",
        type: "stable_salary",
        amount_monthly: 100000,
      })
      .select("id")
      .single();
    const g = await a
      .from("goals")
      .insert({
        user_id: idA,
        name: "Retire",
        type: "retirement",
        target_today: 1,
        target_date: "2050-01-01",
      })
      .select("id")
      .single();
    const h = await a
      .from("holdings")
      .insert({ user_id: idA, kind: "savings", current_value: 50000 })
      .select("id")
      .single();
    if (s.error || g.error || h.error) throw s.error ?? g.error ?? h.error;
    streamA = s.data.id;
    goalA = g.data.id;
    holdingA = h.data.id;
    await a
      .from("expenses")
      .insert({ user_id: idA, category: "Rent", amount_monthly: 20000 });
    await a
      .from("liabilities")
      .insert({ user_id: idA, kind: "credit_card", outstanding: 1000 });
    await a.from("insurance_policies").insert({
      user_id: idA,
      kind: "health",
      source: "personal",
      cover_amount: 1,
    });
    await a.from("income_entries").insert({
      user_id: idA,
      stream_id: streamA,
      month: "2026-09-01",
      amount: 1,
    });
    await a.from("goal_allocations").insert({
      user_id: idA,
      goal_id: goalA,
      holding_id: holdingA,
      percent: 60,
    });
    await a
      .from("consents")
      .insert({ user_id: idA, kind: "privacy_policy", version: "test" });
    const card = await a
      .from("credit_cards")
      .insert({ user_id: idA, label: "Card", outstanding: 5000 })
      .select("id")
      .single();
    if (card.error) throw card.error;
    cardA = card.data.id;
    await a.from("card_milestones").insert({
      user_id: idA,
      card_id: cardA,
      name: "Fee waiver",
      target: 100000,
      period: "card_year",
    });
    await a.from("card_bills").insert({
      user_id: idA,
      card_id: cardA,
      month: "2026-09-01",
      amount: 12000,
    });
    await a
      .from("planned_expenses")
      .insert({ user_id: idA, name: "Gym", amount: 12000, every_months: 12 });
    await a.from("bill_status").insert({
      user_id: idA,
      month: "2026-10-01",
      bill_key: "card:x",
      paid: true,
    });
    await a.from("month_bills").insert({
      user_id: idA,
      month: "2026-10-01",
      label: "Electricity",
      amount: null,
    });
  });

  beforeAll(async () => {
    const { error } = await a
      .from("portfolio_reviews")
      .insert({ user_id: idA, enabled: true });
    if (error) throw error;
    const loan = await a
      .from("loans")
      .insert({
        user_id: idA,
        name: "Card EMI",
        type: "card",
        card_id: cardA,
        emi: 5000,
        outstanding: 40000,
      })
      .select("id")
      .single();
    if (loan.error) throw loan.error;
    loanA = loan.data.id;
    const pay = await a.from("loan_payments").insert({
      user_id: idA,
      loan_id: loanA,
      due_date: "2026-10-05",
      amount: 5000,
      prev_outstanding: 45000,
      prev_as_of: "2026-09-05",
    });
    if (pay.error) throw pay.error;
    const owed = await a.from("runway_items").insert({
      user_id: idA,
      kind: "owed_to_me",
      label: "Friend",
      amount: 2000,
    });
    if (owed.error) throw owed.error;
    const person = await a
      .from("split_people")
      .insert({ name: "Seed" })
      .select("id")
      .single();
    if (person.error) throw person.error;
    const entry = await a.from("split_entries").insert({
      person_id: person.data.id,
      kind: "expense",
      note: "Seed",
      amount: 100,
      paid_by: "owner",
      owner_share: 50,
      on_date: "2027-01-01",
    });
    if (entry.error) throw entry.error;
  });

  const tables = [
    "profiles",
    "portfolio_reviews",
    "settings",
    "consents",
    "income_streams",
    "income_entries",
    "expenses",
    "insurance_policies",
    "liabilities",
    "holdings",
    "goals",
    "goal_allocations",
    "ai_requests",
    "credit_cards",
    "card_milestones",
    "card_bills",
    "planned_expenses",
    "bill_status",
    "month_bills",
    "loans",
    "loan_payments",
    "net_worth_history",
    "runway_items",
    "split_people",
    "split_entries",
  ] as const;

  for (const t of tables.filter((x) => x !== "ai_requests")) {
    it(`user A can see their own ${t}`, async () => {
      const { data } = await a.from(t).select("user_id");
      expect((data ?? []).length).toBeGreaterThan(0);
    });
  }

  for (const t of tables) {
    it(`user B cannot read user A's ${t}`, async () => {
      const { data, error } = await b.from(t).select("user_id");
      expect(error).toBeNull();
      expect((data ?? []).filter((r) => r.user_id === idA)).toHaveLength(0);
    });
  }

  it("cannot create, update or delete another user's portfolio review", async () => {
    const insert = await b
      .from("portfolio_reviews")
      .insert({ user_id: idA, enabled: true });
    expect(insert.error).toBeTruthy();
    const update = await b
      .from("portfolio_reviews")
      .update({ enabled: false })
      .eq("user_id", idA)
      .select("user_id");
    expect(update.error).toBeNull();
    expect(update.data).toEqual([]);
    const deletion = await b
      .from("portfolio_reviews")
      .delete()
      .eq("user_id", idA)
      .select("user_id");
    expect(deletion.error).toBeNull();
    expect(deletion.data).toEqual([]);
    const own = await a
      .from("portfolio_reviews")
      .select("enabled")
      .eq("user_id", idA)
      .single();
    expect(own.data?.enabled).toBe(true);
  });

  it("user A can read their own rows", async () => {
    const { data } = await a.from("holdings").select("id");
    expect(data?.map((r) => r.id)).toContain(holdingA);
  });

  it("anonymous visitors read nothing", async () => {
    const anon = createClient<Database>(url, anonKey, {
      auth: { persistSession: false },
    });
    const { data } = await anon.from("goals").select("id");
    expect(data ?? []).toHaveLength(0);
  });

  it("user B cannot update or delete user A's rows", async () => {
    const up = await b
      .from("goals")
      .update({ name: "hacked" })
      .eq("id", goalA)
      .select("id");
    expect(up.data ?? []).toHaveLength(0);
    const del = await b
      .from("holdings")
      .delete()
      .eq("id", holdingA)
      .select("id");
    expect(del.data ?? []).toHaveLength(0);
    const check = await a.from("goals").select("name").eq("id", goalA).single();
    expect(check.data?.name).toBe("Retire");
  });

  it("user B cannot insert rows owned by user A", async () => {
    const { error } = await b
      .from("expenses")
      .insert({ user_id: idA, category: "Sneaky", amount_monthly: 1 });
    expect(error).toBeTruthy();
  });

  it("user B cannot link their goal to user A's holding", async () => {
    const g = await b
      .from("goals")
      .insert({
        user_id: idB,
        name: "B goal",
        type: "travel",
        target_today: 1,
        target_date: "2030-01-01",
      })
      .select("id")
      .single();
    const { error } = await b.from("goal_allocations").insert({
      user_id: idB,
      goal_id: g.data!.id,
      holding_id: holdingA,
      percent: 10,
    });
    expect(error).toBeTruthy();
  });

  it("user B cannot add a milestone to user A's card", async () => {
    const { error } = await b.from("card_milestones").insert({
      user_id: idB,
      card_id: cardA,
      name: "Sneaky",
      target: 1,
      period: "month",
    });
    expect(error).toBeTruthy();
  });

  it("user B cannot put a loan on user A's card or pay user A's loan", async () => {
    const loan = await b.from("loans").insert({
      user_id: idB,
      name: "Sneaky",
      type: "card",
      card_id: cardA,
      emi: 1,
      outstanding: 1,
    });
    expect(loan.error).toBeTruthy();
    const pay = await b.from("loan_payments").insert({
      user_id: idB,
      loan_id: loanA,
      due_date: "2026-11-05",
      amount: 1,
      prev_outstanding: 1,
      prev_as_of: "2026-10-05",
    });
    expect(pay.error).toBeTruthy();
  });

  it("the page snapshot only ever holds your own rows", async () => {
    const mine = (await a.rpc("app_snapshot", { privacy_version: "test" }))
      .data as {
      goals: { id: string }[];
      cards: { id: string }[];
      loans: { id: string }[];
    };
    expect(mine.goals.some((g) => g.id === goalA)).toBe(true);
    expect(mine.cards.some((c) => c.id === cardA)).toBe(true);
    const theirs = (await b.rpc("app_snapshot", { privacy_version: "test" }))
      .data as typeof mine;
    expect(theirs.goals.some((g) => g.id === goalA)).toBe(false);
    expect(theirs.cards.some((c) => c.id === cardA)).toBe(false);
    expect(theirs.loans.some((l) => l.id === loanA)).toBe(false);
    const anon = createClient<Database>(url, anonKey, {
      auth: { persistSession: false },
    });
    const { error } = await anon.rpc("app_snapshot", {
      privacy_version: "test",
    });
    expect(error).toBeTruthy();
  });

  it("net worth history is written by the database, only for its owner", async () => {
    const forge = await b
      .from("net_worth_history")
      .insert({ user_id: idA, day: "2020-01-01", assets: 1, liabilities: 0 });
    expect(forge.error).not.toBeNull();
    const call = await b.rpc(
      "record_net_worth" as never,
      { uid: idA } as never,
    );
    expect(call.error).not.toBeNull();
  });

  it("card alert emails only reach the card of whoever owns the key", async () => {
    const { createHash } = await import("node:crypto");
    const keyA = `key-a-${run}-0123456789abcdef0123456789`;
    const hash = (k: string) => createHash("sha256").update(k).digest("hex");
    await a.from("credit_cards").update({ last4: "4242" }).eq("id", cardA);
    expect(
      (
        await a
          .from("card_alert_keys")
          .insert({ user_id: idA, key_hash: hash(keyA) })
      ).error,
    ).toBeNull();
    // B can't add a key for A, or see A's key.
    expect(
      (
        await b
          .from("card_alert_keys")
          .insert({ user_id: idA, key_hash: hash("x".repeat(40)) })
      ).error,
    ).toBeTruthy();
    expect((await b.from("card_alert_keys").select("user_id")).data).toEqual(
      [],
    );
    // Nobody writes spends directly.
    expect(
      (
        await b.from("card_transactions").insert({
          user_id: idB,
          card_id: cardA,
          amount: 1,
          happened_at: "2026-12-03T00:00:00Z",
          source_id: "x",
        })
      ).error,
    ).toBeTruthy();

    const alert = {
      source_id: `m-${run}`,
      last4: "4242",
      amount: 500,
      kind: "spend",
      merchant: "Shop",
      happened_at: "2026-12-03T05:00:00Z",
    };
    const anon = createClient<Database>(url, anonKey, {
      auth: { persistSession: false },
    });
    // A wrong key saves nothing.
    expect(
      (
        await anon.rpc("ingest_card_alerts", {
          p_key: "wrong-key-that-is-long-enough-000000",
          p_alerts: [alert],
        })
      ).error,
    ).toBeTruthy();
    const first = await anon.rpc("ingest_card_alerts", {
      p_key: keyA,
      p_alerts: [alert, { ...alert, source_id: `n-${run}`, last4: "9999" }],
    });
    expect(first.data).toEqual({ added: 1, repeats: 0, unmatched: ["9999"] });
    expect(
      (
        await a
          .from("card_alert_keys")
          .select("last_added,last_unmatched")
          .single()
      ).data,
    ).toEqual({ last_added: 1, last_unmatched: ["9999"] });
    const again = await anon.rpc("ingest_card_alerts", {
      p_key: keyA,
      p_alerts: [alert],
    });
    expect(again.data).toEqual({ added: 0, repeats: 1, unmatched: [] });
    // A statement email becomes one bill for the card its last digits match
    // (SBI shows two), once per month; a wrong key saves nothing.
    const statement = {
      source_id: `s-${run}`,
      ending: "42",
      month: "2026-12",
      amount: 57354,
      min_due: 9244,
      due_date: "2027-01-14",
    };
    expect(
      (
        await anon.rpc("ingest_card_statements", {
          p_key: "wrong-key-that-is-long-enough-000000",
          p_statements: [statement],
        })
      ).error,
    ).toBeTruthy();
    const billed = await anon.rpc("ingest_card_statements", {
      p_key: keyA,
      p_statements: [statement, { ...statement, ending: "77" }],
    });
    expect(billed.data).toMatchObject({
      added: 1,
      repeats: 0,
      unmatched: ["77"],
    });
    const bill = await a
      .from("card_bills")
      .select("amount,due_date,month,paid")
      .eq("card_id", cardA)
      .eq("month", "2026-12-01")
      .single();
    expect(bill.data).toEqual({
      amount: 57354,
      due_date: "2027-01-14",
      month: "2026-12-01",
      paid: false,
    });
    expect(
      (
        await anon.rpc("ingest_card_statements", {
          p_key: keyA,
          p_statements: [statement],
        })
      ).data,
    ).toMatchObject({ added: 0, repeats: 1 });
    expect(
      (await b.from("card_bills").select("id").eq("card_id", cardA)).data,
    ).toEqual([]);
    // The key row keeps what the last run did, for Settings.
    const health = await a
      .from("card_alert_keys")
      .select("last_used_at,last_added,last_unmatched")
      .single();
    expect(health.data).toMatchObject({ last_added: 0, last_unmatched: [] });
    expect(health.data?.last_used_at).toBeTruthy();
    // Only the owner saves the Sync now link, and only a web app link.
    const link =
      "https://script.google.com/macros/s/AKfycbx1234567890abcdefghij/exec";
    expect(
      (
        await b
          .from("card_alert_keys")
          .update({ script_url: link })
          .eq("user_id", idA)
          .select("user_id")
      ).data,
    ).toEqual([]);
    expect(
      (
        await a
          .from("card_alert_keys")
          .update({ script_url: "https://example.com/exec" })
          .eq("user_id", idA)
      ).error,
    ).toBeTruthy();
    expect(
      (
        await a
          .from("card_alert_keys")
          .update({ script_url: link })
          .eq("user_id", idA)
          .select("script_url")
      ).data,
    ).toEqual([{ script_url: link }]);

    const own = await a
      .from("card_transactions")
      .select("id,card_id,amount")
      .single();
    expect(own.data).toMatchObject({ card_id: cardA, amount: 500 });
    expect((await b.from("card_transactions").select("id")).data).toEqual([]);
    // Cashback: only the owner moves a spend, and only its bucket changes.
    expect(
      (
        await b
          .from("card_transactions")
          .update({ bucket: "online" })
          .eq("id", own.data!.id)
          .select("id")
      ).data,
    ).toEqual([]);
    expect(
      (
        await a
          .from("card_transactions")
          .update({ amount: 1 })
          .eq("id", own.data!.id)
      ).error,
    ).toBeTruthy();
    expect(
      (
        await a
          .from("card_transactions")
          .update({ bucket: "online" })
          .eq("id", own.data!.id)
          .select("bucket,amount")
      ).data,
    ).toEqual([{ bucket: "online", amount: 500 }]);
    // Only the owner sets a card's cashback buckets.
    expect(
      (
        await b
          .from("credit_cards")
          .update({ cashback: [] })
          .eq("id", cardA)
          .select("id")
      ).data,
    ).toEqual([]);
    expect(
      (
        await b
          .from("card_transactions")
          .delete()
          .eq("id", own.data!.id)
          .select("id")
      ).data,
    ).toEqual([]);
    expect(
      (
        await a
          .from("card_transactions")
          .delete()
          .eq("id", own.data!.id)
          .select("id")
      ).data,
    ).toHaveLength(1);
    // An add-on card's alerts count on the main card.
    await a
      .from("credit_cards")
      .update({ addon_last4: "5151" })
      .eq("id", cardA);
    const addon = await anon.rpc("ingest_card_alerts", {
      p_key: keyA,
      p_alerts: [{ ...alert, source_id: `p-${run}`, last4: "5151" }],
    });
    expect(addon.data).toEqual({ added: 1, repeats: 0, unmatched: [] });
    const addonSpend = await a
      .from("card_transactions")
      .select("id,card_id")
      .single();
    expect(addonSpend.data).toMatchObject({ card_id: cardA });
    expect(
      (
        await a
          .from("card_transactions")
          .delete()
          .eq("id", addonSpend.data!.id)
          .select("id")
      ).data,
    ).toHaveLength(1);
  });

  it("bank alert emails only save for whoever owns the key", async () => {
    const keyA = `key-a-${run}-0123456789abcdef0123456789`;
    const move = {
      source_id: `bank-${run}`,
      amount: 102,
      kind: "debit",
      party: "Shop",
      account_last4: "2077",
      happened_at: "2026-12-10T05:00:00Z",
    };
    const anon = createClient<Database>(url, anonKey, {
      auth: { persistSession: false },
    });
    // Nobody writes bank rows directly.
    expect(
      (await a.from("bank_transactions").insert({ user_id: idA, ...move }))
        .error,
    ).toBeTruthy();
    expect(
      (
        await anon.rpc("ingest_bank_alerts", {
          p_key: "wrong-key-that-is-long-enough-000000",
          p_alerts: [move],
        })
      ).error,
    ).toBeTruthy();
    expect(
      (await anon.rpc("ingest_bank_alerts", { p_key: keyA, p_alerts: [move] }))
        .data,
    ).toEqual({ added: 1, repeats: 0 });
    expect(
      (await anon.rpc("ingest_bank_alerts", { p_key: keyA, p_alerts: [move] }))
        .data,
    ).toEqual({ added: 0, repeats: 1 });
    const own = await a
      .from("bank_transactions")
      .select("id,amount,kind")
      .single();
    expect(own.data).toMatchObject({ amount: 102, kind: "debit" });
    expect((await b.from("bank_transactions").select("id")).data).toEqual([]);
    expect(
      (
        await b
          .from("bank_transactions")
          .delete()
          .eq("id", own.data!.id)
          .select("id")
      ).data,
    ).toEqual([]);
    // Only the category can change (30 Dec 2026), so the amount is refused.
    expect(
      (
        await a
          .from("bank_transactions")
          .update({ amount: 1 })
          .eq("id", own.data!.id)
          .select("id")
      ).error,
    ).toBeTruthy();
    expect(
      (
        await a
          .from("bank_transactions")
          .delete()
          .eq("id", own.data!.id)
          .select("id")
      ).data,
    ).toHaveLength(1);

    // The daily balance email sets user A's balance, only if it's newer.
    const day = {
      source_id: `bal-${run}`,
      balance: 190064,
      account_last4: "2077",
      on: "2099-01-02",
      at: "2099-01-02T00:30:00Z",
    };
    expect(
      (
        await anon.rpc("ingest_bank_balance", {
          p_key: "wrong-key-that-is-long-enough-000000",
          p_balance: day,
        })
      ).error,
    ).toBeTruthy();
    expect(
      (await anon.rpc("ingest_bank_balance", { p_key: keyA, p_balance: day }))
        .error?.code,
    ).toBe("22023"); // too far in the future
    const now = new Date().toISOString();
    const today = { ...day, at: now, on: now.slice(0, 10) };
    expect(
      (await anon.rpc("ingest_bank_balance", { p_key: keyA, p_balance: today }))
        .data,
    ).toEqual({ updated: true });
    expect(
      (
        await anon.rpc("ingest_bank_balance", {
          p_key: keyA,
          p_balance: { ...today, balance: 1, at: "2020-01-01T00:00:00Z" },
        })
      ).data,
    ).toEqual({ updated: false });
    const mine = await a
      .from("settings")
      .select("bank_balance,bank_balance_emailed")
      .single();
    expect(mine.data).toEqual({
      bank_balance: 190064,
      bank_balance_emailed: true,
    });
    const theirs = await b.from("settings").select("bank_balance").single();
    expect(theirs.data?.bank_balance).not.toBe(190064);
  });

  it("phone notifications stay with their owner and go out once", async () => {
    const keyA = `key-a-${run}-0123456789abcdef0123456789`;
    const anon = createClient<Database>(url, anonKey, {
      auth: { persistSession: false },
    });
    const phone = {
      endpoint: `https://push.example.test/${run}`,
      p256dh: "p".repeat(40),
      auth: "a".repeat(16),
    };
    expect(
      (await a.from("push_subscriptions").insert({ user_id: idA, ...phone }))
        .error,
    ).toBeNull();
    expect(
      (await b.from("push_subscriptions").select("endpoint")).data,
    ).toEqual([]);
    expect(
      (
        await b
          .from("push_subscriptions")
          .insert({ user_id: idA, ...phone, endpoint: `${phone.endpoint}/b` })
      ).error,
    ).toBeTruthy();
    expect(
      (
        await b
          .from("push_subscriptions")
          .delete()
          .eq("endpoint", phone.endpoint)
          .select("id")
      ).data,
    ).toEqual([]);

    const move = {
      source_id: `push-${run}`,
      amount: 250,
      kind: "debit",
      party: "Shop",
      account_last4: "2077",
      happened_at: new Date().toISOString(),
    };
    await anon.rpc("ingest_bank_alerts", { p_key: keyA, p_alerts: [move] });
    expect(
      (
        await anon.rpc("alert_notifications", {
          p_key: "wrong-key-that-is-long-enough-000000",
          p_source_ids: [move.source_id],
        })
      ).error,
    ).toBeTruthy();
    const first = await anon.rpc("alert_notifications", {
      p_key: keyA,
      p_source_ids: [move.source_id],
    });
    expect(first.data).toEqual({
      subscriptions: [phone],
      card: [],
      bank: [{ amount: 250, kind: "debit", party: "Shop" }],
    });
    const again = await anon.rpc("alert_notifications", {
      p_key: keyA,
      p_source_ids: [move.source_id],
    });
    expect(again.data).toMatchObject({ bank: [] });

    await anon.rpc("forget_push_endpoints", {
      p_key: keyA,
      p_endpoints: [phone.endpoint],
    });
    expect(
      (await a.from("push_subscriptions").select("endpoint")).data,
    ).toEqual([]);
    await a.from("bank_transactions").delete().eq("source_id", move.source_id);
  });

  it("sync on open runs at most once in 15 minutes, for the owner only", async () => {
    await a
      .from("card_alert_keys")
      .update({
        script_url: `https://script.google.com/macros/s/${"x".repeat(30)}/exec`,
        last_used_at: null,
        sync_tried_at: null,
      })
      .eq("user_id", idA);
    expect((await a.rpc("claim_sync", { p_force: false })).data).toBe(true);
    // Just ran: skipped, but Sync now always goes ahead.
    expect((await a.rpc("claim_sync", { p_force: false })).data).toBe(false);
    expect((await a.rpc("claim_sync", { p_force: true })).data).toBe(true);
    // A run the script did on its own counts too.
    const old = new Date(Date.now() - 20 * 60_000).toISOString();
    await a
      .from("card_alert_keys")
      .update({ sync_tried_at: old, last_used_at: new Date().toISOString() })
      .eq("user_id", idA);
    expect((await a.rpc("claim_sync", { p_force: false })).data).toBe(false);
    await a
      .from("card_alert_keys")
      .update({ last_used_at: old })
      .eq("user_id", idA);
    expect((await a.rpc("claim_sync", { p_force: false })).data).toBe(true);
    // B has no key of its own and can't start A's.
    expect((await b.rpc("claim_sync", { p_force: true })).data).toBe(false);
    await a
      .from("card_alert_keys")
      .update({ script_url: null })
      .eq("user_id", idA);
  });

  it("user B cannot log a bill on user A's card", async () => {
    const { error } = await b.from("card_bills").insert({
      user_id: idB,
      card_id: cardA,
      month: "2026-10-01",
      amount: 1,
    });
    expect(error).toBeTruthy();
  });

  it("only a paid bill's own credit can be added to a card", async () => {
    const bill = await a
      .from("card_bills")
      .select("id")
      .eq("card_id", cardA)
      .limit(1)
      .single();
    const sid = `bill-paid:${bill.data!.id}`;
    const row = {
      card_id: cardA,
      amount: 12000,
      kind: "credit",
      happened_at: "2026-12-14T05:00:00Z",
      source_id: sid,
    };
    // B can't add A's bill credit, even as A's user id.
    expect(
      (await b.from("card_transactions").insert({ ...row, user_id: idB }))
        .error,
    ).toBeTruthy();
    expect(
      (await b.from("card_transactions").insert({ ...row, user_id: idA }))
        .error,
    ).toBeTruthy();
    // A can't add a spend, or a credit that isn't for one of A's bills.
    expect(
      (
        await a
          .from("card_transactions")
          .insert({ ...row, user_id: idA, kind: "spend" })
      ).error,
    ).toBeTruthy();
    expect(
      (
        await a
          .from("card_transactions")
          .insert({ ...row, user_id: idA, source_id: "bill-paid:not-a-bill" })
      ).error,
    ).toBeTruthy();
    expect(
      (
        await a
          .from("card_transactions")
          .insert({ ...row, user_id: idA, source_id: "anything" })
      ).error,
    ).toBeTruthy();
    // A adds the credit for A's own bill (twice is still once), and can remove it.
    for (let i = 0; i < 2; i++)
      expect(
        (
          await a
            .from("card_transactions")
            .upsert(
              { ...row, user_id: idA },
              { onConflict: "user_id,source_id", ignoreDuplicates: true },
            )
        ).error,
      ).toBeNull();
    expect(
      (
        await a
          .from("card_transactions")
          .delete()
          .eq("source_id", sid)
          .select("id")
      ).data,
    ).toHaveLength(1);
  });

  it("a holding cannot be allocated above 100%", async () => {
    const g2 = await a
      .from("goals")
      .insert({
        user_id: idA,
        name: "House",
        type: "house_down_payment",
        target_today: 1,
        target_date: "2032-01-01",
      })
      .select("id")
      .single();
    const over = await a.from("goal_allocations").insert({
      user_id: idA,
      goal_id: g2.data!.id,
      holding_id: holdingA,
      percent: 50,
    });
    expect(over.error?.message).toContain("100");
    const ok = await a.from("goal_allocations").insert({
      user_id: idA,
      goal_id: g2.data!.id,
      holding_id: holdingA,
      percent: 40,
    });
    expect(ok.error).toBeNull();
  });

  it("consents are append-only", async () => {
    const up = await a
      .from("consents")
      .update({ version: "changed" })
      .eq("user_id", idA)
      .select("id");
    expect(up.error || (up.data ?? []).length === 0).toBeTruthy();
  });

  it("deleting an account removes every row", async () => {
    const { error } = await a.rpc("delete_my_account");
    expect(error).toBeNull();
    for (const t of tables) {
      const { data } = await admin.from(t).select("user_id").eq("user_id", idA);
      expect(data ?? []).toHaveLength(0);
    }
    const { data: user } = await admin.auth.admin.getUserById(idA);
    expect(user.user).toBeNull();
    idA = "";
  });
});

describe("admin invites", () => {
  // User A is deleted by the account test above, so these use B and a new user C.
  const friend = `friend-${run}@example.test`;
  const emailC = `rls-c-${run}@example.test`;
  let c: Client;
  let idC = "";

  beforeAll(async () => {
    await admin.from("allowed_emails").insert({ email: emailC });
    const uc = await admin.auth.admin.createUser({
      email: emailC,
      password,
      email_confirm: true,
    });
    if (uc.error) throw uc.error;
    idC = uc.data.user!.id;
    c = await signedIn(emailC);
  });

  afterAll(async () => {
    if (idC) await admin.auth.admin.deleteUser(idC).catch(() => {});
    await admin.from("allowed_emails").delete().in("email", [emailC, friend]);
    await admin
      .from("app_admins" as never)
      .delete()
      .eq("email" as never, emailB as never);
  });

  it("non-admins can't see, add or remove invites, or read who's admin", async () => {
    expect((await c.rpc("is_admin")).data).toBe(false);
    expect((await c.rpc("list_invites")).error).toBeTruthy();
    expect((await c.rpc("add_invite", { p_email: friend })).error).toBeTruthy();
    expect(
      (await c.rpc("remove_invite", { p_email: emailB })).error,
    ).toBeTruthy();
    expect(
      (await c.from("app_admins" as never).select("*")).data ?? [],
    ).toEqual([]);
    expect(
      (await c.from("app_admins" as never).insert({ email: emailC } as never))
        .error,
    ).toBeTruthy();
  });

  it("an admin can invite, see who joined, and remove", async () => {
    const added = await admin
      .from("app_admins" as never)
      .insert({ email: emailB } as never);
    expect(added.error).toBeNull();
    expect((await b.rpc("is_admin")).data).toBe(true);
    expect(
      (
        await b.rpc("add_invite", {
          p_email: ` ${friend.toUpperCase()} `,
          p_note: "Riya",
        })
      ).error,
    ).toBeNull();
    const list = (await b.rpc("list_invites")).data ?? [];
    expect(list.find((i) => i.email === friend)).toMatchObject({
      note: "Riya",
      joined: false,
    });
    expect(list.find((i) => i.email === emailC)).toMatchObject({
      joined: true,
    });
    expect(
      (await b.rpc("add_invite", { p_email: "not-an-email" })).error,
    ).toBeTruthy();
    expect(
      (await b.rpc("remove_invite", { p_email: emailB })).error,
    ).toBeTruthy(); // not yourself
    expect(
      (await b.rpc("remove_invite", { p_email: friend })).error,
    ).toBeNull();
    expect(
      ((await b.rpc("list_invites")).data ?? []).some(
        (i) => i.email === friend,
      ),
    ).toBe(false);
    // C still can't do any of it.
    expect((await c.rpc("add_invite", { p_email: friend })).error).toBeTruthy();
  });
});
