import { useMemo, useState } from "react";
import { KeyRound, Pencil, Plus, Receipt, Repeat, Trash2, TrendingUp } from "lucide-react";
import type { Item } from "@shared/types.ts";
import { activeShares, chargedAmount, nextChange } from "@shared/calc.ts";
import { api, useApiMutation, useCategories, useItems, usePersons, useReport } from "@/lib/api";
import { currentMonth, formatEuro, intervalInfo, monthLabel } from "@/lib/format";
import { Badge, Button, Card, ConfirmButton, Dot, Empty, PageHeader, Stat } from "@/components/ui";
import { AmountDialog, ItemDialog } from "@/components/dialogs";
import { cn } from "@/lib/cn";

type Status = "active" | "planned" | "ended";

export default function CostsPage() {
  const now = currentMonth();
  const [category, setCategory] = useState("all");
  const [dialog, setDialog] = useState<{ open: boolean; itemId?: number }>({ open: false });
  const [amountDialog, setAmountDialog] = useState<{ open: boolean; itemId?: number }>({ open: false });

  const { data: items = [], isPending } = useItems();
  const { data: categories = [] } = useCategories();
  const { data: persons = [] } = usePersons();
  const { data: report } = useReport(now, now);
  const title = (i: Item) => i.description || catById.get(i.categoryId)?.name || "Unbekannt";
  const catById = new Map(categories.map((c) => [c.id, c]));
  const totalShares = activeShares(persons, now);
  const remove = useApiMutation((id: number) => api("DELETE", `items/${id}`), "Posten gelöscht");

  const status = (i: Item): Status => {
    if (i.startMonth > now) return "planned";
    if (i.interval === 0) return i.startMonth === now ? "active" : "ended";
    return i.endMonth && i.endMonth < now ? "ended" : "active";
  };

  const groups = useMemo(() => {
    const filtered = category === "all" ? items : items.filter((i) => String(i.categoryId) === category);
    const sorted = [...filtered].sort(
      (a, b) => (catById.get(a.categoryId)?.name ?? "").localeCompare(catById.get(b.categoryId)?.name ?? "") || a.id - b.id,
    );
    return (
      [
        ["active", "Laufend"],
        ["planned", "Geplant"],
        ["ended", "Beendet & einmalig"],
      ] as const
    )
      .map(([key, label]) => ({ key, label, items: sorted.filter((i) => status(i) === key) }))
      .filter((g) => g.items.length > 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, category, categories]);

  const monthTotal = report?.months[0]?.costTotal ?? 0;
  const monthIncluded = report?.months[0]?.includedTotal ?? 0;
  const editing = items.find((i) => i.id === dialog.itemId) ?? null;
  const changing = items.find((i) => i.id === amountDialog.itemId) ?? null;

  const header = (
    <PageHeader title="Nebenkosten" subtitle="Wiederkehrende Posten des ganzen Hauses – laufen automatisch weiter">
      <Button variant="primary" onClick={() => setDialog({ open: true })}>
        <Plus className="h-4 w-4" /> Posten
      </Button>
    </PageHeader>
  );
  if (isPending || !report) return header;

  return (
    <>
      {header}

      <div className="mb-5 grid grid-cols-2 gap-4 lg:grid-cols-3">
        <Stat
          label={`Nebenkosten ${monthLabel(now)}`}
          value={formatEuro(monthTotal)}
          hint={
            monthIncluded
              ? `umlagefähig · dazu ${formatEuro(monthIncluded)} in der Miete enthalten`
              : "ganzes Haus, Jahres- und Quartalsposten anteilig"
          }
        />
        <Stat label="Je Anteil" value={formatEuro(totalShares ? Math.round(monthTotal / totalShares) : 0)} hint={`bei ${totalShares} Anteilen`} />
        <Stat
          className="col-span-2 lg:col-span-1"
          label="Laufende Posten"
          value={items.filter((i) => status(i) === "active" && i.interval !== 0).length}
          hint="werden jeden Monat automatisch berechnet"
        />
      </div>

      {categories.length > 0 && items.length > 0 && (
        <div className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
          {[{ id: "all", name: "Alle", color: "" }, ...categories.map((c) => ({ ...c, id: String(c.id) }))].map((c) => (
            <button
              key={c.id}
              aria-pressed={category === c.id}
              onClick={() => setCategory(c.id)}
              className={cn(
                "flex shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-[13px] font-medium transition-colors",
                category === c.id ? "border-accent/50 bg-accent/10 text-fg" : "border-line text-muted hover:text-fg",
              )}
            >
              {c.color && <Dot color={c.color} className="h-2 w-2" />}
              {c.name}
            </button>
          ))}
        </div>
      )}

      {items.length === 0 ? (
        <Card>
          <Empty
            icon={<Repeat className="h-5 w-5" />}
            title="Noch keine Nebenkosten"
            text="Lege Posten wie Strom (monatlich), Müll (vierteljährlich) oder Grundsteuer (jährlich) einmal an – die App rechnet sie jeden Monat automatisch weiter."
            action={
              <Button variant="primary" onClick={() => setDialog({ open: true })}>
                <Plus className="h-4 w-4" /> Ersten Posten anlegen
              </Button>
            }
          />
        </Card>
      ) : groups.length === 0 ? (
        <Card>
          <Empty icon={<Receipt className="h-5 w-5" />} title="Keine Posten in dieser Kategorie" />
        </Card>
      ) : (
        <div className="space-y-6">
          {groups.map((g) => (
            <section key={g.key}>
              <h2 className="mb-2 px-1 text-[13px] font-medium uppercase tracking-wide text-subtle">
                {g.label} <span className="ml-1 text-subtle/70">{g.items.length}</span>
              </h2>
              <Card className="overflow-hidden">
                <ul className="divide-y divide-line">
                  {g.items.map((i) => {
                    const cat = catById.get(i.categoryId);
                    const info = intervalInfo(i.interval);
                    const ref = g.key === "planned" ? i.startMonth : g.key === "ended" ? (i.endMonth ?? i.startMonth) : now;
                    const current = chargedAmount(i, ref);
                    const perMonth = i.interval > 0 ? Math.round(current / i.interval) : current;
                    const change = g.key === "ended" ? null : nextChange(i, ref);
                    const period =
                      i.interval === 0
                        ? monthLabel(i.startMonth)
                        : `${i.startMonth > now ? "ab" : "seit"} ${monthLabel(i.startMonth)}${i.endMonth ? ` bis ${monthLabel(i.endMonth)}` : ""}`;
                    const side =
                      i.interval > 1
                        ? `≈ ${formatEuro(perMonth)} / Monat`
                        : !i.inRent && totalShares > 0
                          ? `${formatEuro(Math.round(current / totalShares))} je Anteil`
                          : "";
                    return (
                      <li key={i.id} className={cn("group flex items-center transition-colors hover:bg-raised/40", g.key === "ended" && "opacity-70")}>
                        <button
                          className="flex min-w-0 flex-1 items-start gap-3 px-4 py-3.5 text-left sm:px-5"
                          onClick={() => setDialog({ open: true, itemId: i.id })}
                        >
                          <Dot color={cat?.color ?? "#64748b"} className="mt-1.5" />
                          <span className="min-w-0 flex-1">
                            <span className="flex items-baseline justify-between gap-3">
                              <span className="line-clamp-2 hyphens-auto text-sm font-medium [overflow-wrap:anywhere] sm:line-clamp-1">{title(i)}</span>
                              <span className="whitespace-nowrap text-sm font-semibold tnum">
                                {formatEuro(current)}
                                {info.per && <span className="font-normal text-subtle"> / {info.per}</span>}
                              </span>
                            </span>
                            <span className="mt-1 flex items-start justify-between gap-3 text-xs text-subtle">
                              <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                                <Badge className="shrink-0">{info.label}</Badge>
                                {i.inRent && (
                                  <Badge className="shrink-0 gap-1">
                                    <KeyRound className="h-3 w-3" /> in Miete
                                  </Badge>
                                )}
                                <span>{[i.description && cat?.name, period].filter(Boolean).join(" · ")}</span>
                              </span>
                              <span className="shrink-0 whitespace-nowrap pt-0.5 tnum">{side}</span>
                            </span>
                            {change && (
                              <span className="mt-1.5 block text-xs font-medium text-accent">
                                Ab {monthLabel(change.month)}: {formatEuro(change.amount)}
                              </span>
                            )}
                          </span>
                        </button>
                        <div className="row-actions hidden w-[7.5rem] shrink-0 justify-end pr-3 sm:flex">
                          {i.interval !== 0 && (
                            <Button variant="ghost" size="icon" aria-label="Betrag ändern" title="Betrag ändern" onClick={() => setAmountDialog({ open: true, itemId: i.id })}>
                              <TrendingUp className="h-4 w-4" />
                            </Button>
                          )}
                          <Button variant="ghost" size="icon" aria-label="Bearbeiten" onClick={() => setDialog({ open: true, itemId: i.id })}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <ConfirmButton
                            variant="ghost"
                            size="icon"
                            aria-label="Löschen"
                            title="Posten löschen?"
                            description={`„${title(i)}“ wird mit allen Beträgen gelöscht – auch rückwirkend aus allen Abrechnungen. Wenn er nur nicht mehr anfällt, trage stattdessen ein Ende ein.`}
                            onConfirm={() => remove.mutate(i.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </ConfirmButton>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </Card>
            </section>
          ))}
        </div>
      )}

      <ItemDialog open={dialog.open} item={editing} onOpenChange={(open) => setDialog((d) => ({ ...d, open }))} />
      <AmountDialog open={amountDialog.open} item={changing} onOpenChange={(open) => setAmountDialog((d) => ({ ...d, open }))} />
    </>
  );
}
