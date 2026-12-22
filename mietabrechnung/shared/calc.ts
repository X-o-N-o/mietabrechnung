import type { Category, Charge, Item, MonthReport, Person, PersonAmounts, QuarterReport, Rent, Report } from "./types.ts";

/**
 * Teilt einen Cent-Betrag nach Gewichten auf, sodass die Summe exakt stimmt
 * (Largest-Remainder-Verfahren). Restcents gehen an die Positionen mit dem
 * größten Bruchteil; bei Gleichstand rotiert der Start über `offset`, damit
 * nicht immer dieselbe Person den Extra-Cent bekommt.
 */
export function splitCents(total: number, weights: number[], offset = 0): number[] {
  const n = weights.length;
  const sumW = weights.reduce((a, b) => a + b, 0);
  if (n === 0 || sumW <= 0) return weights.map(() => 0);

  const sign = total < 0 ? -1 : 1;
  const abs = Math.abs(total);
  const exact = weights.map((w) => (abs * w) / sumW);
  const base = exact.map(Math.floor);
  let rest = abs - base.reduce((a, b) => a + b, 0);

  // Rotiert nur über Positionen mit Gewicht – sonst bekäme bei abwesenden Personen immer dieselbe den Extra-Cent
  const present = weights.map((_, i) => i).filter((i) => weights[i] > 0);
  const m = present.length;
  const rank = new Map(present.map((i, k) => [i, (((k - offset) % m) + m) % m]));
  const order = [...present].sort((a, b) => {
    const diff = exact[b] - base[b] - (exact[a] - base[a]);
    return Math.abs(diff) > 1e-9 ? diff : rank.get(a)! - rank.get(b)!;
  });

  for (let k = 0; rest > 0; k = (k + 1) % order.length, rest--) base[order[k]]++;
  return base.map((v) => v * sign || 0);
}

export function monthIndex(month: string): number {
  const [y, m] = month.split("-").map(Number);
  return y * 12 + (m - 1);
}

export function monthFromIndex(idx: number): string {
  const y = Math.floor(idx / 12);
  const m = (idx % 12) + 1;
  return `${y}-${String(m).padStart(2, "0")}`;
}

export function monthRange(from: string, to: string): string[] {
  const out: string[] = [];
  for (let i = monthIndex(from); i <= monthIndex(to); i++) out.push(monthFromIndex(i));
  return out;
}

/** Gültige Gesamtmiete für einen Monat (letzte Mietangabe mit validFrom <= Monat). */
export function rentForMonth(rents: Rent[], month: string): number {
  let current: Rent | undefined;
  for (const r of rents) {
    if (r.validFrom <= month && (!current || r.validFrom >= current.validFrom)) current = r;
  }
  return current?.amount ?? 0;
}

/** Betrag eines Postens, der für eine Fälligkeit im angegebenen Monat gilt. */
export function amountAt(item: Item, month: string): number {
  let current = item.amounts[0];
  for (const a of item.amounts) if (a.validFrom <= month && a.validFrom >= current.validFrom) current = a;
  return current?.amount ?? 0;
}

/**
 * Rechnet Posten in monatliche Belastungen für den Zeitraum from–to um.
 * Wiederkehrende Beträge werden gleichmäßig auf die Monate ihres Turnus verteilt
 * (z. B. Jahresbetrag / 12), einmalige Posten fallen voll im Startmonat an.
 * Der Betrag einer Periode richtet sich nach dem Wert, der zu Periodenbeginn gilt.
 */
export function expandItems(items: Item[], from: string, to: string): Charge[] {
  const lo = monthIndex(from);
  const hi = monthIndex(to);
  const out: Charge[] = [];
  for (const item of items) {
    if (item.amounts.length === 0) continue;
    const start = monthIndex(item.startMonth);
    const end = Math.min(item.endMonth ? monthIndex(item.endMonth) : Infinity, hi);
    const push = (idx: number, amount: number) => {
      if (idx >= lo && idx <= end && amount !== 0)
        out.push({ itemId: item.id, categoryId: item.categoryId, month: monthFromIndex(idx), amount, inRent: item.inRent });
    };

    if (item.interval === 0) {
      push(start, amountAt(item, item.startMonth));
      continue;
    }
    const n = item.interval;
    // erste Periode, die in den Zeitraum hineinreicht
    let period = start + Math.max(0, Math.floor((lo - start) / n)) * n;
    for (; period <= end; period += n) {
      const parts = splitCents(amountAt(item, monthFromIndex(period)), Array(n).fill(1), period);
      parts.forEach((p, j) => push(period + j, p));
    }
  }
  return out;
}

