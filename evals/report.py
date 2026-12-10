"""Auswertung: python3 report.py <tag>. Arme: plain (ohne Skill), skill (Skill installiert, Auto-Auslösung), forced (Skill installiert + Aufruf angewiesen)."""
import json, sys, statistics as st
from pathlib import Path
tag = sys.argv[1] if len(sys.argv) > 1 else "run2"
rows = [json.loads(l) for l in (Path(__file__).parent / "results" / tag / "cells.jsonl").read_text().splitlines()]
ok = [r for r in rows if "error" not in r and r.get("goal") is not None]
avg = lambda xs: round(st.mean(xs), 3) if xs else float("nan")
sd = lambda xs: round(st.pstdev(xs), 3) if len(xs) > 1 else 0
g = lambda rs, k: [r.get(k) or 0 for r in rs]
SK = ("god-engineer", "god-debug", "token-surgeon"); ARMS = ("plain", "skill", "forced")
sel = lambda sk, arm, t=None: [r for r in ok if r["skill"] == sk and r["arm"] == arm and (t is None or r["task"] == t)]
print(f"# A/B `{tag}`: {len(rows)} Zellen, {len(ok)} auswertbar, {len(rows)-len(ok)} Fehler, verdächtig (Zugriff aufs Repo außerhalb): {sum(1 for r in ok if r.get('contaminated'))}\n")
print("| Skill | Arm | n | Ziel ±sd | Züge | Tool-Aufr. | Testläufe | Token ges. (k) | Output-Tok | Kosten $ | Skill ausgelöst |\n|---|---|---|---|---|---|---|---|---|---|---|")
for sk in SK:
    for arm in ARMS:
        rs = sel(sk, arm)
        if rs: print(f"| {sk} | {arm} | {len(rs)} | {avg(g(rs,'goal'))} ±{sd(g(rs,'goal'))} | {avg(g(rs,'turns'))} | {avg(g(rs,'tool_calls'))} | {avg(g(rs,'test_runs'))} | {round(avg(g(rs,'tok_total'))/1000,1)} | {round(avg(g(rs,'tok_out')))} | {avg(g(rs,'cost'))} | {sum(1 for r in rs if r.get('skill_invoked'))}/{len(rs)} |")
print("\n## Delta gegen plain\n\n| Skill | Arm | Δ Ziel | Δ Züge | Δ Token (k) | Δ Kosten $ | Δ Kosten % |\n|---|---|---|---|---|---|---|")
for sk in SK:
    p = sel(sk, "plain")
    for arm in ("skill", "forced"):
        s = sel(sk, arm)
        if p and s:
            cp, cs = avg(g(p, "cost")), avg(g(s, "cost"))
            print(f"| {sk} | {arm} | {avg(g(s,'goal'))-avg(g(p,'goal')):+.3f} | {avg(g(s,'turns'))-avg(g(p,'turns')):+.1f} | {(avg(g(s,'tok_total'))-avg(g(p,'tok_total')))/1000:+.1f} | {cs-cp:+.3f} | {100*(cs-cp)/cp:+.0f}% |")
print("\n## Je Aufgabe (Mittel über Wiederholungen): Ziel / Token k / Kosten $\n\n| Skill | Aufgabe | plain | skill | forced |\n|---|---|---|---|---|")
for sk in SK:
    for t in sorted({r["task"] for r in ok if r["skill"] == sk}):
        cells = []
        for arm in ARMS:
            rs = sel(sk, arm, t); cells.append(f"{avg(g(rs,'goal'))} / {round(avg(g(rs,'tok_total'))/1000)} / {avg(g(rs,'cost'))}" if rs else "-")
        print(f"| {sk} | {t} | " + " | ".join(cells) + " |")
for r in rows:
    if "error" in r or r.get("goal") is None: print("\nFEHLER:", r.get("skill"), r.get("task"), r.get("arm"), r.get("error") or r.get("stderr"))
