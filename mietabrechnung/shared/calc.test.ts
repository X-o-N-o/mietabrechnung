import { test } from "node:test";
import assert from "node:assert/strict";
import { activeShares, amountAt, buildQuarters, buildReport, chargedAmount, expandItems, isActive, nextChange, nextDue, quarterOf, rentForMonth, splitCents, transferWindow } from "./calc.ts";
import type { Item, Person } from "./types.ts";

const persons: Person[] = [
  { id: 1, name: "Dan", role: "owner", shares: 1, color: "", sort: 0 },
  { id: 2, name: "Oma", role: "owner", shares: 1, color: "", sort: 1 },
  { id: 3, name: "Jay", role: "tenant", shares: 1, color: "", sort: 2 },
  { id: 4, name: "Steve", role: "tenant", shares: 1, color: "", sort: 3 },
];
const cats = [{ id: 1, name: "Strom", color: "" }, { id: 2, name: "Wasser", color: "" }];

test("splitCents: Summe stimmt immer", () => {
  for (const total of [0, 1, 3, 100, 101, 12345, 99999, -101]) {
    for (const w of [[1, 1, 1, 1], [1, 1], [2, 1, 1], [1, 0, 1]]) {
      for (let off = 0; off < 4; off++) {
        const s = splitCents(total, w, off);
        assert.equal(s.reduce((a, b) => a + b, 0), total, `${total} ${w} ${off}`);
      }
    }
  }
});

test("splitCents: Rest rotiert mit offset", () => {
  assert.deepEqual(splitCents(101, [1, 1, 1, 1], 0), [26, 25, 25, 25]);
  assert.deepEqual(splitCents(101, [1, 1, 1, 1], 2), [25, 25, 26, 25]);
  assert.deepEqual(splitCents(0, [0, 0], 0), [0, 0]);
});

test("splitCents: Gewichte und Null-Anteile", () => {
  assert.deepEqual(splitCents(400, [2, 1, 1], 0), [200, 100, 100]);
  assert.deepEqual(splitCents(3, [1, 0, 1], 1), [1, 0, 2]);
});

test("rentForMonth: Mieterhöhung mitten im Jahr", () => {
  const rents = [
    { id: 1, amount: 120000, validFrom: "2026-01", note: "" },
    { id: 2, amount: 130000, validFrom: "2026-07", note: "" },
  ];
  assert.equal(rentForMonth(rents, "2025-12"), 0);
  assert.equal(rentForMonth(rents, "2026-06"), 120000);
  assert.equal(rentForMonth(rents, "2026-07"), 130000);
  assert.equal(rentForMonth(rents, "2027-03"), 130000);
});

test("buildReport: Miete nur Mieter, Nebenkosten durch 4, Summen konsistent", () => {
  const rents = [
    { id: 1, amount: 120001, validFrom: "2026-01", note: "" },
    { id: 2, amount: 130000, validFrom: "2026-07", note: "" },
  ];
  const costs = [
    { itemId: 1, categoryId: 1, amount: 10001, month: "2026-01" },
    { itemId: 2, categoryId: 2, amount: 4999, month: "2026-01" },
    { itemId: 3, categoryId: 1, amount: 333, month: "2026-08" },
  ];
  const r = buildReport("2026-01", "2026-12", persons, cats, rents, costs);

  const jan = r.months[0];
  assert.equal(jan.persons[1].rent, 0);
  assert.equal(jan.persons[2].rent, 0);
  assert.equal(jan.persons[3].rent + jan.persons[4].rent, 120001);
  assert.equal(jan.costTotal, 15000);
  for (const p of persons) assert.ok(Math.abs(jan.persons[p.id].costs - 3750) <= 1);
  assert.equal(r.months[6].persons[3].rent, 65000);

  const sumCosts = persons.reduce((s, p) => s + r.totals.perPerson[p.id].costs, 0);
  const sumRent = persons.reduce((s, p) => s + r.totals.perPerson[p.id].rent, 0);
  assert.equal(sumCosts, 15333);
  assert.equal(r.totals.costs, 15333);
  assert.equal(sumRent, r.totals.rent);
  assert.equal(r.totals.rent, 120001 * 6 + 130000 * 6);

  for (const c of r.categories) {
    const s = Object.values(c.perPerson).reduce((a, b) => a + b, 0);
    assert.equal(s, c.total);
  }
});

