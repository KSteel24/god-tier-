"""Parity-Pruefung: jede Zeile in <Skillordner>/references/parity.md nennt Ort und Token, das dort stehen muss.
Aufruf: python3 parity_check.py <Skillordner>. Exit 0 alles belegt, 1 Token fehlt, 2 Aufruffehler.
Grosse und kleine Schreibung zaehlen, nur Leerraum wird normalisiert, nur EIN umschliessender Backtick je Seite faellt weg."""
import re, sys
from pathlib import Path

def main(argv):
    if len(argv) != 1:
        print("Aufruf: parity_check.py <Skillordner>", file=sys.stderr)
        return 2
    root = Path(argv[0]); pf = root / "references" / "parity.md"
    if not pf.is_file():
        print(f"FEHLER: {pf} nicht gefunden", file=sys.stderr)
        return 2
    ws = lambda s: re.sub(r"\s+", " ", s)
    rows = [l for l in pf.read_text(encoding="utf-8").splitlines() if re.match(r"\|\s*[FN]\d", l)]
    bad = 0
    for l in rows:
        c = [x.strip() for x in l.strip().strip("|").split(" | ")]
        rid, loc = c[0], c[3]
        tok = c[4][1:-1] if c[4].startswith("`") and c[4].endswith("`") else c[4]
        f = root / loc
        if not (f.is_file() and ws(tok) in ws(f.read_text(encoding="utf-8"))):
            bad += 1; print("FEHLT", rid, loc, repr(tok))
    print(f"PARITY (exakte Schreibung): {len(rows) - bad}/{len(rows)} Zeilen belegt" + ("" if not bad else f", {bad} FEHLEN"))
    return 1 if bad else 0

if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
