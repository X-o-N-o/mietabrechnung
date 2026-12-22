import { useEffect, useState, type ReactNode } from "react";
import { KeyRound, Trash2 } from "lucide-react";
import type { Item, Rent } from "@shared/types.ts";
import { activeShares, amountAt, isActive, nextDue } from "@shared/calc.ts";
import { api, useApiMutation, useCategories, usePersons } from "@/lib/api";
import { INTERVALS, centsToInput, currentMonth, formatEuro, intervalInfo, monthLabel, parseEuro } from "@/lib/format";
import { cn } from "@/lib/cn";
import { Button, ConfirmButton, Dialog, Field, Input, MonthInput, Select } from "./ui";

function EuroInput({
  value,
  onChange,
  autoFocus,
}: {
  value: string;
  onChange: (v: string) => void;
  autoFocus?: boolean;
}) {
  return (
    <div className="relative">
      <Input
        inputMode="decimal"
        autoFocus={autoFocus}
        placeholder="0,00"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="pr-8 text-base tnum"
        aria-invalid={value !== "" && parseEuro(value) === null}
      />
      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-subtle">€</span>
    </div>
  );
}

/** Hinweis, was ein Betrag pro Monat und je Anteil bedeutet. */
function useSplitHint(amount: number | null, interval: number, month: string): ReactNode {
  const { data: persons = [] } = usePersons();
  const shares = MONTH_RE.test(month) ? activeShares(persons, month) : 0;
  if (amount === null || shares === 0) return undefined;
  if (interval <= 1) {
    return (
      <>
        <span className="tnum text-muted">{formatEuro(Math.round(amount / shares))}</span> je Anteil{interval === 1 ? " und Monat" : ""} ({shares} Anteile)
      </>
    );
  }
  const perMonth = Math.round(amount / interval);
  return (
    <>
      verteilt auf {interval} Monate: <span className="tnum text-muted">{formatEuro(perMonth)}</span> pro Monat ·{" "}
      <span className="tnum text-muted">{formatEuro(Math.round(perMonth / shares))}</span> je Anteil
    </>
  );
}

function IntervalPicker({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {INTERVALS.map((i) => (
        <button
          key={i.value}
          type="button"
          aria-pressed={value === i.value}
          onClick={() => onChange(i.value)}
          className={cn(
            "h-9 rounded-lg border px-3 text-[13px] font-medium transition-colors",
            value === i.value ? "border-accent/60 bg-accent/10 text-fg" : "border-line text-muted hover:text-fg",
          )}
        >
          {i.label}
        </button>
      ))}
    </div>
  );
}

const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

/** Sinnvoller Vorschlag für „Gültig ab“: der laufende Monat, aber innerhalb der Laufzeit des Postens. */
const defaultValidFrom = (item: Pick<Item, "startMonth" | "endMonth">) => {
  const now = currentMonth();
  if (now < item.startMonth) return item.startMonth;
  return item.endMonth && now > item.endMonth ? item.endMonth : now;
};

/** Warum „Gültig ab“ nicht passt – oder ab wann der Betrag tatsächlich berechnet wird. */
function validFromHint(item: Pick<Item, "interval" | "startMonth" | "endMonth">, validFrom: string): { error: boolean; text?: string } {
  if (!MONTH_RE.test(validFrom)) return { error: true, text: "Bitte einen Monat wählen" };
  if (validFrom < item.startMonth) return { error: true, text: `Der Posten beginnt erst im ${monthLabel(item.startMonth)}` };
  if (item.endMonth && validFrom > item.endMonth) return { error: true, text: `Der Posten endet im ${monthLabel(item.endMonth)}` };
  const due = nextDue(item, validFrom);
  if (due !== validFrom) return { error: false, text: `Wird ab der nächsten Fälligkeit berechnet: ${monthLabel(due)}` };
  return { error: false };
}

