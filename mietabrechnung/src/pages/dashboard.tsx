import { useState } from "react";
import { Link } from "wouter";
import { ArrowRight, KeyRound, Plus, Receipt } from "lucide-react";
import { useCategories, useItems, useReport } from "@/lib/api";
import { addMonths, currentMonth, formatEuro, intervalInfo, monthLabel, percentChange } from "@/lib/format";
import { Avatar, Badge, Button, Card, CardHeader, Delta, Dot, Empty, MonthPicker, PageHeader, Stat } from "@/components/ui";
import { ItemDialog } from "@/components/dialogs";
import { CategoryPie, RentSplitChart, type CategorySlice } from "@/components/charts";
import { QuarterForecastCard, TenantTransferCard } from "@/components/quarters";
import { cn } from "@/lib/cn";
import { isActive } from "@shared/calc.ts";

export default function Dashboard() {
  const [month, setMonth] = useState(currentMonth);
  const [dialog, setDialog] = useState<{ open: boolean; itemId?: number }>({ open: false });
  const { data: report } = useReport(addMonths(month, -11), month);
  const { data: items = [] } = useItems();
  const { data: categories = [] } = useCategories();

  if (!report) return <PageHeader title="Übersicht" />;

  const cur = report.months[report.months.length - 1];
  const prev = report.months[report.months.length - 2];
  const allTenants = report.persons.filter((p) => p.role === "tenant");
  const tenants = allTenants.filter((p) => isActive(p, month));
  const owners = report.persons.filter((p) => p.role === "owner" && isActive(p, month));
  const itemById = new Map(items.map((i) => [i.id, i]));
  const monthCosts = Object.entries(cur.byItem)
    .map(([id, amount]) => ({ item: itemById.get(Number(id)), amount }))
    .filter((c) => c.item)
    .sort((a, b) => b.amount - a.amount);
  // Alle Hauskosten des Monats (umlagefähig + in der Miete enthalten) und was davon die Mieter tatsächlich zahlen
  const houseTotal = cur.costTotal + cur.includedTotal;
  const prevHouseTotal = prev ? prev.costTotal + prev.includedTotal : 0;
  const tenantCosts = tenants.reduce((s, t) => s + cur.persons[t.id].costs, 0);
  const tenantRent = tenants.reduce((s, t) => s + cur.persons[t.id].rent, 0);
  const tenantTotal = tenants.reduce((s, t) => s + cur.persons[t.id].total, 0);
  const catById = new Map(categories.map((c) => [c.id, c]));
  // Tortendiagramm: alle Hauskosten des Monats je Kategorie, mit den einzelnen Posten für den Tooltip
  const sliceById = new Map<number, CategorySlice>();
  for (const { item, amount } of monthCosts) {
    if (!item || amount <= 0) continue;
    const cat = catById.get(item.categoryId);
    const slice =
      sliceById.get(item.categoryId) ??
      ({ id: item.categoryId, name: cat?.name ?? "Unbekannt", color: cat?.color ?? "#64748b", total: 0, items: [] } satisfies CategorySlice);
    slice.total += amount;
    slice.items.push({ id: item.id, label: item.description || intervalInfo(item.interval).label, amount, inRent: item.inRent });
    sliceById.set(item.categoryId, slice);
  }
  const slices = [...sliceById.values()];
  // Durchschnitt nur über Monate, in denen überhaupt Kosten anfielen (sonst verfälschen Monate vor dem ersten Posten)
  const costMonths = report.months.filter((m) => m.costTotal !== 0).length;
  const avgCosts = costMonths ? Math.round(report.totals.costs / costMonths) : 0;

  return (
    <>
      <PageHeader title="Übersicht" subtitle={`Abrechnung für ${monthLabel(month)}`}>
        <MonthPicker value={month} onChange={setMonth} />
        <Button variant="primary" onClick={() => setDialog({ open: true })}>
          <Plus className="h-4 w-4" />
          <span className="hidden sm:inline">Posten</span>
        </Button>
      </PageHeader>

      {/* Mieter-Karten */}
      <div className="grid gap-4 sm:grid-cols-2">
        {tenants.map((t) => {
          const a = cur.persons[t.id];
          return (
            <Card key={t.id} className="relative overflow-hidden p-5 sm:p-6">
              <div
                className="pointer-events-none absolute -right-16 -top-20 h-48 w-48 rounded-full opacity-20 blur-3xl"
                style={{ backgroundColor: t.color }}
              />
              <div className="flex items-center gap-3">
                <Avatar name={t.name} color={t.color} size="lg" />
                <div>
                  <p className="font-semibold">{t.name}</p>
                  <p className="text-[13px] text-muted">Mieter · zahlt für {monthLabel(month)}</p>
                </div>
              </div>
              <p className="mt-5 text-[34px] font-semibold leading-none tracking-tight tnum">{formatEuro(a.total)}</p>
              <div className="mt-5 grid grid-cols-2 gap-3 border-t border-line pt-4 text-sm">
                <div>
                  <p className="text-[13px] text-muted">Miete</p>
                  <p className="mt-0.5 font-medium tnum">{formatEuro(a.rent)}</p>
                </div>
                <div>
                  <p className="text-[13px] text-muted">Nebenkosten-Anteil</p>
                  <p className="mt-0.5 font-medium tnum">{formatEuro(a.costs)}</p>
                </div>
              </div>
            </Card>
          );
        })}
        {tenants.length === 0 && (
          <Card className="sm:col-span-2">
            <Empty
              icon={<KeyRound className="h-5 w-5" />}
              title={allTenants.length ? `Im ${monthLabel(month)} wohnt kein Mieter im Haus` : "Keine Mieter angelegt"}
              text={
                allTenants.length
                  ? "Die Kosten dieses Monats tragen allein die Besitzer. Ein- und Auszugsmonat stehen in den Einstellungen bei der jeweiligen Person."
                  : "Lege in den Einstellungen Personen mit der Rolle „Mieter“ an."
              }
              action={
                <Link href="/einstellungen">
                  <Button>Zu den Einstellungen</Button>
                </Link>
              }
            />
          </Card>
        )}
      </div>

      {/* Beide Mieter-Karten laufen in eine Gesamtsumme zusammen – die Mieter zahlen in der Regel gemeinsam */}
      {tenants.length > 1 && (
        <>
          <div aria-hidden className="relative mx-auto hidden h-7 w-[calc(50%+0.5rem)] sm:block">
            <div className="absolute inset-x-0 top-0 h-3.5 rounded-b-xl border-x border-b border-accent/40" />
            <div className="absolute left-1/2 top-3.5 h-3.5 w-px bg-accent/40" />
          </div>
          <div aria-hidden className="mx-auto h-5 w-px bg-accent/40 sm:hidden" />
          <Card className="relative overflow-hidden border-accent/30 p-5 sm:p-6">
            <div className="pointer-events-none absolute inset-0 bg-accent/[0.06]" />
            <div className="relative flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
              <div>
                <div className="flex items-center gap-3">
                  <div className="flex gap-1.5">
                    {tenants.map((t) => (
                      <Avatar key={t.id} name={t.name} color={t.color} />
                    ))}
                  </div>
                  <div>
                    <p className="font-semibold">{tenants.map((t) => t.name).join(" + ")}</p>
                    <p className="text-[13px] text-muted">Zusammen fällig für {monthLabel(month)}</p>
                  </div>
                </div>
                <p className="mt-4 text-[34px] font-semibold leading-none tracking-tight tnum">{formatEuro(tenantTotal)}</p>
              </div>
              <div className="flex gap-8 text-sm">
                <div>
                  <p className="text-[13px] text-muted">Miete</p>
                  <p className="mt-0.5 font-medium tnum">{formatEuro(tenantRent)}</p>
                </div>
                <div>
                  <p className="text-[13px] text-muted">Nebenkosten</p>
                  <p className="mt-0.5 font-medium tnum">{formatEuro(tenantCosts)}</p>
                </div>
              </div>
            </div>
          </Card>
        </>
      )}

      <TenantTransferCard month={month} onSelectMonth={setMonth} className="mt-4" />

      {/* Kennzahlen */}
      <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat
          label="Nebenkosten gesamt"
          value={formatEuro(houseTotal)}
          hint={
            cur.includedTotal ? (
              `ganzes Haus · davon ${formatEuro(cur.includedTotal)} in der Miete enthalten`
            ) : (
              <>
                ganzes Haus · <Delta value={percentChange(houseTotal, prevHouseTotal)} /> zum Vormonat
              </>
            )
          }
        />
        <Stat
          label="Nebenkosten Mieter"
          value={formatEuro(tenantCosts)}
          hint={
            tenants.length
              ? tenants.map((t) => `${t.name} ${formatEuro(cur.persons[t.id].costs)}`).join(" · ")
              : "kein Mieter im Haus"
          }
        />
        <Stat label="Gesamtmiete" value={formatEuro(cur.rentTotal)} hint={cur.rentTotal ? "für alle Mieter" : tenants.length ? <Link href="/miete" className="text-accent">Miete festlegen →</Link> : "kein Mieter im Haus"} />
        <Stat
          label="Ø umlagefähig"
          value={formatEuro(avgCosts)}
          hint={costMonths >= 12 ? "pro Monat, letzte 12 Monate" : `pro Monat, über ${costMonths} Monat${costMonths === 1 ? "" : "e"} mit Kosten`}
        />
      </div>

      <QuarterForecastCard month={month} className="mt-4" />

      <div className="mt-4 grid gap-4 lg:grid-cols-5">
        {/* Monatliche Kosten: in der Miete enthalten / on top */}
        <Card className="lg:col-span-3">
          <CardHeader title="Monatliche Kosten" subtitle="Letzte 12 Monate · ganzes Haus, in der Miete enthalten und on top" />
          <div className="px-3 pb-4 pt-4 sm:px-5">
            {report.totals.costs || report.totals.included ? (
              <RentSplitChart report={report} height={330} />
            ) : (
              <Empty icon={<Receipt className="h-5 w-5" />} title="Noch keine Daten" text="Sobald Nebenkosten erfasst sind, erscheint hier der Verlauf." />
            )}
          </div>
        </Card>

        {/* Kosten nach Kategorie */}
        <Card className="lg:col-span-2">
          <CardHeader title="Kosten nach Kategorie" subtitle={`${monthLabel(month)} · Segment zeigt die Posten`} />
          <div className="px-5 pb-5 pt-4">
            {slices.length ? (
              <CategoryPie slices={slices} />
            ) : (
              <Empty icon={<Receipt className="h-5 w-5" />} title="Keine Posten" text={`Für ${monthLabel(month)} fallen keine Kosten an.`} />
            )}
          </div>
        </Card>

        {/* Posten des Monats */}
        <Card className="flex flex-col lg:col-span-5">
          <CardHeader
            title="Posten im Monat"
            subtitle={`${monthCosts.length} Posten · ${formatEuro(cur.costTotal)}${cur.includedTotal ? ` · + ${formatEuro(cur.includedTotal)} in Miete` : ""}`}
            action={
              <Link href="/nebenkosten" className="flex items-center gap-1 text-[13px] font-medium text-accent hover:underline">
                Alle <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          <div className="flex-1 px-2 pb-3 pt-3">
            {monthCosts.length === 0 ? (
              <Empty
                icon={<Receipt className="h-5 w-5" />}
                title="Keine Posten"
                text={`Für ${monthLabel(month)} fallen keine Nebenkosten an. Lege wiederkehrende Posten einmal an, sie laufen dann automatisch weiter.`}
                action={
                  <Button size="sm" onClick={() => setDialog({ open: true })}>
                    <Plus className="h-3.5 w-3.5" /> Posten anlegen
                  </Button>
                }
              />
            ) : (
              <ul className="lg:grid lg:grid-cols-2 lg:gap-x-2">
                {monthCosts.map(({ item: c, amount }) => {
                  const cat = catById.get(c!.categoryId);
                  const info = intervalInfo(c!.interval);
                  return (
                    <li key={c!.id}>
                      <button
                        onClick={() => setDialog({ open: true, itemId: c!.id })}
                        className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-raised"
                      >
                        <Dot color={cat?.color ?? "#64748b"} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">{cat?.name ?? "Unbekannt"}</p>
                          <p className="truncate text-xs text-subtle">
                            {[c!.inRent ? "in Miete enthalten" : "", info.label + (c!.interval > 1 ? " · anteilig" : ""), c!.description]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                        </div>
                        <span className={cn("text-sm font-medium tnum", c!.inRent && "text-subtle")}>{formatEuro(amount)}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </Card>
      </div>

      {/* Besitzer */}
      {owners.length > 0 && (
        <Card className="mt-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-[15px] font-semibold tracking-tight">Anteile der Besitzer</p>
              <p className="mt-0.5 text-[13px] text-muted">Anteil an allen Hauskosten – wird ausgewiesen, aber nicht in Rechnung gestellt</p>
            </div>
            <div className="flex flex-wrap gap-6">
              {owners.map((o) => (
                <div key={o.id} className="flex items-center gap-3">
                  <Avatar name={o.name} color={o.color} />
                  <div>
                    <p className="text-sm font-medium">
                      {o.name} <Badge className="ml-1">Besitzer</Badge>
                    </p>
                    <p className="text-sm text-muted tnum">{formatEuro(cur.persons[o.id].costs + cur.persons[o.id].included)}</p>
                    {cur.persons[o.id].included !== 0 && (
                      <p className="text-xs text-subtle tnum">
                        {formatEuro(cur.persons[o.id].costs)} umgelegt + {formatEuro(cur.persons[o.id].included)} in Miete enthalten
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Card>
      )}

      <ItemDialog
        open={dialog.open}
        item={items.find((i) => i.id === dialog.itemId) ?? null}
        defaultMonth={month}
        onOpenChange={(open) => setDialog((d) => ({ ...d, open }))}
      />
    </>
  );
}