/** Erste Fälligkeit ab dem angegebenen Monat – erst dann wirkt ein ab `month` gültiger Betrag. */
export function nextDue(item: Pick<Item, "interval" | "startMonth">, month: string): string {
  const start = monthIndex(item.startMonth);
  if (item.interval === 0) return item.startMonth;
  return monthFromIndex(start + Math.max(0, Math.ceil((monthIndex(month) - start) / item.interval)) * item.interval);
}

/** Betrag, mit dem der Posten im angegebenen Monat tatsächlich berechnet wird (Wert zu Beginn der laufenden Periode). */
export function chargedAmount(item: Item, month: string): number {
  const start = monthIndex(item.startMonth);
  const periods = item.interval ? Math.max(0, Math.floor((monthIndex(month) - start) / item.interval)) : 0;
  return amountAt(item, monthFromIndex(start + periods * item.interval));
}

/** Nächste Betragsänderung nach dem angegebenen Monat, mit dem Monat, ab dem sie berechnet wird. */
export function nextChange(item: Item, month: string): { month: string; amount: number } | null {
  if (item.interval === 0) return null;
  const now = chargedAmount(item, month);
  for (const a of item.amounts) {
    const due = nextDue(item, a.validFrom);
    if (due <= month || due <= item.startMonth) continue;
    if (item.endMonth && due > item.endMonth) return null;
    const amount = amountAt(item, due);
    if (amount !== now) return { month: due, amount };
  }
  return null;
}

/** Wohnt die Person in diesem Monat im Haus? (Ein- und Auszugsmonat zählen voll mit.) */
export function isActive(p: Person, month: string): boolean {
  return (!p.fromMonth || p.fromMonth <= month) && (!p.toMonth || month <= p.toMonth);
}

/** Summe der Anteile aller Personen, die in diesem Monat im Haus wohnen. */
export function activeShares(persons: Person[], month: string): number {
  return persons.reduce((s, p) => s + (isActive(p, month) ? p.shares : 0), 0);
}

const emptyAmounts = (): PersonAmounts => ({ rent: 0, costs: 0, included: 0, total: 0 });

export function buildReport(
  from: string,
  to: string,
  persons: Person[],
  categories: Category[],
  rents: Rent[],
  charges: Charge[],
): Report {
  const allTenants = persons.filter((p) => p.role === "tenant");

  const catMap = new Map(
    categories.map((c) => [c.id, { id: c.id, name: c.name, color: c.color, total: 0, included: 0, perPerson: {} as Record<number, number>, includedPerPerson: {} as Record<number, number> }]),
  );
  const totals = { rent: 0, costs: 0, included: 0, perPerson: {} as Record<number, PersonAmounts> };
  for (const p of persons) totals.perPerson[p.id] = emptyAmounts();

  const months: MonthReport[] = monthRange(from, to).map((month) => {
    const mr: MonthReport = { month, rentTotal: 0, costTotal: 0, includedTotal: 0, byCategory: {}, byItem: {}, persons: {} };
    for (const p of persons) mr.persons[p.id] = emptyAmounts();

    // Nur wer in diesem Monat im Haus wohnt, trägt Kosten und zahlt Miete
    const shares = persons.map((p) => (isActive(p, month) ? p.shares : 0));
    const tenants = allTenants.filter((t) => isActive(t, month));

    // Miete: Gesamtbetrag zu gleichen Teilen auf die Mieter; ohne Mieter im Haus fällt keine an
    mr.rentTotal = tenants.length ? rentForMonth(rents, month) : 0;
    const rentSplit = splitCents(mr.rentTotal, tenants.map(() => 1), monthIndex(month));
    tenants.forEach((t, i) => (mr.persons[t.id].rent = rentSplit[i]));

    // Nebenkosten: jede Monatsbelastung nach Anteilen auf alle Personen
    for (const c of charges) {
      if (c.month !== month) continue;
      if (c.inRent) {
        // In der Miete enthalten: zählt zu den Hauskosten, wird aber niemandem berechnet.
        // Der Anteil nach Köpfen wird trotzdem ausgewiesen: Besitzer tragen ihn selbst,
        // bei Mietern ist er mit der Miete abgegolten.
        mr.includedTotal += c.amount;
        mr.byItem[c.itemId] = (mr.byItem[c.itemId] ?? 0) + c.amount;
        const cat = catMap.get(c.categoryId);
        if (cat) cat.included += c.amount;
        const split = splitCents(c.amount, shares, c.itemId + monthIndex(month));
        persons.forEach((p, i) => {
          mr.persons[p.id].included += split[i];
          if (cat) cat.includedPerPerson[p.id] = (cat.includedPerPerson[p.id] ?? 0) + split[i];
        });
        continue;
      }
      mr.costTotal += c.amount;
      mr.byCategory[c.categoryId] = (mr.byCategory[c.categoryId] ?? 0) + c.amount;
      mr.byItem[c.itemId] = (mr.byItem[c.itemId] ?? 0) + c.amount;
      const split = splitCents(c.amount, shares, c.itemId + monthIndex(month));
      const cat = catMap.get(c.categoryId);
      if (cat) cat.total += c.amount;
      persons.forEach((p, i) => {
        mr.persons[p.id].costs += split[i];
        if (cat) cat.perPerson[p.id] = (cat.perPerson[p.id] ?? 0) + split[i];
      });
    }

    for (const p of persons) {
      const a = mr.persons[p.id];
      a.total = a.rent + a.costs;
      const t = totals.perPerson[p.id];
      t.rent += a.rent;
      t.costs += a.costs;
      t.included += a.included;
      t.total += a.total;
    }
    totals.rent += mr.rentTotal;
    totals.costs += mr.costTotal;
    totals.included += mr.includedTotal;
    return mr;
  });

  return {
    from,
    to,
    persons,
    months,
    categories: [...catMap.values()].filter((c) => c.total !== 0 || c.included !== 0),
    totals,
  };
}

