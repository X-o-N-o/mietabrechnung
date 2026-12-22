# Changelog

## 1.8.0

**Eingaben**

- Posten bearbeiten: Ein neuer Betrag wird mit „Speichern“ übernommen und geht nicht mehr verloren.
- „Betrag ändern“ schlägt bei geplanten Posten den ersten Monat des Postens vor. Monate außerhalb der
  Laufzeit werden abgelehnt, statt ohne Wirkung gespeichert zu werden. Bei Jahres- und Quartalsposten
  steht dabei, ab welcher Fälligkeit der neue Betrag berechnet wird.
- Der Betrag einmaliger Posten lässt sich ändern.
- Ein Klick auf eine Beschriftung (z. B. „Turnus“) löst keine Auswahl mehr aus. Ein geänderter Turnus
  weist darauf hin, dass er rückwirkend gilt.
- Beträge löschen fragt nach; der Betrag zur ersten Fälligkeit bleibt immer erhalten.
- Ein leeres Feld „Anteile“ wird nicht mehr als 0 gespeichert, unplausibel große Beträge werden abgelehnt.

**Anzeige**

- Posten tragen ihre Beschreibung als Titel, die Kategorie steht darunter.
- Kategorie-Diagramme rechnen Guthaben ein; in der Übersicht lässt sich die Legende aufklappen.
- Behoben: abgeschnittene Legende in der Statistik, überlagerte Texte in der Postenliste auf dem Handy.
- Die Seite „Miete“ berücksichtigt Ein- und Auszug.
- Endabrechnung, PDF und CSV: Die Zeile „Gesamt“ heißt „Von den Mietern zu zahlen“ und enthält nur noch
  die Mieter. Was die Besitzer tragen, steht unter „Alle Nebenkosten je Anteil“.
- Ist der Server nicht erreichbar, erscheint eine Fehlermeldung statt „noch keine Daten“.
- Besser lesbare graue Schrift, Bedienung per Tastatur und Vorlesefunktion verbessert.

**Entfernt**

- Karte „Quartalsabschlag“ in der Übersicht (die Quartale je Mieter stehen in der Endabrechnung).
- Ostrom-Anbindung samt Zugangsdaten in der Add-on-Konfiguration.

**Technik**

- Backups halten das Add-on kurz an (`backup: cold`), die Datenbank wird beim Beenden sauber geschlossen.
- Gelöschte Standard-Personen und -Kategorien kommen nach einem Neustart nicht zurück.
- Sicherheitsupdates für `body-parser` und `qs`.

## 1.7.0

- Übersicht: Unter der gemeinsamen Karte der Mieter zeigt **„Monatliche Überweisung Nebenkosten“**
  je Monat einen Balken mit dem Betrag, den alle Mieter zusammen an Nebenkosten überweisen (ohne
  Miete), dazu die Summe je Quartal. Ein Klick auf einen Balken wählt den Monat aus.

## 1.6.0

- Neu: Personen haben einen optionalen **Ein- und Auszugsmonat** („Im Haus ab“ / „Im Haus bis“).
  Außerhalb dieses Zeitraums trägt die Person keine Nebenkosten und zahlt keine Miete; die Kosten
  verteilen sich monatsgenau auf alle, die im jeweiligen Monat im Haus wohnen.

## 1.5.0

- Übersicht: Balkendiagramm **„Monatliche Kosten“** – je Monat ein Balken, geteilt in Kosten,
  die in der Miete enthalten sind, und Kosten on top (umgelegt).
- Übersicht: Tortendiagramm **„Kosten nach Kategorie“** für den gewählten Monat; beim Überfahren
  erscheinen die einzelnen Posten der Kategorie.
- Korrektur: Die **Anteile der Besitzer** enthalten jetzt alle Hauskosten, auch die in der Miete
  enthaltenen (bisher nur die umgelegten). Endabrechnung, Statistik, PDF und CSV weisen den
  Anteil je Person aus; bei Mietern ist er mit der Miete abgegolten und wird nicht berechnet.

## 1.4.2

- Übersicht: Unter den Mieter-Karten laufen die Beträge in eine gemeinsame Karte
  **„Zusammen fällig“** zusammen (Summe aller Mieter, getrennt nach Miete und Nebenkosten).

