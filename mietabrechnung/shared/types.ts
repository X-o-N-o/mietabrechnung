// Alle Beträge sind ganze Cent-Beträge (integer), Monate im Format "YYYY-MM".

export type Role = "owner" | "tenant";

export interface Person {
  id: number;
  name: string;
  role: Role;
  shares: number;
  color: string;
  sort: number;
  /** Erster Monat im Haus (YYYY-MM); leer = schon immer. Davor trägt die Person keine Kosten und zahlt keine Miete. */
  fromMonth?: string | null;
  /** Letzter Monat im Haus (YYYY-MM); leer = unbefristet */
  toMonth?: string | null;
}

export interface Category {
  id: number;
  name: string;
  color: string;
}

export interface Rent {
  id: number;
  amount: number; // Gesamtmiete für alle Mieter zusammen
  validFrom: string; // YYYY-MM
  note: string;
}

/** Turnus in Monaten; 0 = einmalig */
export type Interval = 0 | 1 | 3 | 6 | 12;

export interface ItemAmount {
  id: number;
  validFrom: string; // YYYY-MM, gilt bis zur nächsten Änderung
  amount: number; // Betrag je Fälligkeit (z. B. pro Quartal)
}

/** Wiederkehrender (oder einmaliger) Nebenkostenposten des ganzen Hauses */
export interface Item {
  id: number;
  categoryId: number;
  description: string;
  note: string;
  interval: Interval;
  startMonth: string; // erste Fälligkeit
  endMonth: string | null; // letzter berechneter Monat (einschließlich)
  source: "ostrom" | null; // Beträge werden automatisch abgerufen
  /** In der Miete enthalten: zählt zu den Hauskosten, wird den Mietern aber nicht berechnet */
  inRent: boolean;
  amounts: ItemAmount[]; // aufsteigend nach validFrom
}

export interface OstromStatus {
  configured: boolean;
  lastSync: string | null;
  lastError: string | null;
  months: { month: string; kwh: number; amount: number; energyAmount: number; feesAmount: number }[];
}

/** Auf einen Monat entfallender Anteil eines Postens */
export interface Charge {
  itemId: number;
  categoryId: number;
  month: string;
  amount: number;
  inRent?: boolean;
}

export interface PersonAmounts {
  rent: number;
  /** Anteil an den umlagefähigen Nebenkosten */
  costs: number;
  /**
   * Anteil (nach Köpfen) an den Kosten, die in der Miete enthalten sind. Besitzer tragen ihn selbst,
   * bei Mietern ist er mit der Miete abgegolten – er zählt deshalb nicht zu `total`.
   */
  included: number;
  /** Miete + umlagefähige Nebenkosten */
  total: number;
}

export interface MonthReport {
  month: string;
  rentTotal: number;
  /** umlagefähige Nebenkosten des Hauses (werden nach Anteilen verteilt) */
  costTotal: number;
  /** Hauskosten, die in der Miete enthalten sind (nicht umgelegt) */
  includedTotal: number;
  byCategory: Record<number, number>;
  byItem: Record<number, number>;
  persons: Record<number, PersonAmounts>;
}

export interface CategoryReport {
  id: number;
  name: string;
  color: string;
  total: number; // umlagefähig
  included: number; // in der Miete enthalten, nicht umgelegt
  perPerson: Record<number, number>;
  /** Anteil je Person an `included` (bei Mietern mit der Miete abgegolten) */
  includedPerPerson: Record<number, number>;
}

export interface Report {
  from: string;
  to: string;
  persons: Person[];
  months: MonthReport[];
  categories: CategoryReport[];
  totals: { rent: number; costs: number; included: number; perPerson: Record<number, PersonAmounts> };
}

/** Zusammenfassung eines Kalenderquartals – Grundlage für den prognostizierten Quartalsabschlag */
export interface QuarterReport {
  key: string; // z. B. "2027-Q1"
  year: number;
  quarter: number; // 1–4
  from: string; // erster Monat
  to: string; // letzter Monat
  /** abgeschlossen, laufend oder noch in der Zukunft (= reine Prognose) */
  status: "past" | "current" | "future";
  /** Anzahl der Monate des Quartals, in denen Nebenkosten anfallen (z. B. 1, wenn die Posten erst im Dezember starten) */
  costMonths: number;
  rentTotal: number;
  costTotal: number;
  persons: Record<number, PersonAmounts>;
}
