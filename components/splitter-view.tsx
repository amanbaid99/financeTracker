"use client";

import {
  Link2,
  Pencil,
  Plus,
  Receipt,
  Sparkles,
  Trash2,
  UserPlus,
} from "lucide-react";
import NextLink from "next/link";
import {
  createContext,
  useContext,
  useState,
  useSyncExternalStore,
} from "react";
import { useRun } from "@/components/bill-sheet";
import { Field } from "@/components/forms/field";
import { MoneyInput } from "@/components/money-input";
import { Sheet } from "@/components/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDate, formatINR } from "@/lib/format";
import {
  balanceFor,
  effectFor,
  matchingSpends,
  myShare,
  whoPaid,
  type Draft,
  type Side,
  type SplitEntry,
  type SplitMode,
} from "@/lib/splitter";
import {
  deleteEntry,
  deletePerson,
  makeShareLink,
  readSplitText,
  saveEntry,
  savePerson,
  stopShareLink,
  type EntryInput,
} from "@/lib/splitter-actions";
import {
  linkDeleteEntry,
  linkReadText,
  linkSaveEntry,
} from "@/lib/splitter-link";
import type { Ledger, SplitterData } from "@/lib/splitter-data";
import { cn } from "@/lib/utils";

/** A share link's token when the page was opened from one (no login). */
const LinkToken = createContext<string | null>(null);

/** Save, remove and read, signed in or through a share link. */
function useLedgerActions() {
  const link = useContext(LinkToken);
  return {
    save: (input: EntryInput) => {
      if (!link) return saveEntry(input);
      const { personId: _p, spend: _s, ...rest } = input;
      void _p;
      void _s;
      return linkSaveEntry(link, rest);
    },
    remove: (id: string) =>
      link ? linkDeleteEntry(link, id) : deleteEntry(id),
    read: (personId: string, text: string) =>
      link ? linkReadText(link, text) : readSplitText(personId, text),
  };
}

/**
 * The Splitter (owner, 1 Jan 2027): one balance per person, a log of what
 * was bought and paid back, a form, and a text box that reads "dinner 1800,
 * I paid, half each" into entries to check before saving.
 */
