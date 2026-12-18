import { Link } from "wouter";
import { ArrowRight } from "lucide-react";
import type { QuarterReport, Report } from "@shared/types.ts";
import { buildQuarters, quarterOf } from "@shared/calc.ts";
import { useReport } from "@/lib/api";
import { addMonths, currentMonth, formatEuro, quarterLabel, quarterRange } from "@/lib/format";
import { cn } from "@/lib/cn";
import { Avatar, Badge, Card, CardHeader, Dot } from "./ui";

const STATUS: Record<QuarterReport["status"], { label: string; className: string }> = {
  past: { label: "abgeschlossen", className: "" },
  current: { label: "laufend", className: "bg-accent/15 text-accent" },
  future: { label: "Prognose", className: "bg-warn/15 text-warn" },
};

export function QuarterStatus({ status }: { status: QuarterReport["status"] }) {
  return <Badge className={STATUS[status].className}>{STATUS[status].label}</Badge>;
}

/** Übersicht: Nebenkosten-Abschlag des laufenden und des nächsten Quartals je Mieter. */
export function QuarterForecastCard({ month, className }: { month: string; className?: string }) {
  const q = quarterOf(month);
  const next = quarterOf(addMonths(q.to, 1));
  const { data: report } = useReport(q.from, next.to);
  if (!report) return null;
  const quarters = buildQuarters(report, currentMonth());
  const tenants = report.persons.filter((p) => p.role === "tenant");
  if (tenants.length === 0) return null;

  return (
    <Card className={className}>
      <CardHeader
        title="Quartalsabschlag Nebenkosten"
        subtitle="Voraussichtlicher Nebenkosten-Anteil je Mieter – aus den laufenden Posten hochgerechnet, ohne Miete"
        action={
          <Link href="/endabrechnung" className="flex shrink-0 items-center gap-1 text-[13px] font-medium text-accent hover:underline">
            Alle Quartale <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        }
      />
      <div className="grid gap-3 p-5 sm:grid-cols-2">
        {quarters.map((qr) => (
          <div key={qr.key} className="rounded-xl border border-line bg-bg/40 p-4">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-semibold">
                {quarterLabel(qr)} <span className="ml-1 font-normal text-subtle">{quarterRange(qr)}</span>
              </p>
              <QuarterStatus status={qr.status} />
            </div>
            <ul className="mt-3 space-y-2">
              {tenants.map((t) => (
                <li key={t.id} className="flex items-center gap-2.5">
                  <Avatar name={t.name} color={t.color} size="sm" />
                  <span className="flex-1 text-sm text-muted">{t.name}</span>
                  <span className="text-lg font-semibold tracking-tight tnum">{formatEuro(qr.persons[t.id].costs)}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 border-t border-line pt-3 text-xs text-subtle tnum">
              Haus gesamt {formatEuro(qr.costTotal)}
              {qr.costMonths > 0 && (
                <>
                  {" "}
                  · ≈ {formatEuro(Math.round(qr.persons[tenants[0].id].costs / qr.costMonths))} je Mieter und Monat
                  {qr.costMonths < 3 && ` (${qr.costMonths} von 3 Monaten mit Kosten)`}
                </>
              )}
            </p>
          </div>
        ))}
      </div>
    </Card>
  );
}

/** Endabrechnung: alle Quartale eines Jahres mit dem Nebenkosten-Anteil je Mieter. */
export function QuarterTable({ report, className }: { report: Report; className?: string }) {
  const quarters = buildQuarters(report, currentMonth());
  const tenants = report.persons.filter((p) => p.role === "tenant");
  if (quarters.length === 0 || tenants.length === 0) return null;
  const hasForecast = quarters.some((q) => q.status !== "past");

  return (
    <Card className={className}>
      <CardHeader
        title="Quartalsabschläge Nebenkosten"
        subtitle={
          hasForecast
            ? "Nebenkosten-Anteil je Mieter und Quartal – laufende und künftige Quartale sind aus den aktuellen Posten hochgerechnet"
            : "Nebenkosten-Anteil je Mieter und Quartal"
        }
      />
      <div className="overflow-x-auto px-5 pb-5 pt-3">
        <table className="w-full min-w-[520px] text-sm">
          <thead>
            <tr className="text-[12px] uppercase tracking-wide text-subtle">
              <th className="py-2 text-left font-medium">Quartal</th>
              <th className="py-2 text-left font-medium">Stand</th>
              <th className="py-2 text-right font-medium">Nebenkosten Haus</th>
              {tenants.map((t) => (
                <th key={t.id} className="py-2 text-right font-medium">
                  <span className="inline-flex items-center gap-1.5">
                    <Dot color={t.color} className="h-2 w-2" />
                    {t.name}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {quarters.map((q) => (
              <tr key={q.key} className={cn(q.costTotal === 0 && "text-subtle")}>
                <td className="py-2.5">
                  <span className="font-medium">Q{q.quarter}</span> <span className="ml-1 text-subtle">{quarterRange(q)}</span>
                </td>
                <td className="py-2.5">
                  <QuarterStatus status={q.status} />
                </td>
                <td className="py-2.5 text-right text-muted tnum">{formatEuro(q.costTotal)}</td>
                {tenants.map((t) => (
                  <td key={t.id} className="py-2.5 text-right font-medium tnum">
                    {formatEuro(q.persons[t.id].costs)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-line font-semibold">
              <td className="pt-3" colSpan={2}>
                Summe
              </td>
              <td className="pt-3 text-right tnum">{formatEuro(report.totals.costs)}</td>
              {tenants.map((t) => (
                <td key={t.id} className="pt-3 text-right tnum">
                  {formatEuro(report.totals.perPerson[t.id].costs)}
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>
    </Card>
  );
}