const item = (p: Partial<Item>): Item => ({
  id: 1, categoryId: 1, description: "", note: "", interval: 1, startMonth: "2026-01", endMonth: null, inRent: false,
  amounts: [{ id: 1, validFrom: "2026-01", amount: 10000 }], ...p,
});
const sumBy = (cs: { month: string; amount: number }[]) =>
  cs.reduce<Record<string, number>>((a, c) => ((a[c.month] = (a[c.month] ?? 0) + c.amount), a), {});

test("amountAt: Betrag gilt bis zur nächsten Änderung", () => {
  const it = item({ amounts: [{ id: 1, validFrom: "2026-01", amount: 100 }, { id: 2, validFrom: "2026-05", amount: 150 }] });
  assert.equal(amountAt(it, "2025-11"), 100);
  assert.equal(amountAt(it, "2026-04"), 100);
  assert.equal(amountAt(it, "2026-05"), 150);
  assert.equal(amountAt(it, "2030-01"), 150);
});

test("expandItems: monatlich läuft weiter, Änderung ab Monat X", () => {
  const it = item({ amounts: [{ id: 1, validFrom: "2026-01", amount: 9000 }, { id: 2, validFrom: "2026-04", amount: 9500 }] });
  const m = sumBy(expandItems([it], "2025-10", "2026-06"));
  assert.deepEqual(m, { "2026-01": 9000, "2026-02": 9000, "2026-03": 9000, "2026-04": 9500, "2026-05": 9500, "2026-06": 9500 });
});

test("expandItems: jährlich wird auf 12 Monate verteilt, Summe exakt", () => {
  const it = item({ interval: 12, startMonth: "2026-02", amounts: [{ id: 1, validFrom: "2026-02", amount: 60001 }] });
  const cs = expandItems([it], "2026-01", "2027-12");
  const m = sumBy(cs);
  assert.equal(m["2026-01"], undefined);
  assert.ok(Math.abs(m["2026-02"] - 5000) <= 1);
  const firstPeriod = cs.filter((c) => c.month >= "2026-02" && c.month <= "2027-01").reduce((s, c) => s + c.amount, 0);
  assert.equal(firstPeriod, 60001);
  assert.equal(cs.length, 23); // Feb 2026 – Dez 2027
});

test("expandItems: Quartal, Zeitraum mitten in Periode, Betragswechsel zu Periodenbeginn", () => {
  const it = item({ interval: 3, startMonth: "2026-01", amounts: [{ id: 1, validFrom: "2026-01", amount: 30000 }, { id: 2, validFrom: "2026-05", amount: 36000 }] });
  const m = sumBy(expandItems([it], "2026-02", "2026-09"));
  // Q2 beginnt im April → gilt noch alter Betrag; Q3 ab Juli → neuer Betrag
  assert.deepEqual(m, { "2026-02": 10000, "2026-03": 10000, "2026-04": 10000, "2026-05": 10000, "2026-06": 10000, "2026-07": 12000, "2026-08": 12000, "2026-09": 12000 });
});

test("expandItems: Ende und einmalige Posten", () => {
  const ended = item({ id: 2, endMonth: "2026-03" });
  const once = item({ id: 3, interval: 0, startMonth: "2026-05", amounts: [{ id: 3, validFrom: "2026-05", amount: 25000 }] });
  const m = sumBy(expandItems([ended, once], "2026-01", "2026-12"));
  assert.deepEqual(m, { "2026-01": 10000, "2026-02": 10000, "2026-03": 10000, "2026-05": 25000 });
  assert.deepEqual(expandItems([once], "2026-06", "2026-12"), []);
});