export function SplitterView({ data }: { data: SplitterData }) {
  const [selected, setSelected] = useState(data.ledgers[0]?.person.id ?? null);
  const [personSheet, setPersonSheet] = useState<Ledger | "new" | null>(null);
  const ledger =
    data.ledgers.find((l) => l.person.id === selected) ?? data.ledgers[0];
  const owner = data.viewer === "owner";

  return (
    <LinkToken.Provider value={data.link ?? null}>
      <main className="space-y-4">
        <h1 className="font-display text-3xl italic">Splitter</h1>

        {owner && data.ledgers.length > 0 && (
          <div
            role="tablist"
            aria-label="People"
            className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1"
          >
            {data.ledgers.map((l) => (
              <button
                key={l.person.id}
                type="button"
                role="tab"
                aria-selected={l.person.id === ledger?.person.id}
                onClick={() => setSelected(l.person.id)}
                className={cn(
                  "min-h-10 shrink-0 rounded-full border px-4 text-sm",
                  l.person.id === ledger?.person.id
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border/60 bg-card",
                )}
              >
                {l.person.name}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setPersonSheet("new")}
              className="flex min-h-10 shrink-0 items-center gap-1 rounded-full border border-dashed border-border px-4 text-sm"
            >
              <Plus className="size-4" aria-hidden />
              Person
            </button>
          </div>
        )}

        {!ledger ? (
          owner ? (
            <section className="surface-card space-y-3 rounded-3xl border border-border/60 bg-card p-5">
              <p className="font-semibold">Split money with someone</p>
              <p className="text-sm text-muted-foreground">
                Add a person to keep one running balance with them. You can give
                them their own login that only opens the Splitter.
              </p>
              <Button
                type="button"
                className="min-h-11 w-full"
                onClick={() => setPersonSheet("new")}
              >
                <UserPlus className="size-4" aria-hidden />
                Add a person
              </Button>
            </section>
          ) : (
            <p className="text-sm text-muted-foreground">
              Nothing shared with you yet.
            </p>
          )
        ) : (
          <LedgerView
            key={ledger.person.id}
            ledger={ledger}
            data={data}
            onEditPerson={() => setPersonSheet(ledger)}
          />
        )}

        {personSheet && (
          <PersonSheet
            ledger={personSheet === "new" ? null : personSheet}
            canInvite={data.canInvite}
            onClose={() => setPersonSheet(null)}
            onSaved={(id) => {
              if (id) setSelected(id);
              setPersonSheet(null);
            }}
          />
        )}
      </main>
    </LinkToken.Provider>
  );
}

function LedgerView({
  ledger,
  data,
  onEditPerson,
}: {
  ledger: Ledger;
  data: SplitterData;
  onEditPerson: () => void;
}) {
  const viewer = data.viewer;
  const them =
    viewer === "owner" ? ledger.person.name : ledger.person.ownerName;
  const bal = balanceFor(ledger.entries, viewer);
  const [form, setForm] = useState<{
    kind: "expense" | "settle";
    entry: SplitEntry | null;
    draft?: Draft;
  } | null>(null);
  return (
    <>
      <section
        aria-label="Balance"
        className="hero-card rounded-[28px] p-6 lg:p-8"
      >
        <div className="flex items-start justify-between gap-3">
          <p className="text-sm text-hero-muted">
            {viewer === "owner" ? ledger.person.name : `With ${them}`}
          </p>
          {viewer === "owner" && (
            <button
              type="button"
              aria-label={`Change ${ledger.person.name}`}
              onClick={onEditPerson}
              className="press -m-2 p-2 text-hero-muted"
            >
              <Pencil className="size-4" aria-hidden />
            </button>
          )}
        </div>
        <p
          data-testid="split-balance"
          className={cn(
            "tabular mt-1 text-[31px] font-semibold lg:text-[43px]",
            bal < 0 && "text-hero-negative",
          )}
        >
          {bal === 0 ? "All settled" : formatINR(Math.abs(bal))}
        </p>
        <p className="mt-1 text-sm text-hero-muted" data-testid="split-who">
          {bal > 0
            ? `${them} owes you`
            : bal < 0
              ? `You owe ${them}`
              : "Nobody owes anything"}
        </p>
        <div className="mt-5 grid grid-cols-2 gap-3">
          {/* On the dark card: the main action is light, the other one a
              soft chip, so both read as buttons. */}
          <button
            type="button"
            className="press min-h-11 rounded-full bg-hero-foreground px-4 text-sm font-semibold text-hero"
            onClick={() => setForm({ kind: "expense", entry: null })}
          >
            Add expense
          </button>
          <button
            type="button"
            className="press min-h-11 rounded-full border border-white/15 bg-hero-chip px-4 text-sm font-semibold text-hero-foreground"
            onClick={() => setForm({ kind: "settle", entry: null })}
          >
            Settle up
          </button>
        </div>
        {/* Your latest spends, to add one or many (owner, 2 Jan 2027). */}
        {viewer === "owner" && !data.link && (
          <NextLink
            href={`/split/spends?to=${ledger.person.id}`}
            className="press mt-3 flex min-h-11 items-center justify-center gap-1.5 rounded-full text-sm font-medium text-hero-foreground underline-offset-4 hover:underline"
          >
            <Receipt className="size-4" aria-hidden />
            Add from your spends
          </NextLink>
        )}
      </section>

      <TextBox personId={ledger.person.id} viewer={viewer} them={them} />

      <section
        aria-labelledby="split-log"
        className="surface-card rounded-3xl border border-border/60 bg-card px-4 py-2"
      >
        <h2 id="split-log" className="py-2 font-semibold">
          History
        </h2>
        {ledger.entries.length === 0 ? (
          <p className="pb-3 text-sm text-muted-foreground">
            Nothing yet. Add an expense, or type one above.
          </p>
        ) : (
          <ul className="divide-y" aria-label="Entries">
            {ledger.entries.map((e) => (
              <EntryRow
                key={e.id}
                entry={e}
                viewer={viewer}
                them={them}
                onOpen={() => setForm({ kind: e.kind, entry: e })}
              />
            ))}
          </ul>
        )}
      </section>

      {viewer === "owner" && <ShareLink ledger={ledger} />}

      {form && (
        <EntrySheet
          personId={ledger.person.id}
          viewer={viewer}
          them={them}
          kind={form.kind}
          entry={form.entry}
          data={data}
          onClose={() => setForm(null)}
        />
      )}
    </>
  );
}

function EntryRow({
  entry,
  viewer,
  them,
  onOpen,
}: {
  entry: SplitEntry;
  viewer: Side;
  them: string;
  onOpen: () => void;
}) {
  const effect = effectFor(entry, viewer);
  const settle = entry.kind === "settle";
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        aria-label={`Open ${entry.note}`}
        className="press flex w-full items-center gap-3 py-3 text-left"
      >
        <span className="min-w-0 flex-1">
          <span className="block break-words text-sm font-medium">
            {entry.note}
          </span>
          <span className="block text-xs text-muted-foreground">
            {[
              formatDate(entry.date),
              `${whoPaid(entry, viewer, them)} ${formatINR(entry.amount)}`,
              entry.spend && viewer === "owner" && "from your spends",
            ]
              .filter(Boolean)
              .join(" · ")}
          </span>
        </span>
        <span className="shrink-0 text-right">
          <span
            className={cn(
              "tabular block text-sm font-semibold",
              effect > 0 ? "text-success" : effect < 0 ? "text-danger" : "",
            )}
          >
            {effect === 0 ? "₹0" : formatINR(Math.abs(effect))}
          </span>
          <span className="block text-xs text-muted-foreground">
            {settle
              ? effect > 0
                ? "you paid"
                : "you got"
              : effect > 0
                ? "you lent"
                : effect < 0
                  ? "you borrowed"
                  : "not shared"}
          </span>
        </span>
      </button>
    </li>
  );
}

/**
 * Add or change an entry, laid out like a split app (owner, 1 Jan 2027):
 * title, amount, paid by and when side by side, then each person ticked in
 * the split with their amount. Untick someone and the other pays it all;
 * Unequally lets you type your share.
 */
function EntrySheet({
  personId,
  viewer,
  them,
  kind,
  entry,
  data,
  onClose,
}: {
  personId: string;
  viewer: Side;
  them: string;
  kind: "expense" | "settle";
  entry: SplitEntry | null;
  data: SplitterData;
  onClose: () => void;
}) {
  const [note, setNote] = useState(entry?.note ?? "");
  const [amount, setAmount] = useState<number | null>(entry?.amount ?? null);
  const [date, setDate] = useState(entry?.date ?? data.today);
  const [paidBy, setPaidBy] = useState<"me" | "them">(
    entry ? (entry.paidBy === viewer ? "me" : "them") : "me",
  );
  const startShare =
    entry && entry.kind === "expense" ? myShare(entry, viewer) : null;
  const startEqual =
    !entry ||
    startShare === null ||
    startShare === 0 ||
    startShare === entry.amount ||
    startShare === Math.ceil(entry.amount / 2);
  const [equal, setEqual] = useState(startEqual);
  const [inMe, setInMe] = useState(!entry || startShare !== 0);
  const [inThem, setInThem] = useState(
    !entry || startShare === null || startShare !== entry.amount,
  );
  const [share, setShare] = useState<number | null>(startShare);
  const [spend, setSpend] = useState(entry?.spend ?? null);
  const [confirm, setConfirm] = useState(false);
  const { pending, run, errorText } = useRun(onClose);
  const act = useLedgerActions();
  const owner = viewer === "owner";
  const settle = kind === "settle";
  const mode: SplitMode = !equal
    ? "custom"
    : inMe && inThem
      ? "half"
      : inMe
        ? "all_mine"
        : "all_theirs";
  const total = amount ?? 0;
  const mine =
    mode === "half"
      ? Math.ceil(total / 2)
      : mode === "all_mine"
        ? total
        : mode === "all_theirs"
          ? 0
          : Math.min(share ?? 0, total);
  const nobody = equal && !inMe && !inThem;
  const tooMuch = !equal && (share ?? 0) > total;
  const tagged = new Set(
    data.tagged.filter(
      (k) => !entry?.spend || k !== `${entry.spend.source}:${entry.spend.id}`,
    ),
  );
  const canTag = owner && !settle && paidBy === "me";
  const matches =
    canTag && amount
      ? matchingSpends({ amount, date }, data.spends, tagged)
      : [];
  const linked =
    spend &&
    data.spends.find((s) => s.source === spend.source && s.id === spend.id);
  const spendRows = canTag
    ? [
        ...(linked && !matches.some((m) => m.id === linked.id) ? [linked] : []),
        ...matches,
      ]
    : [];
  const title = settle
    ? entry
      ? "Change settle-up"
      : "Settle up"
    : entry
      ? "Change expense"
      : "Add expense";
  const pill =
    "h-12 w-full rounded-full border-0 bg-muted px-4 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring";
  return (
    <Sheet title={title} onClose={onClose}>
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (nobody || tooMuch) return;
          run(() =>
            act.save({
              id: entry?.id ?? null,
              personId,
              kind,
              note: note.trim(),
              amount: total,
              paidBy,
              mode,
              myShare: mode === "custom" ? share : null,
              date,
              spend: canTag ? spend : null,
            }),
          );
        }}
      >
        {!settle && (
          <Field label="Title" htmlFor="split-note">
            <Input
              id="split-note"
              value={note}
              maxLength={80}
              onChange={(e) => setNote(e.target.value)}
              placeholder="E.g. Dinner"
            />
          </Field>
        )}
        <Field label="Amount" htmlFor="split-amount">
          <MoneyInput
            id="split-amount"
            value={amount}
            onChange={setAmount}
            required
          />
        </Field>

        {settle ? (
          <div
            role="radiogroup"
            aria-label="Who paid"
            className="grid grid-cols-2 gap-2"
          >
            <Chip on={paidBy === "me"} onClick={() => setPaidBy("me")}>
              You paid {them}
            </Chip>
            <Chip on={paidBy === "them"} onClick={() => setPaidBy("them")}>
              {them} paid you
            </Chip>
          </div>
        ) : null}

        <div className="grid grid-cols-2 gap-3">
          {!settle ? (
            <Field label="Paid by" htmlFor="split-paid">
              <select
                id="split-paid"
                value={paidBy}
                onChange={(e) => setPaidBy(e.target.value as "me" | "them")}
                className={pill}
              >
                <option value="me">You</option>
                <option value="them">{them}</option>
              </select>
            </Field>
          ) : (
            <span />
          )}
          <Field label="When" htmlFor="split-date">
            <Input
              id="split-date"
              type="date"
              value={date}
              max={data.today}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </Field>
        </div>

        {!settle && (
          <section aria-label="Split" className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <span className="text-sm font-medium">Split</span>
              {/* Both choices shown, the current one filled (owner, 2 Jan
                  2027: one word read like a button to switch). */}
              <div
                role="radiogroup"
                aria-label="How to split"
                className="grid grid-cols-2 gap-1 rounded-full bg-muted p-1"
              >
                {([true, false] as const).map((eq) => (
                  <button
                    key={String(eq)}
                    type="button"
                    role="radio"
                    aria-checked={equal === eq}
                    className={cn(
                      "min-h-9 rounded-full px-3 text-sm",
                      equal === eq
                        ? "bg-card font-medium shadow-sm"
                        : "text-muted-foreground",
                    )}
                    onClick={() => {
                      if (equal === eq) return;
                      if (equal) setShare(mine);
                      setEqual(eq);
                      setInMe(true);
                      setInThem(true);
                    }}
                  >
                    {eq ? "Equally" : "Unequally"}
                  </button>
                ))}
              </div>
            </div>
            <ul className="divide-y rounded-2xl bg-muted px-4">
              {(
                [
                  ["You", inMe, setInMe, mine],
                  [them, inThem, setInThem, total - mine],
                ] as const
              ).map(([name, on, set, value], i) => (
                <li key={name} className="flex min-h-14 items-center gap-3">
                  {equal ? (
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={on}
                      aria-label={`${name} in the split`}
                      onClick={() => set(!on)}
                      className={cn(
                        "grid size-6 shrink-0 place-items-center rounded-full border-2 text-xs",
                        on
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-muted-foreground/50",
                      )}
                    >
                      {on ? "✓" : ""}
                    </button>
                  ) : null}
                  <span className="min-w-0 flex-1 text-base">{name}</span>
                  {!equal && i === 0 ? (
                    <MoneyInput
                      id="split-share"
                      aria-label="Your share"
                      value={share}
                      onChange={setShare}
                      className="-mr-3 w-32"
                      inputClassName="h-10 border-border bg-background pr-3 text-right font-medium"
                    />
                  ) : (
                    <span className="tabular text-base font-medium">
                      {formatINR(Math.max(0, value))}
                    </span>
                  )}
                </li>
              ))}
            </ul>
            <p
              className="tabular sr-only"
              data-testid="split-shares"
            >{`You ${formatINR(mine)} · ${them} ${formatINR(total - mine)}`}</p>
            {nobody && (
              <p className="text-xs text-danger">Tick at least one person.</p>
            )}
            {tooMuch && (
              <p className="text-xs text-danger">
                Your share can&apos;t be more than the amount.
              </p>
            )}
          </section>
        )}

        {spendRows.map((s) => {
          const on = spend?.id === s.id && spend.source === s.source;
          return (
            <button
              key={`${s.source}:${s.id}`}
              type="button"
              role="checkbox"
              aria-checked={on}
              aria-label={`Your spend ${s.name} ${formatINR(s.amount)}`}
              onClick={() =>
                setSpend(on ? null : { source: s.source, id: s.id })
              }
              className="flex min-h-11 w-full items-center gap-3 text-left text-sm"
            >
              <span
                aria-hidden
                className={cn(
                  "grid size-5 shrink-0 place-items-center rounded-md border-2 text-[11px] leading-none",
                  on
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-muted-foreground/50",
                )}
              >
                {on ? "✓" : ""}
              </span>
              <span className="min-w-0 flex-1 break-words text-muted-foreground">
                Your {s.source === "card" ? "card" : "UPI"} spend: {s.name},{" "}
                {formatDate(s.date)}
              </span>
            </button>
          );
        })}

        {errorText}
        <Button
          type="submit"
          className="min-h-12 w-full rounded-full text-base"
          disabled={pending || nobody || tooMuch}
        >
          {pending ? "Saving…" : entry ? "Save" : "Add"}
        </Button>
        {entry &&
          (confirm ? (
            <div className="grid grid-cols-2 gap-3">
              <Button
                type="button"
                variant="ghost"
                className="min-h-11"
                onClick={() => setConfirm(false)}
              >
                Keep it
              </Button>
              <Button
                type="button"
                variant="outline"
                className="min-h-11 text-danger"
                disabled={pending}
                onClick={() => run(() => act.remove(entry.id))}
              >
                Yes, remove
              </Button>
            </div>
          ) : (
            <Button
              type="button"
              variant="ghost"
              className="min-h-11 w-full text-danger"
              onClick={() => setConfirm(true)}
            >
              <Trash2 className="size-4" aria-hidden />
              Remove
            </Button>
          ))}
      </form>
    </Sheet>
  );
}

