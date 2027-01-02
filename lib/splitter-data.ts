import "server-only";
import { cache } from "react";
import { requireUser } from "@/lib/data";
import { createClient } from "@/lib/supabase/server";
import { todayIST } from "@/lib/dates";
import {
  balance,
  entryEffect,
  type Side,
  type SpendLite,
  type SplitEntry,
  type SplitPerson,
} from "@/lib/splitter";

export interface Ledger {
  person: SplitPerson;
  entries: SplitEntry[];
  /** Positive: the member owes the owner. */
  balance: number;
}

export interface SplitterData {
  viewer: Side;
  ledgers: Ledger[];
  today: string;
  /** The owner's recent spends, to tag (owner only). */
  spends: SpendLite[];
  /** `source:id` of spends already in a ledger. */
  tagged: string[];
  /** The owner can give someone a login (admins only, as with invites). */
  canInvite: boolean;
  /** Opened from a share link: its token (no login). */
  link?: string | null;
}

const missing = (e: { code?: string } | null) =>
  e?.code === "42P01" || e?.code === "PGRST205";

/**
 * Everything the Splitter shows the signed-in person. The owner sees every
 * ledger; a member sees the one they're in. Row level security decides
 * which rows come back.
 */
export const loadSplitter = cache(async (): Promise<SplitterData> => {
  const { supabase, user } = await requireUser();
  const today = todayIST();
  const people = await supabase
    .from("split_people")
    .select("id,user_id,name,member_email,owner_name,share_token")
    .order("created_at");
  if (missing(people.error))
    return {
      viewer: "owner",
      ledgers: [],
      today,
      spends: [],
      tagged: [],
      canInvite: false,
    };
  if (people.error) throw new Error(people.error.message);
  const rows = people.data ?? [];
  const mine = rows.filter((p) => p.user_id === user.id);
  const viewer: Side =
    mine.length === 0 && rows.length > 0 ? "member" : "owner";
  const shown = viewer === "owner" ? mine : rows.slice(0, 1);
  const ids = shown.map((p) => p.id);
  const since = new Date(Date.now() - 45 * 864e5).toISOString();
  const [entries, card, bank, admin] = await Promise.all([
    ids.length
      ? supabase
          .from("split_entries")
          .select(
            "id,person_id,kind,note,amount,paid_by,owner_share,on_date,spend_source,spend_id,created_by,created_at",
          )
          .in("person_id", ids)
          .order("on_date", { ascending: false })
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: [], error: null }),
    viewer === "owner"
      ? supabase
          .from("card_transactions")
          .select("id,amount,merchant,happened_at")
          .eq("user_id", user.id)
          .eq("kind", "spend")
          .gte("happened_at", since)
      : Promise.resolve({ data: [], error: null }),
    viewer === "owner"
      ? supabase
          .from("bank_transactions")
          .select("id,amount,party,happened_at")
          .eq("user_id", user.id)
          .eq("kind", "debit")
          .gte("happened_at", since)
      : Promise.resolve({ data: [], error: null }),
    viewer === "owner"
      ? supabase.rpc("is_admin")
      : Promise.resolve({ data: false, error: null }),
  ]);
  if (entries.error) throw new Error(entries.error.message);
  const ownerOf = new Map(shown.map((p) => [p.id, p.user_id]));
  const all: SplitEntry[] = (entries.data ?? []).map((e) => ({
    id: e.id,
    personId: e.person_id,
    kind: e.kind as SplitEntry["kind"],
    note: e.note,
    amount: e.amount,
    paidBy: e.paid_by as Side,
    ownerShare: e.owner_share,
    date: e.on_date,
    spend:
      e.spend_source && e.spend_id
        ? { source: e.spend_source as "card" | "bank", id: e.spend_id }
        : null,
    by: e.created_by === ownerOf.get(e.person_id) ? "owner" : "member",
  }));
  const ledgers: Ledger[] = shown.map((p) => {
    const list = all.filter((e) => e.personId === p.id);
    return {
      person: {
        id: p.id,
        name: p.name,
        memberEmail: p.member_email,
        ownerName: p.owner_name || "Them",
        shareToken: viewer === "owner" ? p.share_token : null,
      },
      entries: list,
      balance: balance(list),
    };
  });
  const ist = (at: string) => todayIST(new Date(at));
  const spends: SpendLite[] = [
    ...(card.data ?? []).map((s) => ({
      source: "card" as const,
      id: s.id,
      name: s.merchant?.trim() || "Card spend",
      amount: s.amount,
      date: ist(s.happened_at),
    })),
    ...(bank.data ?? []).map((s) => ({
      source: "bank" as const,
      id: s.id,
      name: s.party?.trim() || "UPI",
      amount: s.amount,
      date: ist(s.happened_at),
    })),
  ];
  return {
    viewer,
    ledgers,
    today,
    spends,
    tagged: all.flatMap((e) =>
      e.spend ? [`${e.spend.source}:${e.spend.id}`] : [],
    ),
    canInvite: admin.data === true,
  };
});

/** Is the signed-in person a Splitter-only member. */
export const isSplitMember = cache(async (): Promise<boolean> => {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("split_is_member");
  // The owner can't be their own member (the database refuses it).
  return !error && data === true;
});

