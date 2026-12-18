import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Report } from "@shared/types.ts";
import { formatEuro, formatEuroShort, monthLabel, monthShort } from "@/lib/format";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { Dot } from "./ui";

const axis = { fontSize: 12, fill: "rgb(var(--subtle))" };

function TooltipBox({
  title,
  rows,
  total,
  note,
}: {
  title: string;
  rows: { name: string; color: string; value: number }[];
  total?: number;
  note?: string;
}) {
  return (
    <div className="min-w-[180px] rounded-xl border border-line bg-raised/95 px-3 py-2.5 text-[13px] shadow-xl backdrop-blur">
      <p className="mb-1.5 font-medium">{title}</p>
      {rows.map((r) => (
        <div key={r.name} className="flex items-center justify-between gap-4 py-0.5">
          <span className="flex items-center gap-2 text-muted">
            <Dot color={r.color} className="h-2 w-2" />
            {r.name}
          </span>
          <span className="tnum">{formatEuro(r.value)}</span>
        </div>
      ))}
      {total !== undefined && rows.length > 1 && (
        <div className="mt-1.5 flex justify-between border-t border-line pt-1.5 font-medium">
          <span>Summe</span>
          <span className="tnum">{formatEuro(total)}</span>
        </div>
      )}
      {note && <p className="mt-1.5 text-xs text-subtle">{note}</p>}
    </div>
  );
}