test("quarterOf: Kalenderquartale", () => {
  assert.deepEqual(quarterOf("2026-12"), { year: 2026, quarter: 4, from: "2026-10", to: "2026-12" });
  assert.deepEqual(quarterOf("2027-01"), { year: 2027, quarter: 1, from: "2027-01", to: "2027-03" });
  assert.deepEqual(quarterOf("2027-05"), { year: 2027, quarter: 2, from: "2027-04", to: "2027-06" });
});

test("buildQuarters: Quartalssummen ergeben die Jahressumme, Status und Prognose stimmen", () => {
  const items = [
    item({ id: 1, interval: 1, startMonth: "2026-12", amounts: [{ id: 1, validFrom: "2026-12", amount: 13000 }, { id: 2, validFrom: "2027-07", amount: 15001 }] }),
    item({ id: 2, categoryId: 2, interval: 12, startMonth: "2026-12", amounts: [{ id: 3, validFrom: "2026-12", amount: 23100 }] }),
    item({ id: 3, interval: 0, startMonth: "2027-05", amounts: [{ id: 4, validFrom: "2027-05", amount: 9999 }] }),
  ];
  const rents = [{ id: 1, amount: 80000, validFrom: "2026-12", note: "" }];
  const report = buildReport("2027-01", "2027-12", persons, cats, rents, expandItems(items, "2027-01", "2027-12"));
  const quarters = buildQuarters(report, "2027-05");

  assert.deepEqual(quarters.map((q) => q.key), ["2027-Q1", "2027-Q2", "2027-Q3", "2027-Q4"]);
  assert.deepEqual(quarters.map((q) => q.status), ["past", "current", "future", "future"]);
  assert.equal(quarters.reduce((s, q) => s + q.costTotal, 0), report.totals.costs);
  assert.equal(quarters.reduce((s, q) => s + q.rentTotal, 0), report.totals.rent);
  for (const p of persons) {
    assert.equal(quarters.reduce((s, q) => s + q.persons[p.id].costs, 0), report.totals.perPerson[p.id].costs);
    assert.equal(quarters.reduce((s, q) => s + q.persons[p.id].total, 0), report.totals.perPerson[p.id].total);
  }
  // Q1: 3 × 130 € Strom + 3 × 19,25 € Wasser = 447,75 € → je Person 111,94 € (Rundung auf Cent, Summe exakt)
  assert.equal(quarters[0].costTotal, 3 * 13000 + 3 * 1925);
  assert.equal(persons.reduce((s, p) => s + quarters[0].persons[p.id].costs, 0), quarters[0].costTotal);
  // Q3 rechnet schon mit dem ab Juli geänderten Betrag
  assert.equal(quarters[2].costTotal, 3 * 15001 + 3 * 1925);
});

test("buildQuarters: unvollständige Quartale werden weggelassen", () => {
  const report = buildReport("2026-12", "2027-04", persons, cats, [], []);
  assert.deepEqual(buildQuarters(report, "2026-12").map((q) => q.key), ["2027-Q1"]);
});

