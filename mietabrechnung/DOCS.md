# Mietabrechnung

Erfasst die Miete und die Nebenkosten des ganzen Hauses und teilt sie auf.

## Rechenlogik

- **Personen** haben eine Rolle (Mieter oder Besitzer) und Anteile (Standard 1).
- **Nebenkosten** werden als Posten mit Turnus angelegt (monatlich, vierteljährlich,
  halbjährlich, jährlich oder einmalig). Ein Posten läuft automatisch weiter; ein neuer
  Betrag gilt ab dem eingetragenen Monat, bis er wieder geändert wird. Mit einem Ende
  hört der Posten auf.
- Quartals-, Halbjahres- und Jahresbeträge werden gleichmäßig auf die Monate ihrer
  Periode verteilt (z. B. Grundsteuer 600 €/Jahr → 50 € pro Monat). Ein geänderter
  Betrag gilt ab der ersten Fälligkeit ab dem gewählten Monat.
- Jede Monatsbelastung wird durch die Summe aller Anteile geteilt. Mieter bekommen ihren
  Anteil in Rechnung gestellt, Besitzer-Anteile werden nur ausgewiesen.
- **Miete** ist ein Gesamtbetrag für alle Mieter und wird zu gleichen Teilen auf sie
  verteilt. Ein Mieteintrag gilt ab seinem Monat, bis ein neuer eingetragen wird.
- Rundungscents werden so verteilt, dass die Summe aller Anteile exakt dem Gesamtbetrag
  entspricht.

Änderungen an Personen oder Anteilen wirken sich rückwirkend auf alle Monate aus.

## Ein- und Auszug

Bei jeder Person lässt sich unter **Einstellungen → Personen** eintragen, ab welchem Monat und bis
zu welchem Monat sie im Haus wohnt. Beide Monate zählen voll mit. Außerhalb des Zeitraums bekommt
die Person keine Nebenkosten und keine Miete berechnet; die Kosten werden in diesen Monaten nur auf
die übrigen Personen verteilt. Wohnt in einem Monat kein Mieter im Haus, fällt keine Miete an.

## In der Miete enthaltene Kosten

Nicht alle Hauskosten werden umgelegt. Ein Posten mit dem Haken **„In der Miete enthalten“** wird
erfasst und ausgewiesen, aber niemandem berechnet: Er erhöht weder den Nebenkosten-Anteil der
Mieter noch den Quartalsabschlag. In der Endabrechnung stehen diese Kosten in einem eigenen Block.

## Quartalsabschlag (Prognose)

Weil wiederkehrende Posten automatisch weiterlaufen, kennt die App auch die Kosten künftiger
Monate. Daraus ergibt sich je Kalenderquartal der voraussichtliche Nebenkosten-Anteil jedes
Mieters – der **Quartalsabschlag**, ohne Miete. Die Übersicht zeigt das laufende und das nächste
Quartal, die Endabrechnung alle vier Quartale des Jahres. Abgeschlossene Quartale zeigen die
tatsächlich eingetragenen Werte; laufende und künftige sind als „Prognose“ markiert und ändern
sich, sobald ein Betrag angepasst wird. Die vier Quartale ergeben zusammen exakt die Jahressumme.

## Monatliche Überweisung

Die Übersicht zeigt für vier Quartale, was alle Mieter zusammen je Monat an Nebenkosten überweisen,
ohne Miete, und darunter die Summe je Quartal. Gezeigt wird das Kalenderjahr des gewählten Monats;
im Einzugsjahr beginnt die Anzeige mit dem Quartal des Einzugs.

## Ostrom (dynamischer Stromtarif)

Optional können die Stromkosten automatisch aus Ostrom kommen. Dafür im
[Ostrom-Entwicklerportal](https://developer.ostrom-api.io) einen „Production Client“ anlegen und
Client-ID und Secret in der Add-on-Konfiguration eintragen (Vertragsnummer nur bei mehreren Verträgen).
Danach beim Posten „Strom“ die Option „Automatisch aus Ostrom“ aktivieren.

Je abgeschlossenem Monat: Σ Stundenverbrauch × (Börsenpreis + Steuern/Umlagen) + Grundgebühr +
Netzentgelt. Der laufende Monat wird mit dem Vormonat angesetzt.

Damit Ostrom den Zugang nicht sperrt, fragt die App sparsam an: nur fehlende abgeschlossene Monate
und – für nachgelieferte Messwerte – Monate bis 7 Tage nach Monatsende höchstens einmal täglich.
Im Normalbetrieb sind das wenige Anfragen am Monatsanfang, sonst keine. Jede Anfrage steht im Add-on-Log.

## Daten

Die Datenbank liegt unter `/data/mietabrechnung.db` und ist in Home-Assistant-Backups enthalten.

## Zugriff

Die App erscheint über Ingress in der Seitenleiste. Optional kann in der Add-on-Konfiguration
Port 8099 für den Direktzugriff freigegeben werden – dieser ist dann **ohne Anmeldung** erreichbar.