// ---------- Nebenkostenposten ----------
export function ItemDialog({
  open,
  onOpenChange,
  item,
  defaultMonth,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  item?: Item | null;
  defaultMonth?: string;
}) {
  const { data: categoriesData } = useCategories();
  const categories = categoriesData ?? [];
  const [form, setForm] = useState({ categoryId: "", interval: 1, startMonth: "", endMonth: "", amount: "", description: "", note: "", inRent: false });
  const [newAmount, setNewAmount] = useState({ validFrom: "", amount: "" });

  // Formular nur beim Öffnen befüllen (bzw. sobald die Kategorien geladen sind)
  useEffect(() => {
    if (!open) return;
    const categories = categoriesData ?? [];
    setForm(
      item
        ? {
            categoryId: String(item.categoryId),
            interval: item.interval,
            startMonth: item.startMonth,
            endMonth: item.endMonth ?? "",
            amount: item.interval === 0 ? centsToInput(amountAt(item, item.startMonth)) : "",
            description: item.description,
            note: item.note,
            inRent: item.inRent,
          }
        : {
            categoryId: String(categories[0]?.id ?? ""),
            interval: 1,
            startMonth: defaultMonth ?? currentMonth(),
            endMonth: "",
            amount: "",
            description: "",
            note: "",
            inRent: false,
          },
    );
    setNewAmount({ validFrom: item ? defaultValidFrom(item) : currentMonth(), amount: "" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, item?.id, defaultMonth, !!categoriesData]);

  const amount = parseEuro(form.amount);
  const splitHint = useSplitHint(amount, form.interval, form.startMonth > currentMonth() ? form.startMonth : currentMonth());
  const hint = form.inRent ? (amount !== null ? "in der Miete enthalten – wird nicht aufgeteilt" : undefined) : splitHint;
  // Ein Betrag genügt bei neuen und einmaligen Posten; laufende Posten haben eine Liste mit „Neuer Betrag ab“
  const singleAmount = !item || form.interval === 0;
  const term = { interval: form.interval as Item["interval"], startMonth: form.startMonth, endMonth: form.interval === 0 ? null : form.endMonth || null };
  const pending = !singleAmount && newAmount.amount.trim() !== "";
  const pendingCents = parseEuro(newAmount.amount);
  const pendingFrom = validFromHint(term, newAmount.validFrom);
  const valid =
    !!form.categoryId &&
    MONTH_RE.test(form.startMonth) &&
    (!form.endMonth || form.interval === 0 || form.endMonth >= form.startMonth) &&
    (!singleAmount || amount !== null) &&
    (!pending || (pendingCents !== null && !pendingFrom.error));

  const save = useApiMutation(
    (body: object) => (item ? api("PUT", `items/${item.id}`, body) : api("POST", "items", body)),
    item ? "Posten gespeichert" : "Posten angelegt",
  );
  const removeAmount = useApiMutation((aid: number) => api("DELETE", `items/${item!.id}/amounts/${aid}`), "Betrag entfernt");
  const removeItem = useApiMutation(() => api("DELETE", `items/${item!.id}`), "Posten gelöscht");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    save.mutate(
      {
        categoryId: Number(form.categoryId),
        interval: form.interval,
        startMonth: form.startMonth,
        endMonth: form.endMonth || null,
        amount,
        description: form.description,
        note: form.note,
        inRent: form.inRent,
        // Betrag und Stammdaten in einem Schritt speichern, damit keine Eingabe verloren geht
        newAmount: item && singleAmount ? { validFrom: form.startMonth, amount } : pending ? { validFrom: newAmount.validFrom, amount: pendingCents } : null,
      },
      { onSuccess: () => onOpenChange(false) },
    );
  };

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));
  const per = intervalInfo(form.interval).per;
  // Betrag zur ersten Fälligkeit; ältere Einträge (nach verschobenem Beginn) sind ohne Wirkung und werden nicht gezeigt
  const baseAmount = item && ([...item.amounts].reverse().find((a) => a.validFrom <= item.startMonth) ?? item.amounts[0]);
  const visibleAmounts = item ? item.amounts.filter((a) => a.id === baseAmount?.id || a.validFrom > item.startMonth).reverse() : [];
  const endBeforeStart = !!form.endMonth && form.endMonth < form.startMonth;

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={item ? "Posten bearbeiten" : "Nebenkostenposten anlegen"}
      description={item ? undefined : "Einmal anlegen, die App rechnet ihn jeden Monat weiter, bis du den Betrag änderst oder den Posten beendest."}
    >
      <form onSubmit={submit} className="space-y-4">
        <Field label="Kategorie">
          <Select value={form.categoryId} onChange={set("categoryId")}>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field
          group
          label="Turnus"
          hint={
            item && item.interval !== form.interval ? (
              <span className="text-warn">
                Gilt für alle Monate, auch rückwirkend: Die eingetragenen Beträge zählen dann {per ? `je ${per}` : "einmalig"}. Soll sich der
                Turnus erst künftig ändern, beende den Posten und lege einen neuen an.
              </span>
            ) : undefined
          }
        >
          <IntervalPicker value={form.interval} onChange={(interval) => setForm((f) => ({ ...f, interval }))} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field group label={form.interval === 0 ? "Monat" : "Erste Fälligkeit"}>
            <MonthInput value={form.startMonth} onChange={(startMonth) => setForm((f) => ({ ...f, startMonth }))} />
          </Field>
          {form.interval !== 0 && (
            <Field
              group
              label="Ende (optional)"
              hint={endBeforeStart ? <span className="text-danger">liegt vor der ersten Fälligkeit</span> : "– = läuft weiter"}
            >
              <MonthInput optional value={form.endMonth} min={form.startMonth} onChange={(endMonth) => setForm((f) => ({ ...f, endMonth }))} />
            </Field>
          )}
        </div>
        {singleAmount && (
          <Field
            label={form.interval === 0 ? "Betrag (ganzes Haus)" : `Betrag je ${per} (ganzes Haus)`}
            hint={hint ?? (form.interval === 0 ? "z. B. 245,80 – Guthaben mit Minus, z. B. -120,00" : "z. B. 245,80")}
          >
            <EuroInput autoFocus={!item} value={form.amount} onChange={(amount) => setForm((f) => ({ ...f, amount }))} />
          </Field>
        )}
        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line bg-bg/40 p-3">
          <input
            type="checkbox"
            className="mt-0.5 h-4 w-4 accent-[rgb(var(--accent))]"
            checked={form.inRent}
            onChange={(e) => setForm((f) => ({ ...f, inRent: e.target.checked }))}
          />
          <span>
            <span className="flex items-center gap-1.5 text-sm font-medium">
              <KeyRound className="h-3.5 w-3.5 text-subtle" /> In der Miete enthalten
            </span>
            <span className="mt-0.5 block text-xs text-subtle">
              Zählt zu den Hauskosten, wird den Mietern aber nicht berechnet – z. B. Grundsteuer, Versicherung, Kaminkehrer.
            </span>
          </span>
        </label>
        <Field label="Beschreibung (optional)">
          <Input placeholder="z. B. Abschlag Stadtwerke" value={form.description} onChange={set("description")} />
        </Field>
        <Field label="Notiz (optional)">
          <Input placeholder="z. B. Vertragsnummer" value={form.note} onChange={set("note")} />
        </Field>

        {item && !singleAmount && (
          <div className="rounded-xl border border-line bg-bg/40 p-3">
            <p className="mb-2 text-[13px] font-medium text-muted">Beträge{per ? ` je ${per}` : ""}</p>
            <ul className="space-y-1">
              {visibleAmounts.map((a) => (
                <li key={a.id} className="flex items-center gap-3 rounded-lg px-2 py-1.5 text-sm hover:bg-raised/60">
                  <span className="flex-1 text-muted">ab {monthLabel(a.id === baseAmount?.id ? item.startMonth : a.validFrom)}</span>
                  <span className="font-medium tnum">{formatEuro(a.amount)}</span>
                  {a.id === baseAmount?.id ? (
                    <span className="w-7" />
                  ) : (
                    <ConfirmButton
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      aria-label={`Betrag ab ${monthLabel(a.validFrom)} löschen`}
                      disabled={removeAmount.isPending}
                      title="Betrag löschen?"
                      description={`${formatEuro(a.amount)} ab ${monthLabel(a.validFrom)} wird gelöscht. Ab dann gilt wieder der vorherige Betrag – auch in bereits abgeschlossenen Monaten.`}
                      onConfirm={() => removeAmount.mutate(a.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </ConfirmButton>
                  )}
                </li>
              ))}
            </ul>
            <div className="mt-3 border-t border-line pt-3">
              <div className="flex items-end gap-2">
                <Field group label="Neuer Betrag ab" className="w-[170px] shrink-0">
                  <MonthInput value={newAmount.validFrom} onChange={(validFrom) => setNewAmount((n) => ({ ...n, validFrom }))} />
                </Field>
                <Field label="Betrag" className="flex-1">
                  <EuroInput value={newAmount.amount} onChange={(amount) => setNewAmount((n) => ({ ...n, amount }))} />
                </Field>
              </div>
              <p className={cn("mt-1.5 text-xs", pending && (pendingFrom.error || pendingCents === null) ? "text-danger" : "text-subtle")}>
                {pending && pendingFrom.error
                  ? pendingFrom.text
                  : pending && pendingCents === null
                    ? "Bitte einen Betrag wie 245,80 eingeben"
                    : [pending && pendingFrom.text, "Wird mit „Speichern“ übernommen. Derselbe Monat ersetzt den vorhandenen Betrag."].filter(Boolean).join(" · ")}
              </p>
            </div>
          </div>
        )}

        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          {item && (
            <ConfirmButton
              type="button"
              variant="danger"
              className="sm:mr-auto"
              title="Posten löschen?"
              description="Der Posten wird mit allen Beträgen gelöscht – auch rückwirkend aus allen Abrechnungen. Wenn er nur nicht mehr anfällt, trage stattdessen ein Ende ein."
              onConfirm={() => removeItem.mutate(undefined, { onSuccess: () => onOpenChange(false) })}
            >
              <Trash2 className="h-4 w-4" /> Löschen
            </ConfirmButton>
          )}
          <Button type="button" onClick={() => onOpenChange(false)}>
            Abbrechen
          </Button>
          <Button type="submit" variant="primary" disabled={!valid || save.isPending}>
            Speichern
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

/** Schnellaktion: neuer Betrag ab einem Monat */
export function AmountDialog({ open, onOpenChange, item }: { open: boolean; onOpenChange: (o: boolean) => void; item: Item | null }) {
  const [form, setForm] = useState({ validFrom: "", amount: "" });
  useEffect(() => {
    if (!open || !item) return;
    const validFrom = defaultValidFrom(item);
    setForm({ validFrom, amount: centsToInput(amountAt(item, validFrom)) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, item?.id]);

  const amount = parseEuro(form.amount);
  const hint = useSplitHint(amount, item?.interval ?? 1, form.validFrom);
  const save = useApiMutation((b: object) => api("POST", `items/${item!.id}/amounts`, b), "Betrag geändert");
  if (!item) return null;
  const per = intervalInfo(item.interval).per;
  const from = validFromHint(item, form.validFrom);

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Betrag ändern"
      description={`${item.description ? `${item.description}: ` : ""}Der neue Betrag gilt ab dem gewählten Monat, bis du ihn wieder änderst.`}
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (amount !== null && !from.error)
            save.mutate({ validFrom: form.validFrom, amount }, { onSuccess: () => onOpenChange(false) });
        }}
      >
        <Field group label="Gültig ab" hint={from.text && <span className={cn(from.error && "text-danger")}>{from.text}</span>}>
          <MonthInput value={form.validFrom} onChange={(validFrom) => setForm((f) => ({ ...f, validFrom }))} />
        </Field>
        <Field label={`Neuer Betrag je ${per} (ganzes Haus)`} hint={hint}>
          <EuroInput autoFocus value={form.amount} onChange={(amount) => setForm((f) => ({ ...f, amount }))} />
        </Field>
        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <Button type="button" onClick={() => onOpenChange(false)}>
            Abbrechen
          </Button>
          <Button type="submit" variant="primary" disabled={amount === null || from.error || save.isPending}>
            Speichern
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

// ---------- Miete ----------
export function RentDialog({ open, onOpenChange, rent }: { open: boolean; onOpenChange: (o: boolean) => void; rent?: Rent | null }) {
  const { data: persons = [] } = usePersons();
  const [form, setForm] = useState({ amount: "", validFrom: "", note: "" });
  // Wer in dem Monat, ab dem die Miete gilt, im Haus wohnt, teilt sie sich
  const tenants = persons.filter((p) => p.role === "tenant" && isActive(p, form.validFrom));

  useEffect(() => {
    if (!open) return;
    setForm(
      rent
        ? { amount: centsToInput(rent.amount), validFrom: rent.validFrom, note: rent.note }
        : { amount: "", validFrom: currentMonth(), note: "" },
    );
  }, [open, rent]);

  const amount = parseEuro(form.amount);
  const valid = amount !== null && amount >= 0 && /^\d{4}-\d{2}$/.test(form.validFrom);
  const save = useApiMutation(
    (body: object) => (rent ? api("PUT", `rents/${rent.id}`, body) : api("POST", "rents", body)),
    rent ? "Miete gespeichert" : "Miete hinzugefügt",
  );

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (valid) save.mutate({ amount, validFrom: form.validFrom, note: form.note }, { onSuccess: () => onOpenChange(false) });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={rent ? "Miete bearbeiten" : "Neue Miete festlegen"}
      description="Gesamtmiete für alle Mieter zusammen. Sie gilt ab dem gewählten Monat, bis eine neue Miete eingetragen wird."
    >
      <form onSubmit={submit} className="space-y-4">
        <Field
          label="Gesamtmiete pro Monat"
          hint={
            amount !== null && tenants.length > 0 ? (
              <>
                = <span className="tnum text-muted">{formatEuro(Math.round(amount / tenants.length))}</span> je Mieter (
                {tenants.map((t) => t.name).join(", ")})
              </>
            ) : undefined
          }
        >
          <EuroInput autoFocus value={form.amount} onChange={(amount) => setForm((f) => ({ ...f, amount }))} />
        </Field>
        <Field group label="Gültig ab">
          <MonthInput value={form.validFrom} onChange={(validFrom) => setForm((f) => ({ ...f, validFrom }))} />
        </Field>
        <Field label="Notiz (optional)">
          <Input placeholder="z. B. Mieterhöhung laut Vertrag" value={form.note} onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))} />
        </Field>
        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <Button type="button" onClick={() => onOpenChange(false)}>
            Abbrechen
          </Button>
          <Button type="submit" variant="primary" disabled={!valid || save.isPending}>
            Speichern
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