/**
 * A link that opens this ledger without a login (owner, 1 Jan 2027), to
 * share with the person or add to their home screen. A new link ends the
 * old one; Turn off ends it.
 */
function ShareLink({ ledger }: { ledger: Ledger }) {
  const token = ledger.person.shareToken ?? null;
  const [copied, setCopied] = useState(false);
  const { pending, run, errorText } = useRun();
  // The site's address, on the client only (no mismatch on first paint).
  const origin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => "",
  );
  const url = token ? `${origin}/s/${token}` : null;
  const share = async () => {
    if (!url) return;
    const name = ledger.person.name;
    try {
      if (navigator.share) {
        await navigator.share({ title: `Splitter with ${name}`, url });
        return;
      }
    } catch {
      // Closed the share sheet: fall back to copying.
    }
    await navigator.clipboard?.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <section
      aria-label="Share link"
      className="flex min-h-14 items-center gap-3 rounded-3xl border border-border/60 px-4 py-2"
    >
      <Link2 className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      <span className="min-w-0 flex-1 text-sm text-muted-foreground">
        {token ? `${ledger.person.name}'s link, no login` : "Share with a link"}
        {errorText}
      </span>
      {url && (
        <span data-testid="share-url" className="sr-only">
          {url}
        </span>
      )}
      {token ? (
        <>
          <Button
            type="button"
            size="sm"
            className="min-h-10"
            onClick={share}
            disabled={pending}
          >
            {copied ? "Copied" : "Share"}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="min-h-10 text-muted-foreground"
            disabled={pending}
            onClick={() => run(() => stopShareLink(ledger.person.id))}
          >
            Turn off
          </Button>
        </>
      ) : (
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="min-h-10"
          disabled={pending}
          onClick={() => run(() => makeShareLink(ledger.person.id))}
        >
          Make a link
        </Button>
      )}
    </section>
  );
}