test("inRent: in der Miete enthaltene Posten zählen zu den Hauskosten, aber nicht zum Mieteranteil", () => {
  const items = [
    item({ id: 1, interval: 1, startMonth: "2026-12", amounts: [{ id: 1, validFrom: "2026-12", amount: 13000 }] }),
    item({ id: 2, categoryId: 2, interval: 12, startMonth: "2026-12", inRent: true, amounts: [{ id: 2, validFrom: "2026-12", amount: 43033 }] }),
  ];
  const report = buildReport("2027-01", "2027-12", persons, cats, [], expandItems(items, "2027-01", "2027-12"));
  assert.equal(report.totals.costs, 12 * 13000);
  // Jan–Nov 2027 gehören zur Periode Dez 2026–Nov 2027, Dez 2027 zur nächsten: zusammen ein voller Jahresbetrag
  assert.equal(report.totals.included, 43033);
  for (const p of persons) assert.equal(report.totals.perPerson[p.id].costs, 3 * 13000);
  const grund = report.categories.find((c) => c.id === 2)!;
  assert.equal(grund.total, 0);
  assert.equal(grund.included, 43033);
  assert.deepEqual(grund.perPerson, {});
  // Der Anteil nach Köpfen wird je Person ausgewiesen und geht ohne Rest auf
  const inc = persons.map((p) => report.totals.perPerson[p.id].included);
  assert.equal(inc.reduce((a, b) => a + b, 0), 43033);
  assert.ok(Math.max(...inc) - Math.min(...inc) <= 12, "gleichmäßig verteilt (höchstens 1 Cent je Monat Abweichung)");
  assert.equal(Object.values(grund.includedPerPerson).reduce((a, b) => a + b, 0), 43033);
  // … zählt aber nicht zum Zahlbetrag
  for (const p of persons) assert.equal(report.totals.perPerson[p.id].total, report.totals.perPerson[p.id].rent + 3 * 13000);
  assert.equal(report.months[0].costTotal, 13000);
  assert.ok(report.months[0].includedTotal > 0 && report.months[0].byItem[2] === report.months[0].includedTotal);
  // Quartalsabschlag enthält nur umlagefähige Kosten
  assert.equal(buildQuarters(report, "2027-01")[0].costTotal, 3 * 13000);
});

test("Ein-/Auszug: vor dem Einzug tragen Mieter keine Kosten und zahlen keine Miete", () => {
  const withMoveIn: Person[] = persons.map((p) => (p.role === "tenant" ? { ...p, fromMonth: "2026-12" } : p));
  const items = [
    item({ id: 1, interval: 1, startMonth: "2026-10", amounts: [{ id: 1, validFrom: "2026-10", amount: 10000 }] }),
    item({ id: 2, categoryId: 2, interval: 1, startMonth: "2026-10", inRent: true, amounts: [{ id: 2, validFrom: "2026-10", amount: 6000 }] }),
  ];
  const rents = [{ id: 1, amount: 80000, validFrom: "2026-10", note: "" }];
  const r = buildReport("2026-10", "2026-12", withMoveIn, cats, rents, expandItems(items, "2026-10", "2026-12"));
  const [okt, nov, dez] = r.months;
  for (const m of [okt, nov]) {
    assert.equal(m.rentTotal, 0, "ohne Mieter im Haus keine Miete");
    assert.deepEqual([1, 2, 3, 4].map((id) => m.persons[id].costs), [5000, 5000, 0, 0]);
    assert.deepEqual([1, 2, 3, 4].map((id) => m.persons[id].included), [3000, 3000, 0, 0]);
    assert.deepEqual([3, 4].map((id) => m.persons[id].total), [0, 0]);
  }
  assert.equal(dez.rentTotal, 80000);
  assert.deepEqual([1, 2, 3, 4].map((id) => dez.persons[id].costs), [2500, 2500, 2500, 2500]);
  assert.deepEqual([3, 4].map((id) => dez.persons[id].total), [42500, 42500]);
  // Summen bleiben vollständig
  assert.equal(r.totals.costs, 30000);
  assert.equal([1, 2, 3, 4].reduce((s, id) => s + r.totals.perPerson[id].costs, 0), 30000);
  assert.equal([1, 2, 3, 4].reduce((s, id) => s + r.totals.perPerson[id].included, 0), 18000);

  // Auszug: der letzte Monat zählt noch voll, danach teilen die übrigen
  const moveOut: Person[] = persons.map((p) => (p.id === 4 ? { ...p, toMonth: "2026-11" } : p));
  const r2 = buildReport("2026-11", "2026-12", moveOut, cats, rents, expandItems([items[0]], "2026-11", "2026-12"));
  assert.equal(r2.months[0].persons[4].costs, 2500);
  assert.equal(r2.months[0].persons[4].rent, 40000);
  assert.equal(r2.months[1].persons[4].total, 0);
  assert.equal(r2.months[1].persons[3].rent, 80000, "der verbleibende Mieter trägt die Gesamtmiete");
  assert.equal(r2.months[1].persons[1].costs + r2.months[1].persons[2].costs + r2.months[1].persons[3].costs, 10000);
  assert.equal(activeShares(moveOut, "2026-12"), 3);
  assert.equal(isActive(withMoveIn[2], "2026-11"), false);
});