/** The owner's Splitter balances, for Status (Credit and Debit). */
export const loadSplitBalances = cache(
  async (): Promise<{ id: string; name: string; balance: number }[]> => {
    const { supabase, user } = await requireUser();
    const people = await supabase
      .from("split_people")
      .select("id,name")
      .eq("user_id", user.id);
    if (missing(people.error)) return [];
    if (people.error) throw new Error(people.error.message);
    if (!people.data.length) return [];
    const entries = await supabase
      .from("split_entries")
      .select("person_id,kind,amount,paid_by,owner_share")
      .eq("user_id", user.id);
    if (entries.error) throw new Error(entries.error.message);
    return people.data.map((p) => {
      const list = (entries.data ?? [])
        .filter((e) => e.person_id === p.id)
        .map((e) => ({
          kind: e.kind as SplitEntry["kind"],
          amount: e.amount,
          paidBy: e.paid_by as Side,
          ownerShare: e.owner_share,
        }));
      return {
        id: p.id,
        name: p.name,
        balance: list.reduce((t, e) => t + entryEffect(e), 0),
      };
    });
  },
);

interface LinkRow {
  person: { id: string; name: string; owner_name: string };
  entries: {
    id: string;
    kind: SplitEntry["kind"];
    note: string;
    amount: number;
    paid_by: Side;
    owner_share: number | null;
    on_date: string;
    by: Side;
  }[];
}

/**
 * The ledger behind a share link (owner, 1 Jan 2027), seen from the side of
 * the person it's for. No login: the database checks the token. Null when
 * the link is off or wrong.
 */
export async function loadLinkLedger(
  token: string,
): Promise<SplitterData | null> {
  if (!/^[A-Za-z0-9_-]{32,64}$/.test(token)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("split_link_read", { t: token });
  if (error || !data) return null;
  const row = data as unknown as LinkRow;
  const entries: SplitEntry[] = row.entries.map((e) => ({
    id: e.id,
    personId: row.person.id,
    kind: e.kind,
    note: e.note,
    amount: e.amount,
    paidBy: e.paid_by,
    ownerShare: e.owner_share,
    date: e.on_date,
    spend: null,
    by: e.by,
  }));
  return {
    viewer: "member",
    ledgers: [
      {
        person: {
          id: row.person.id,
          name: row.person.name,
          memberEmail: null,
          ownerName: row.person.owner_name || "Them",
          shareToken: null,
        },
        entries,
        balance: balance(entries),
      },
    ],
    today: todayIST(),
    spends: [],
    tagged: [],
    canInvite: false,
    link: token,
  };
}

/** A spend on the "Add from your spends" page. */
export interface PickSpend extends SpendLite {
  /** Card name, or "UPI" for a bank payment. */
  via: string;
  /** Already in a ledger: whose. */
  inLedger: string | null;
}

/**
 * Your latest 50 card and UPI spends, newest first, for adding to a ledger
 * (owner, 2 Jan 2027), and the ledgers you can add them to.
 */
export async function loadSpendPicker(): Promise<{
  people: { id: string; name: string }[];
  spends: PickSpend[];
}> {
  const { supabase, user } = await requireUser();
  const [people, card, bank, cards, tagged] = await Promise.all([
    supabase
      .from("split_people")
      .select("id,name")
      .eq("user_id", user.id)
      .order("created_at"),
    supabase
      .from("card_transactions")
      .select("id,amount,merchant,happened_at,card_id")
      .eq("user_id", user.id)
      .eq("kind", "spend")
      .order("happened_at", { ascending: false })
      .limit(50),
    supabase
      .from("bank_transactions")
      .select("id,amount,party,happened_at")
      .eq("user_id", user.id)
      .eq("kind", "debit")
      .order("happened_at", { ascending: false })
      .limit(50),
    supabase.from("credit_cards").select("id,label").eq("user_id", user.id),
    supabase
      .from("split_entries")
      .select("spend_source,spend_id,person_id")
      .eq("user_id", user.id)
      .not("spend_id", "is", null),
  ]);
  for (const r of [people, card, bank, cards, tagged])
    if (r.error) throw new Error(r.error.message);
  const names = new Map((people.data ?? []).map((p) => [p.id, p.name]));
  const label = new Map((cards.data ?? []).map((c) => [c.id, c.label]));
  const inLedger = new Map(
    (tagged.data ?? []).map((t) => [
      `${t.spend_source}:${t.spend_id}`,
      names.get(t.person_id) ?? "a ledger",
    ]),
  );
  const ist = (at: string) => todayIST(new Date(at));
  const spends = [
    ...(card.data ?? []).map((s) => ({
      at: s.happened_at,
      source: "card" as const,
      id: s.id,
      name: s.merchant?.trim() || "Card spend",
      amount: s.amount,
      date: ist(s.happened_at),
      via: label.get(s.card_id) ?? "Card",
    })),
    ...(bank.data ?? []).map((s) => ({
      at: s.happened_at,
      source: "bank" as const,
      id: s.id,
      name: s.party?.trim() || "UPI",
      amount: s.amount,
      date: ist(s.happened_at),
      via: "UPI",
    })),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 50)
    .map((s) => ({
      source: s.source,
      id: s.id,
      name: s.name,
      amount: s.amount,
      date: s.date,
      via: s.via,
      inLedger: inLedger.get(`${s.source}:${s.id}`) ?? null,
    }));
  return { people: people.data ?? [], spends };
}