/** Type what happened; check what was read; Save. */
function TextBox({
  personId,
  viewer,
  them,
}: {
  personId: string;
  viewer: Side;
  them: string;
}) {
  const [text, setText] = useState("");
  const [drafts, setDrafts] = useState<Draft[] | null>(null);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState("");
  const { pending, run, errorText } = useRun(() => {
    setDrafts(null);
    setText("");
  });
  void viewer;
  const act = useLedgerActions();
  const read = async () => {
    setError("");
    setReading(true);
    try {
      const res = await act.read(personId, text);
      if (res.ok) setDrafts(res.drafts);
      else setError(res.error);
    } catch {
      setError("Couldn't read that. Check your connection and try again.");
    } finally {
      setReading(false);
    }
  };
  const saveAll = () =>
    run(async () => {
      for (const d of drafts ?? []) {
        const r = await act.save({
          id: null,
          personId,
          kind: d.kind,
          note: d.note,
          amount: d.amount,
          paidBy: d.paidBy,
          mode: d.mode,
          myShare: d.myShare,
          date: d.date,
          spend: null,
        });
        if (!r.ok) return r;
      }
      return { ok: true };
    });
  return (
    <section
      aria-labelledby="split-type"
      className="surface-card space-y-3 rounded-3xl border border-border/60 bg-card p-4"
    >
      <h2 id="split-type" className="flex items-center gap-2 font-semibold">
        <Sparkles className="size-4 text-primary" aria-hidden />
        Type it
      </h2>
      {drafts ? (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Check these, then save.
          </p>
          <ul className="space-y-2" aria-label="Read from your text">
            {drafts.map((d, i) => {
              const theirShare =
                d.kind === "expense"
                  ? d.mode === "half"
                    ? Math.floor(d.amount / 2)
                    : d.mode === "all_theirs"
                      ? d.amount
                      : d.mode === "all_mine"
                        ? 0
                        : d.amount - (d.myShare ?? 0)
                  : 0;
              return (
                <li
                  key={i}
                  className="flex items-start gap-3 rounded-2xl border border-border/60 p-3"
                >
                  <span className="min-w-0 flex-1 text-sm">
                    <span className="block font-medium">
                      {d.note} · {formatINR(d.amount)}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {d.kind === "settle"
                        ? d.paidBy === "me"
                          ? `You paid ${them}`
                          : `${them} paid you`
                        : `${d.paidBy === "me" ? "You" : them} paid · ${
                            d.mode === "half"
                              ? "half each"
                              : d.mode === "all_theirs"
                                ? `all ${them}'s`
                                : d.mode === "all_mine"
                                  ? "all yours"
                                  : `${them}'s share ${formatINR(theirShare)}`
                          }`}{" "}
                      · {formatDate(d.date)}
                    </span>
                  </span>
                  <button
                    type="button"
                    aria-label={`Drop ${d.note}`}
                    onClick={() =>
                      setDrafts((all) => {
                        const next = (all ?? []).filter((_, j) => j !== i);
                        return next.length ? next : null;
                      })
                    }
                    className="press -m-1 p-1 text-muted-foreground"
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </button>
                </li>
              );
            })}
          </ul>
          {errorText}
          <div className="grid grid-cols-2 gap-3">
            <Button
              type="button"
              variant="ghost"
              className="min-h-11"
              onClick={() => setDrafts(null)}
              disabled={pending}
            >
              Back
            </Button>
            <Button
              type="button"
              className="min-h-11"
              onClick={saveAll}
              disabled={pending}
            >
              {pending
                ? "Saving…"
                : drafts.length === 1
                  ? "Save"
                  : `Save all ${drafts.length}`}
            </Button>
          </div>
        </div>
      ) : (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            void read();
          }}
        >
          <textarea
            aria-label="What happened"
            value={text}
            maxLength={600}
            rows={2}
            onChange={(e) => setText(e.target.value)}
            placeholder="e.g. dinner 1800, I paid, half each"
            className="w-full rounded-xl border border-input bg-background p-3 text-base"
          />
          {error && (
            <p
              role="alert"
              className="rounded-lg bg-danger-soft p-2 text-sm text-danger"
            >
              {error}
            </p>
          )}
          <Button
            type="submit"
            variant="outline"
            className="min-h-11 w-full"
            disabled={reading || text.trim().length < 3}
          >
            {reading ? "Reading…" : "Read it"}
          </Button>
        </form>
      )}
    </section>
  );
}

/** Add or change a person, and their Splitter-only login. */
function PersonSheet({
  ledger,
  canInvite,
  onClose,
  onSaved,
}: {
  ledger: Ledger | null;
  canInvite: boolean;
  onClose: () => void;
  onSaved: (id?: string) => void;
}) {
  const [name, setName] = useState(ledger?.person.name ?? "");
  const [email, setEmail] = useState(ledger?.person.memberEmail ?? "");
  const [confirm, setConfirm] = useState(false);
  const { pending, run, errorText } = useRun(onSaved);
  const gone = useRun(() => onSaved());
  return (
    <Sheet
      title={ledger ? `Change ${ledger.person.name}` : "Add a person"}
      onClose={onClose}
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => savePerson({ id: ledger?.person.id ?? null, name, email }));
        }}
      >
        <Field label="Name" htmlFor="split-person">
          <Input
            id="split-person"
            value={name}
            maxLength={40}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </Field>
        {canInvite && (
          <Field
            label="Their login email (optional)"
            htmlFor="split-email"
            hint="They sign in with this email and see only your shared balance: no other pages."
          >
            <Input
              id="split-email"
              type="email"
              value={email}
              maxLength={254}
              onChange={(e) => setEmail(e.target.value)}
            />
          </Field>
        )}
        {errorText}
        <div className="grid grid-cols-2 gap-3">
          <Button
            type="button"
            variant="ghost"
            className="min-h-11"
            onClick={onClose}
            disabled={pending}
          >
            Cancel
          </Button>
          <Button type="submit" className="min-h-11" disabled={pending}>
            {pending ? "Saving…" : "Save"}
          </Button>
        </div>
        {ledger && (
          <div className="space-y-2 border-t pt-3">
            {gone.errorText}
            {confirm ? (
              <>
                <p className="text-sm">
                  This removes {ledger.person.name} and all their history
                  {ledger.person.memberEmail
                    ? ", and their login stops opening anything"
                    : ""}
                  .
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <Button
                    type="button"
                    variant="ghost"
                    className="min-h-11"
                    onClick={() => setConfirm(false)}
                  >
                    Keep
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-11 text-danger"
                    disabled={gone.pending}
                    onClick={() =>
                      gone.run(() => deletePerson(ledger.person.id))
                    }
                  >
                    Yes, remove
                  </Button>
                </div>
              </>
            ) : (
              <Button
                type="button"
                variant="ghost"
                className="min-h-11 w-full text-danger"
                onClick={() => setConfirm(true)}
              >
                <Trash2 className="size-4" aria-hidden />
                Remove {ledger.person.name}
              </Button>
            )}
          </div>
        )}
      </form>
    </Sheet>
  );
}

function Chip({
  on,
  onClick,
  children,
}: {
  on: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      onClick={onClick}
      className={cn(
        "min-h-11 rounded-xl border px-3 text-sm",
        on
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border bg-muted/60",
      )}
    >
      {children}
    </button>
  );
}
