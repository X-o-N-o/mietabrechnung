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
Mieter noch die Quartalssummen. In der Endabrechnung stehen diese Kosten in einem eigenen Block.

## Quartale und Prognose

Weil wiederkehrende Posten automatisch weiterlaufen, kennt die App auch die Kosten künftiger
Monate. Die **Endabrechnung** zeigt für alle vier Quartale des Jahres den Nebenkosten-Anteil je
Mieter, ohne Miete. Abgeschlossene Quartale zeigen die eingetragenen Werte; laufende und künftige
sind hochgerechnet und ändern sich, sobald ein Betrag angepasst wird. Die vier Quartale ergeben
zusammen exakt die Jahressumme.

## Monatliche Überweisung

Die Übersicht zeigt für vier Quartale, was alle Mieter zusammen je Monat an Nebenkosten überweisen,
ohne Miete, und darunter die Summe je Quartal. Gezeigt wird das Kalenderjahr des gewählten Monats;
im Einzugsjahr beginnt die Anzeige mit dem Quartal des Einzugs.

## Beträge ändern, Nachzahlungen und Guthaben

- Ein neuer Betrag gilt ab dem gewählten Monat. Derselbe Monat ersetzt den vorhandenen Betrag –
  so lässt sich auch ein Tippfehler im ersten Betrag korrigieren.
- Der Betrag zur ersten Fälligkeit kann ersetzt, aber nicht gelöscht werden.
- Nachzahlungen und Guthaben aus Jahresabrechnungen als **einmaligen** Posten eintragen,
  Guthaben mit Minus (z. B. `-120,00`).

## Daten

Die Datenbank liegt unter `/data/mietabrechnung.db` und ist in Home-Assistant-Backups enthalten.
Für ein Backup hält Home Assistant das Add-on kurz an, damit die Datenbank vollständig gesichert wird.

## Zugriff

Die App erscheint über Ingress in der Seitenleiste. Optional kann in der Add-on-Konfiguration
Port 8099 für den Direktzugriff freigegeben werden – dieser ist dann **ohne Anmeldung** erreichbar.
