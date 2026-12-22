import { test } from "node:test";
import assert from "node:assert/strict";
import { csvCell, pdfText } from "./text.ts";

test("csvCell: Beträge bleiben Zahlen, Texte werden maskiert, Formeln entschärft", () => {
  assert.equal(csvCell("1234,50"), "1234,50");
  assert.equal(csvCell("-12,00"), "-12,00");
  assert.equal(csvCell('Müll "240 l"'), '"Müll ""240 l"""');
  assert.equal(csvCell('=HYPERLINK("x")'), '"\'=HYPERLINK(""x"")"');
  for (const s of ["+1", "-x", "@SUM(A1)"]) assert.ok(csvCell(s).startsWith("\"'"));
  assert.equal(csvCell(""), '""');
});

test("pdfText: Umlaute und Euro bleiben, unbekannte Zeichen werden ersetzt", () => {
  assert.equal(pdfText("Müll – 12,36 € für Größe"), "Müll – 12,36 € für Größe");
  assert.equal(pdfText("Łukasz Şahin 🙂"), "Lukasz Sahin");
  assert.equal(pdfText("1.234,50\u00a0€"), "1.234,50 €");
});
