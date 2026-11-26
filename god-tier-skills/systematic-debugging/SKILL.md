---
name: systematic-debugging
description: Use when encountering any bug, test failure, or unexpected behavior, before proposing fixes
---

# Systematic Debugging

Core principle: ALWAYS find root cause before attempting fixes. Symptom fixes are failure. Violating the letter of this process violates its spirit.
## Iron Law
NO FIXES WITHOUT ROOT CAUSE INVESTIGATION FIRST. Without completed Phase 1, no fix proposals.

## When
ANY technical issue (tests, prod bugs, unexpected behavior, performance, build, integration). Especially under time pressure, when a quick fix seems obvious, earlier fixes failed, or the issue is not understood. Never skip because it seems simple, you are rushed, or someone wants it NOW.

## Four Phases (complete each before the next)
### 1. Root Cause Investigation (before ANY fix)
1. Read errors and stack traces completely; note lines, paths, codes.
2. Reproduce reliably with exact steps. Not reproducible: gather more data, don't guess.
3. Check recent changes: git diff, commits, dependencies, config, environment.
4. Multi-component systems: instrument EACH boundary (log data in/out, verify env/config propagation, check state per layer). Run once to see WHERE it breaks, then investigate that component only.
5. Trace data flow: where does the bad value originate, who passed it, go up to the source. Fix at source. Details: `root-cause-tracing.md`.
### 2. Pattern Analysis
1. Find similar working code in the same codebase; read reference implementations COMPLETELY, no skimming.
2. List EVERY difference between working and broken, however small.
3. Map dependencies: components, settings, config, assumptions.
### 3. Hypothesis and Testing
1. One written hypothesis: "I think X is the root cause because Y". Test with the SMALLEST change, one variable at a time.
2. Worked: Phase 4. Failed: form a NEW hypothesis, don't stack fixes.
3. Don't know: say "I don't understand X", ask, research. Never pretend.
### 4. Implementation
1. Failing test first (simplest repro, automated or one-off script). MUST exist before fixing. Use skill `test-driven-development`.
2. ONE fix at the root cause. No "while I'm here" changes, no bundled refactoring.
3. Verify: test passes, no other tests broken, issue resolved. Use skill `verification-before-completion` before claiming success.
4. Fix failed: STOP, count attempts. <3: back to Phase 1 with new info. >=3: STOP, question architecture, NO fix #4 without discussion.
5. 3+ failed fixes, architecture signs: each fix reveals new shared state/coupling elsewhere; fixes need massive refactoring; each fix creates new symptoms. Ask: is the pattern sound, or sheer inertia? Discuss with your human partner before more fixes. This is a wrong architecture, not a failed hypothesis.

## Red Flags: STOP, return to Phase 1
- "Quick fix for now, investigate later" / "Just try changing X" / "Add multiple changes, run tests"
- "Skip the test, I'll verify manually" / "It's probably X" / "I don't fully understand but this might work"
- "Pattern says X but I'll adapt it differently"
- Listing fixes without investigation; proposing solutions before tracing data flow
- "One more fix attempt" after 2+ failures; each fix reveals a new problem elsewhere (3+ failed: question architecture)
## Partner Signals You Are Doing It Wrong (STOP, Phase 1)
"Is that not happening?" (assumed unverified) | "Will it show us...?" (add evidence gathering) | "Stop guessing" | "Ultra-think this" (question fundamentals) | "We're stuck?" (approach failing)

## Excuses (Ausrede -> Realität)
- "Issue is simple" -> Simple issues have root causes too; process is fast for them.
- "Emergency, no time" -> Systematic beats guess-and-check thrashing.
- "Try this first, investigate later" -> First fix sets the pattern.
- "Test after confirming fix" -> Untested fixes don't stick; test first proves it.
- "Multiple fixes save time" -> Can't isolate what worked, causes new bugs.
- "Reference too long, adapt pattern" -> Partial understanding guarantees bugs.
- "I see the problem" -> Seeing symptoms is not understanding root cause.
- "One more attempt" (2+ failures) -> 3+ failures = architecture problem, don't fix again.
## No Root Cause Found
Truly environmental, timing-dependent or external: process is complete. Document findings, add handling (retry, timeout, error message) and logging. But 95% of "no root cause" is incomplete investigation.
## Supporting Techniques (this directory)
`root-cause-tracing.md` (trace backward through call stack), `defense-in-depth.md` (validate at multiple layers after root cause), `condition-based-waiting.md` (condition polling instead of arbitrary timeouts).
Quelle: obra/superpowers (MIT), verdichtet. Lizenz: THIRD-PARTY-LICENSE-superpowers.txt