/** Kalenderquartal eines Monats, mit erstem und letztem Monat. */
export function quarterOf(month: string): { year: number; quarter: number; from: string; to: string } {
  const idx = monthIndex(month);
  const start = idx - (idx % 3);
  return { year: Math.floor(idx / 12), quarter: Math.floor((idx % 12) / 3) + 1, from: monthFromIndex(start), to: monthFromIndex(start + 2) };
}

/**
 * Zeitraum für die Überweisungs-Übersicht der Mieter: vier volle Quartale, normalerweise das
 * Kalenderjahr von `month`. Im Einzugsjahr beginnt er erst mit dem Quartal des ersten Einzugs,
 * damit statt leerer Monate vor dem Einzug die kommenden Monate zu sehen sind.
 */
export function transferWindow(month: string, tenants: Person[]): { from: string; to: string } {
  let from = `${month.slice(0, 4)}-01`;
  if (tenants.length && tenants.every((t) => t.fromMonth)) {
    const moveIn = quarterOf(tenants.map((t) => t.fromMonth!).sort()[0]).from;
    // nur im Einzugsjahr selbst – für frühere Jahre bliebe sonst der gewählte Monat unsichtbar
    if (moveIn > from && moveIn.slice(0, 4) === month.slice(0, 4)) from = moveIn;
  }
  return { from, to: monthFromIndex(monthIndex(from) + 11) };
}

/**
 * Fasst einen Bericht nach Kalenderquartalen zusammen. Weil wiederkehrende Posten automatisch
 * weiterlaufen, enthält ein künftiges Quartal die Prognose – daraus ergibt sich der Quartalsabschlag.
 * Es werden nur Quartale ausgegeben, die der Bericht vollständig abdeckt.
 */
export function buildQuarters(report: Report, now: string): QuarterReport[] {
  const byKey = new Map<string, { q: QuarterReport; months: number }>();
  for (const m of report.months) {
    const { year, quarter, from, to } = quarterOf(m.month);
    const key = `${year}-Q${quarter}`;
    let entry = byKey.get(key);
    if (!entry) {
      const status = to < now ? "past" : from > now ? "future" : "current";
      const persons: Record<number, PersonAmounts> = {};
      for (const p of report.persons) persons[p.id] = emptyAmounts();
      entry = { q: { key, year, quarter, from, to, status, rentTotal: 0, costTotal: 0, persons }, months: 0 };
      byKey.set(key, entry);
    }
    entry.months++;
    entry.q.rentTotal += m.rentTotal;
    entry.q.costTotal += m.costTotal;
    for (const p of report.persons) {
      const a = entry.q.persons[p.id];
      a.rent += m.persons[p.id].rent;
      a.costs += m.persons[p.id].costs;
      a.included += m.persons[p.id].included;
      a.total += m.persons[p.id].total;
    }
  }
  return [...byKey.values()].filter((e) => e.months === 3).map((e) => e.q);
}
