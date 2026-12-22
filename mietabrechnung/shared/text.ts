// Textaufbereitung für den Export – ohne Browser-Abhängigkeiten, damit sie testbar bleibt.

/** Ein CSV-Feld. Texte, die Excel sonst als Formel ausführen würde, bekommen ein vorangestelltes Hochkomma. */
export function csvCell(value: string): string {
  if (/^-?\d+,\d{2}$/.test(value)) return value; // Beträge bleiben Zahlen
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

const WIN_ANSI_EXTRA = "€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ";
const LETTERS: Record<string, string> = { Ł: "L", ł: "l", Đ: "D", đ: "d", ı: "i", Ħ: "H", ħ: "h", ẞ: "SS" };

/**
 * Text für die PDF-Standardschrift: Sie kennt nur westeuropäische Zeichen (inkl. Umlaute und €).
 * Andere Buchstaben verlieren ihr Sonderzeichen (Ş → S), alles Übrige (z. B. Emojis) entfällt.
 */
export function pdfText(value: string): string {
  let out = "";
  for (const ch of value.replace(/[\u00a0\u202f]/g, " ")) {
    const code = ch.codePointAt(0)!;
    if ((code >= 0x20 && code < 0x7f) || (code >= 0xa1 && code <= 0xff) || WIN_ANSI_EXTRA.includes(ch)) out += ch;
    else out += LETTERS[ch] ?? ch.normalize("NFKD").replace(/[^\x20-\x7e]/g, "");
  }
  return out.replace(/ {2,}/g, " ").trim();
}