test("transferWindow: Kalenderjahr, im Einzugsjahr ab dem Einzugsquartal", () => {
  const tenants = persons.filter((p) => p.role === "tenant");
  const moved = tenants.map((p) => ({ ...p, fromMonth: "2026-12" }));
  assert.deepEqual(transferWindow("2026-12", moved), { from: "2026-10", to: "2027-09" });
  assert.deepEqual(transferWindow("2027-01", moved), { from: "2027-01", to: "2027-12" });
  assert.deepEqual(transferWindow("2028-06", moved), { from: "2028-01", to: "2028-12" });
  // Jahre vor dem Einzug zeigen sich selbst, nicht das Einzugsjahr
  assert.deepEqual(transferWindow("2025-05", moved), { from: "2025-01", to: "2025-12" });
  // Wohnt ein Mieter schon immer im Haus, bleibt es beim Kalenderjahr
  assert.deepEqual(transferWindow("2026-12", [moved[0], tenants[1]]), { from: "2026-01", to: "2026-12" });
  // Der früheste Einzug zählt
  assert.deepEqual(transferWindow("2026-12", [moved[0], { ...moved[1], fromMonth: "2026-05" }]), { from: "2026-04", to: "2027-03" });
});

test("splitCents: Extra-Cent verteilt sich auch bei abwesenden Personen gleichmäßig", () => {
  const got = [0, 0, 0, 0];
  for (let off = 0; off < 400; off++) splitCents(101, [1, 1, 0, 0], off).forEach((v, i) => (got[i] += v));
  assert.deepEqual(got, [20200, 20200, 0, 0]);
});

test("Betragsänderung bei Jahresposten: angezeigt wird der berechnete Betrag, die Änderung ab der nächsten Fälligkeit", () => {
  const it = item({ interval: 12, startMonth: "2027-01", amounts: [{ id: 1, validFrom: "2027-01", amount: 60000 }, { id: 2, validFrom: "2027-06", amount: 72000 }] });
  assert.equal(nextDue(it, "2027-06"), "2028-01");
  assert.equal(nextDue(it, "2027-01"), "2027-01");
  assert.equal(chargedAmount(it, "2027-06"), 60000);
  assert.equal(chargedAmount(it, "2028-01"), 72000);
  assert.deepEqual(nextChange(it, "2027-06"), { month: "2028-01", amount: 72000 });
  assert.equal(nextChange(it, "2028-01"), null);
  assert.equal(nextChange({ ...it, endMonth: "2027-12" }, "2027-06"), null, "nach dem Ende wirkt keine Änderung mehr");
  // stimmt mit der eigentlichen Berechnung überein
  const m = sumBy(expandItems([it], "2027-01", "2028-12"));
  assert.equal(m["2027-12"], 5000);
  assert.equal(m["2028-01"], 6000);
});

test("Geplanter Posten: vor der ersten Fälligkeit gilt der Startbetrag, Änderungen danach werden erkannt", () => {
  const it = item({ startMonth: "2027-01", amounts: [{ id: 1, validFrom: "2027-01", amount: 13000 }, { id: 2, validFrom: "2027-04", amount: 16000 }] });
  assert.equal(chargedAmount(it, "2026-12"), 13000);
  assert.deepEqual(nextChange(it, "2026-12"), { month: "2027-04", amount: 16000 });
});

test("Guthaben: negative Beträge mindern den Anteil und gehen exakt auf", () => {
  const credit = item({ id: 9, interval: 0, startMonth: "2027-12", amounts: [{ id: 9, validFrom: "2027-12", amount: -10001 }] });
  const r = buildReport("2027-12", "2027-12", persons, cats, [], expandItems([credit], "2027-12", "2027-12"));
  assert.equal(r.totals.costs, -10001);
  assert.equal(persons.reduce((s, p) => s + r.totals.perPerson[p.id].costs, 0), -10001);
});
