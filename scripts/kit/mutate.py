"""Mutations-Runner fuer Gate-Skripte.
Aufruf: python3 mutate.py <Skillordner> <Skript> <Testdatei> <Mutantendatei|-> [--no-kit] [--timeout N]
Je Mutant wird ein Textmuster im Skript ersetzt und die Testdatei per python3 -B -I ausgefuehrt. Scheitert sie, ist der
Mutant gefangen. Ein Muster, das im Skript nicht (mehr) vorkommt, zaehlt als Problem, nie als gefangen.
Exit 0 nur, wenn alles gefangen ist; sonst 1. Die Mutantendatei definiert M = {Name: (alt, neu)} und optional EQUIV = {Name: Begruendung} fuer begruendet aequivalente Mutanten (nicht als Problem gezaehlt, aber ausgegeben) und optional SKIP = {Kernmutantennamen, die fuer dieses Gate aequivalent sind, z. B. 'kit: before ignoriert' ohne before-Hook}; '-' heisst keine."""
import shutil, subprocess, sys, tempfile
from pathlib import Path

def main(argv):
    args = [a for a in argv if not a.startswith("--")]
    timeout = 180
    if "--timeout" in argv:
        timeout = int(argv[argv.index("--timeout") + 1]); args = [a for a in args if a != str(timeout)]
    if len(args) != 4:
        print("Aufruf: mutate.py <Skillordner> <Skript> <Testdatei> <Mutantendatei|-> [--no-kit] [--timeout N]", file=sys.stderr)
        return 2
    G, script, tests, mfile = Path(args[0]), args[1], args[2], args[3]
    src = (G / "scripts" / script).read_text(encoding="utf-8")
    M = {}; skip = set(); equiv = {}
    if mfile != "-":
        ns = {}; exec(Path(mfile).read_text(encoding="utf-8"), ns); M.update(ns["M"]); skip = set(ns.get("SKIP", ())); equiv = dict(ns.get("EQUIV", {}))
    if "--no-kit" not in argv:
        kn = {}; exec((Path(__file__).parent / "kit_mutants.py").read_text(encoding="utf-8"), kn); M.update({k: v for k, v in kn["KIT_M"].items() if k not in skip})
    problems = []
    base = Path(tempfile.mkdtemp(prefix="mut-base-"))
    try:
        shutil.copy(G / "scripts" / tests, base); (base / script).write_text(src, encoding="utf-8")
        r0 = subprocess.run([sys.executable, "-B", "-I", str(base / tests)], cwd="/tmp", capture_output=True, text=True, timeout=timeout)
    finally:
        shutil.rmtree(base, ignore_errors=True)
    if r0.returncode != 0:
        print("GRUNDLAUF ROT: die Tests bestehen ohne Mutation nicht (im Mutationsverzeichnis). Abbruch, sonst gilt jeder Mutant als gefangen.\n" + (r0.stderr + r0.stdout)[-600:])
        return 2
    for name, (old, new) in M.items():
        if src.count(old) < 1:
            print("MUSTER FEHLT:", name); problems.append(name + " (Muster fehlt)"); continue
        work = Path(tempfile.mkdtemp(prefix="mut-"))
        try:
            shutil.copy(G / "scripts" / tests, work)
            (work / script).write_text(src.replace(old, new, 1), encoding="utf-8")
            try:
                caught = subprocess.run([sys.executable, "-B", "-I", str(work / tests)], cwd="/tmp", capture_output=True,
                                        text=True, timeout=timeout).returncode != 0
            except subprocess.TimeoutExpired:
                caught = True
        finally:
            shutil.rmtree(work, ignore_errors=True)
        if not caught and name in equiv:
            print("ÄQUIVALENT " + name + " (" + equiv[name] + ")"); continue
        if not caught:
            problems.append(name)
        print(("GEFANGEN  " if caught else "ÜBERLEBT  ") + name)
    ok = len(M) - len(problems)
    print(f"\n{ok}/{len(M)} gefangen" + ("" if not problems else "  PROBLEM: " + "; ".join(problems)))
    return 1 if problems else 0

if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