## 1.4.1

- Übersicht: Kennzahlen **„Nebenkosten gesamt“** (alle Hauskosten des Monats) und
  **„Nebenkosten Mieter“** (was die Mieter davon tatsächlich zahlen, mit Betrag je Mieter).

## 1.4.0

- Neu: Posten können als **„In der Miete enthalten“** markiert werden (z. B. Grundsteuer,
  Versicherung, Kaminkehrer). Sie zählen zu den Hauskosten und erscheinen in Listen, Statistik,
  Endabrechnung, PDF und CSV, werden den Mietern aber nicht berechnet und fließen nicht in den
  Quartalsabschlag ein.

## 1.3.0

- Neu: **Quartalsabschlag Nebenkosten** – die Übersicht zeigt den voraussichtlichen
  Nebenkosten-Anteil je Mieter für das laufende und das nächste Quartal, die Endabrechnung alle
  vier Quartale des Jahres (auch in PDF und CSV). Künftige Quartale sind aus den laufenden Posten
  hochgerechnet und als „Prognose“ markiert.
- Behoben: Das Monatsfeld („Erste Fälligkeit“, „Ende“, „Gültig ab“) ließ sich je nach Browser
  nicht zuverlässig bedienen – beim Tippen wurde es geleert, in Safari und Firefox war es nur ein
  Textfeld. Es ist jetzt eine eigene Monat/Jahr-Auswahl, die überall gleich funktioniert.
- Behoben: Enter im Feld „Neuer Betrag“ schloss den Dialog, ohne den Betrag zu übernehmen.
- Ein Darstellungsfehler führt nicht mehr zu einer leeren Seite, sondern zeigt einen Hinweis mit
  „Neu laden“.
- „Ø Nebenkosten“ in der Übersicht rechnet nur noch über Monate, in denen Kosten anfielen.
- Monate außerhalb von 2000–2099 (Tippfehler) werden abgelehnt; beim Verschieben der ersten
  Fälligkeit beginnt die Betragsliste wieder genau mit diesem Monat.
- Standard-Kategorien für Neuinstallationen: Strom, Wasser / Abwasser, Müllabfuhr, Internet,
  Sonstiges.

## 1.2.1

- Ostrom wird nur noch angefragt, wenn etwas fällig ist: neue abgeschlossene Monate sowie
  Nachkorrekturen bis 7 Tage nach Monatsende (höchstens einmal pro Tag). Vertragsdaten werden
  zwischengespeichert, der Knopf „Abrufen“ ist auf einmal pro 15 Minuten begrenzt.
- Jede Anfrage an Ostrom erscheint im Add-on-Log.

## 1.2.0

- Ostrom-Anbindung: Ein Nebenkostenposten kann „Automatisch aus Ostrom“ kommen. Die App
  berechnet die Stromkosten jedes abgeschlossenen Monats aus Smart-Meter-Verbrauch ×
  stündlichem Preis inkl. Steuern/Umlagen plus Grundgebühr und Netzentgelt.
- Abgleich beim Start und alle 6 Stunden; Übersicht und manueller Abruf in den Einstellungen.

## 1.1.0

- Nebenkosten sind jetzt wiederkehrende Posten mit Turnus (monatlich, vierteljährlich,
  halbjährlich, jährlich oder einmalig). Sie laufen automatisch weiter, bis ab einem
  Monat ein neuer Betrag eingetragen oder der Posten beendet wird.
- Quartals-, Halbjahres- und Jahresbeträge werden gleichmäßig auf die Monate verteilt.
- Bestehende Einzelposten werden beim Update automatisch als einmalige Posten übernommen.
- „Vormonat übernehmen" entfällt.

## 1.0.0

- Erste Version: Personen mit Rollen und Anteilen, Gesamtmiete mit Gültig-ab-Datum,
  Nebenkosten je Monat und Kategorie
- Übersicht pro Monat, Statistik mit Vorjahresvergleich, Endabrechnung mit PDF- und CSV-Export
- Dark Mode als Standard, Home-Assistant-Ingress
