"use client";

import { Pencil, Plus, Sparkles, Trash2, UserPlus } from "lucide-react";
import { useState } from "react";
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
  readSplitText,
  saveEntry,
  savePerson,
} from "@/lib/splitter-actions";
import type { Ledger, SplitterData } from "@/lib/splitter-data";
import { cn } from "@/lib/utils";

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

const MODE_LABEL = (m: SplitMode, them: string) =>
  ({
    half: "Half each",
    all_theirs: `All ${them}'s`,
    all_mine: "All mine",
    custom: "Custom",
  })[m];

/** Add or change an entry. */
function EntrySheet({
  personId,
  viewer,
  them,
  kind: startKind,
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
  const [kind, setKind] = useState(startKind);
  const [note, setNote] = useState(entry?.note ?? "");
  const [amount, setAmount] = useState<number | null>(entry?.amount ?? null);
  const [date, setDate] = useState(entry?.date ?? data.today);
  const [paidBy, setPaidBy] = useState<"me" | "them">(
    entry ? (entry.paidBy === viewer ? "me" : "them") : "me",
  );
  const startShare =
    entry && entry.kind === "expense" ? myShare(entry, viewer) : null;
  const [mode, setMode] = useState<SplitMode>(() => {
    if (!entry || entry.kind === "settle" || startShare === null) return "half";
    if (startShare === entry.amount) return "all_mine";
    if (startShare === 0) return "all_theirs";
    if (startShare === Math.ceil(entry.amount / 2)) return "half";
    return "custom";
  });
  const [share, setShare] = useState<number | null>(startShare);
  const [spend, setSpend] = useState(entry?.spend ?? null);
  const [confirm, setConfirm] = useState(false);
  const { pending, run, errorText } = useRun(onClose);
  const owner = viewer === "owner";
  const tagged = new Set(
    data.tagged.filter(
      (k) => !entry?.spend || k !== `${entry.spend.source}:${entry.spend.id}`,
    ),
  );
  const matches =
    owner && kind === "expense" && paidBy === "me" && amount
      ? matchingSpends({ amount, date }, data.spends, tagged)
      : [];
  const linked =
    spend &&
    data.spends.find((s) => s.source === spend.source && s.id === spend.id);
  const mine =
    amount == null
      ? null
      : mode === "half"
        ? Math.ceil(amount / 2)
        : mode === "all_mine"
          ? amount
          : mode === "all_theirs"
            ? 0
            : share;
  const title = entry
    ? kind === "settle"
      ? "Change settle-up"
      : "Change expense"
    : kind === "settle"
      ? "Settle up"
      : "Add expense";
  return (
    <Sheet title={title} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(() =>
            saveEntry({
              id: entry?.id ?? null,
              personId,
              kind,
              note: note.trim(),
              amount: amount ?? 0,
              paidBy,
              mode,
              myShare: mode === "custom" ? share : null,
              date,
              spend: kind === "expense" && paidBy === "me" ? spend : null,
            }),
          );
        }}
      >
        {!entry && (
          <div
            role="radiogroup"
            aria-label="Type"
            className="grid grid-cols-2 gap-2"
          >
            {(["expense", "settle"] as const).map((k) => (
              <Chip key={k} on={kind === k} onClick={() => setKind(k)}>
                {k === "expense" ? "Expense" : "Settle up"}
              </Chip>
            ))}
          </div>
        )}
        {kind === "expense" && (
          <Field label="What was it" htmlFor="split-note">
            <Input
              id="split-note"
              value={note}
              maxLength={80}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Dinner"
            />
          </Field>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Amount" htmlFor="split-amount">
            <MoneyInput
              id="split-amount"
              value={amount}
              onChange={setAmount}
              required
            />
          </Field>
          <Field label="Date" htmlFor="split-date">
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
        <fieldset className="space-y-1.5">
          <legend className="text-sm font-medium">
            {kind === "settle" ? "Who paid who" : "Who paid"}
          </legend>
          <div
            role="radiogroup"
            aria-label="Who paid"
            className="grid grid-cols-2 gap-2"
          >
            <Chip on={paidBy === "me"} onClick={() => setPaidBy("me")}>
              {kind === "settle" ? `You paid ${them}` : "You"}
            </Chip>
            <Chip on={paidBy === "them"} onClick={() => setPaidBy("them")}>
              {kind === "settle" ? `${them} paid you` : them}
            </Chip>
          </div>
        </fieldset>
        {kind === "expense" && (
          <fieldset className="space-y-1.5">
            <legend className="text-sm font-medium">Split</legend>
            <div
              role="radiogroup"
              aria-label="Split"
              className="grid grid-cols-2 gap-2"
            >
              {(["half", "all_theirs", "all_mine", "custom"] as const).map(
                (m) => (
                  <Chip key={m} on={mode === m} onClick={() => setMode(m)}>
                    {MODE_LABEL(m, them)}
                  </Chip>
                ),
              )}
            </div>
            {mode === "custom" && (
              <Field label="Your share" htmlFor="split-share">
                <MoneyInput
                  id="split-share"
                  value={share}
                  onChange={setShare}
                />
              </Field>
            )}
            {amount != null && mine != null && mine <= amount && (
              <p
                className="tabular text-xs text-muted-foreground"
                data-testid="split-shares"
              >
                You {formatINR(mine)} · {them} {formatINR(amount - mine)}
              </p>
            )}
          </fieldset>
        )}
        {owner &&
          kind === "expense" &&
          paidBy === "me" &&
          (linked || matches.length > 0) && (
            <fieldset className="space-y-1.5">
              <legend className="text-sm font-medium">
                Is this one of your spends?
              </legend>
              <p className="text-xs text-muted-foreground">
                Tag it and only your share counts on Spending.
              </p>
              <div className="space-y-1.5">
                {[
                  ...(linked && !matches.some((m) => m.id === linked.id)
                    ? [linked]
                    : []),
                  ...matches,
                ].map((s) => {
                  const on = spend?.id === s.id && spend.source === s.source;
                  return (
                    <button
                      key={`${s.source}:${s.id}`}
                      type="button"
                      role="checkbox"
                      aria-checked={on}
                      onClick={() =>
                        setSpend(on ? null : { source: s.source, id: s.id })
                      }
                      className={cn(
                        "flex min-h-11 w-full items-center justify-between gap-3 rounded-xl border px-3 text-left text-sm",
                        on
                          ? "border-primary bg-primary/10"
                          : "border-border/60",
                      )}
                    >
                      <span className="min-w-0 break-words">
                        {s.name}
                        <span className="block text-xs text-muted-foreground">
                          {formatDate(s.date)} ·{" "}
                          {s.source === "card" ? "Card" : "UPI"}
                        </span>
                      </span>
                      <span className="tabular shrink-0">
                        {formatINR(s.amount)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </fieldset>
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
                onClick={() => run(() => deleteEntry(entry.id))}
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
  const read = async () => {
    setError("");
    setReading(true);
    try {
      const res = await readSplitText(personId, text);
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
        const r = await saveEntry({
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