/** Gestapelte Monatsbalken der Nebenkosten nach Kategorie. */
export function MonthlyCostsChart({ report, height = 260 }: { report: Report; height?: number }) {
  const cats = report.categories.filter((c) => c.total !== 0);
  const data = report.months.map((m) => ({
    month: m.month,
    total: m.costTotal,
    ...Object.fromEntries(cats.map((c) => [`c${c.id}`, m.byCategory[c.id] ?? 0])),
  }));

  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 4, left: 4, bottom: 0 }} barCategoryGap="22%">
          <CartesianGrid vertical={false} stroke="rgb(var(--line))" strokeDasharray="3 3" />
          <XAxis dataKey="month" tickFormatter={monthShort} tick={axis} axisLine={false} tickLine={false} />
          <YAxis tickFormatter={(v) => formatEuroShort(v)} tick={axis} axisLine={false} tickLine={false} width={64} />
          <Tooltip
            cursor={{ fill: "rgb(var(--raised))", radius: 8 }}
            content={({ active, payload, label }) =>
              active && payload?.length ? (
                <TooltipBox
                  title={monthLabel(String(label))}
                  total={payload[0].payload.total}
                  rows={cats
                    .map((c) => ({ name: c.name, color: c.color, value: payload[0].payload[`c${c.id}`] as number }))
                    .filter((r) => r.value !== 0)}
                />
              ) : null
            }
          />
          {cats.map((c, i) => (
            <Bar
              key={c.id}
              dataKey={`c${c.id}`}
              stackId="a"
              fill={c.color}
              radius={i === cats.length - 1 ? [6, 6, 0, 0] : [0, 0, 0, 0]}
              maxBarSize={40}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Ringdiagramm der Nebenkosten nach Kategorie, mit Legende. */
export function CategoryDonut({ report }: { report: Report }) {
  const data = report.categories.filter((c) => c.total !== 0).sort((a, b) => b.total - a.total);
  const total = data.reduce((s, c) => s + c.total, 0);

  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row">
      <div className="relative h-48 w-48 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="total" nameKey="name" innerRadius="68%" outerRadius="100%" paddingAngle={2} stroke="none">
              {data.map((c) => (
                <Cell key={c.id} fill={c.color} />
              ))}
            </Pie>
            <Tooltip
              content={({ active, payload }) =>
                active && payload?.length ? (
                  <TooltipBox
                    title={String(payload[0].name)}
                    rows={[{ name: "Betrag", color: String(payload[0].payload.color), value: Number(payload[0].value) }]}
                  />
                ) : null
              }
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xs text-subtle">Gesamt</span>
          <span className="text-lg font-semibold tnum">{formatEuroShort(total)}</span>
        </div>
      </div>
      <ul className="w-full space-y-2.5">
        {data.map((c) => (
          <li key={c.id} className="flex items-center gap-3 text-sm">
            <Dot color={c.color} />
            <span className="flex-1 truncate text-muted">{c.name}</span>
            <span className="tnum text-subtle">{total ? Math.round((c.total / total) * 100) : 0} %</span>
            <span className="w-24 text-right font-medium tnum">{formatEuro(c.total)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const SPLIT = [
  { key: "included", name: "In der Miete enthalten", color: "var(--chart-in-rent)" },
  { key: "onTop", name: "On top (umgelegt)", color: "var(--chart-on-top)" },
] as const;

/** Monatliche Hauskosten als ein Balken: unten der Teil, der in der Miete steckt, darüber die umgelegten Kosten. */
export function RentSplitChart({ report, height = 260 }: { report: Report; height?: number }) {
  const tenants = report.persons.filter((p) => p.role === "tenant");
  const data = report.months.map((m) => ({
    month: m.month,
    included: m.includedTotal,
    onTop: m.costTotal,
    total: m.includedTotal + m.costTotal,
    tenants: tenants.reduce((s, t) => s + (m.persons[t.id]?.costs ?? 0), 0),
  }));

  return (
    <div>
      <ul className="mb-3 flex flex-wrap gap-x-5 gap-y-1 px-2 text-[13px] text-muted">
        {SPLIT.map((s) => (
          <li key={s.key} className="flex items-center gap-2">
            <Dot color={s.color} className="h-2 w-2" />
            {s.name}
          </li>
        ))}
      </ul>
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 4, left: 4, bottom: 0 }} barCategoryGap="22%">
            <CartesianGrid vertical={false} stroke="rgb(var(--line))" strokeDasharray="3 3" />
            <XAxis dataKey="month" tickFormatter={monthShort} tick={axis} axisLine={false} tickLine={false} />
            <YAxis tickFormatter={(v) => formatEuroShort(v)} tick={axis} axisLine={false} tickLine={false} width={64} />
            <Tooltip
              cursor={{ fill: "rgb(var(--raised))", radius: 8 }}
              content={({ active, payload, label }) =>
                active && payload?.length ? (
                  <TooltipBox
                    title={monthLabel(String(label))}
                    total={payload[0].payload.total}
                    rows={[...SPLIT]
                      .reverse()
                      .map((s) => ({ name: s.name, color: s.color, value: payload[0].payload[s.key] as number }))
                      .filter((r) => r.value !== 0)}
                    note={
                      payload[0].payload.onTop
                        ? `Davon zahlen die Mieter ${formatEuro(payload[0].payload.tenants)}`
                        : undefined
                    }
                  />
                ) : null
              }
            />
            {/* Fläche als Kontur: 2 px Abstand zwischen den beiden Segmenten */}
            <Bar dataKey="included" stackId="a" fill={SPLIT[0].color} stroke="rgb(var(--surface))" strokeWidth={2} maxBarSize={40} />
            <Bar
              dataKey="onTop"
              stackId="a"
              fill={SPLIT[1].color}
              stroke="rgb(var(--surface))"
              strokeWidth={2}
              radius={[6, 6, 0, 0]}
              maxBarSize={40}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export interface CategorySlice {
  id: number;
  name: string;
  color: string;
  total: number;
  items: { id: number; label: string; amount: number; inRent: boolean }[];
}

/** Kosten eines Monats nach Kategorie; beim Überfahren (oder Antippen) erscheinen die einzelnen Posten der Kategorie. */
export function CategoryPie({ slices }: { slices: CategorySlice[] }) {
  const data = [...slices].sort((a, b) => b.total - a.total);
  const total = data.reduce((s, c) => s + c.total, 0);
  const pct = (v: number) => (total ? Math.round((v / total) * 100) : 0);
  // Eigene Detailfläche statt Recharts-Tooltip: Der Ring ist schmaler als die Postenliste, ein Tooltip liefe aus der Karte.
  const [activeId, setActiveId] = useState<number | null>(null);
  const active = data.find((c) => c.id === activeId) ?? null;

  return (
    <div className="relative flex flex-col items-center gap-5">
      <div className="relative h-48 w-48 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="total"
              nameKey="name"
              innerRadius="62%"
              outerRadius="100%"
              paddingAngle={2}
              stroke="none"
              startAngle={90}
              endAngle={-270}
              isAnimationActive={false}
              onMouseEnter={(_, i) => setActiveId(data[i]?.id ?? null)}
              onMouseLeave={() => setActiveId(null)}
              onClick={(_, i) => setActiveId((id) => (id === data[i]?.id ? null : (data[i]?.id ?? null)))}
            >
              {data.map((c) => (
                <Cell key={c.id} fill={c.color} fillOpacity={active && active.id !== c.id ? 0.3 : 1} className="cursor-pointer outline-none" />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="max-w-[6.5rem] truncate text-xs text-subtle">{active ? active.name : "Gesamt"}</span>
          <span className="text-lg font-semibold tnum">{formatEuroShort(active ? active.total : total)}</span>
          {active && <span className="text-xs text-subtle tnum">{pct(active.total)} %</span>}
        </div>
      </div>
      <ul className="w-full space-y-2">
        {data.map((c) => (
          <li
            key={c.id}
            className={cn("flex items-center gap-2.5 text-sm transition-opacity", active && active.id !== c.id && "opacity-40")}
            title={c.name}
          >
            <Dot color={c.color} />
            <span className="min-w-0 flex-1 truncate text-muted">{c.name}</span>
            <span className="shrink-0 text-xs tnum text-subtle">{pct(c.total)} %</span>
            <span className="shrink-0 text-right font-medium tnum">{formatEuro(c.total)}</span>
          </li>
        ))}
      </ul>
      {active && (
        <div
          className="pointer-events-none absolute inset-x-0 top-[13rem] z-20 rounded-xl border border-line bg-raised px-3 py-2.5 text-[13px] shadow-xl"
          role="status"
        >
          <div className="mb-1.5 flex items-center justify-between gap-4 font-medium">
            <span className="flex min-w-0 items-center gap-2">
              <Dot color={active.color} className="h-2 w-2" />
              <span className="truncate">{active.name}</span>
            </span>
            <span className="shrink-0 tnum">{formatEuro(active.total)}</span>
          </div>
          <ul className="border-t border-line pt-1.5">
            {active.items.map((i) => (
              <li key={i.id} className="flex items-baseline justify-between gap-4 py-0.5">
                <span className="min-w-0 text-muted">
                  <span className="line-clamp-2">{i.label}</span>
                  {i.inRent && <span className="block whitespace-nowrap text-xs text-subtle">in Miete enthalten</span>}
                </span>
                <span className="shrink-0 tnum">{formatEuro(i.amount)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
