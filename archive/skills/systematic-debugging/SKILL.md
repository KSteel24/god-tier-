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

## The Iron Law

```
NO FIXES WITHOUT ROOT CAUSE INVESTIGATION FIRST
```

If you haven't completed Phase 1, you cannot propose fixes.

## When to Use

Use for ANY technical issue:
- Test failures
- Bugs in production
- Unexpected behavior
- Performance problems
- Build failures
- Integration issues

**Use this ESPECIALLY when:**
- Under time pressure (emergencies make guessing tempting)
- "Just one quick fix" seems obvious
- You've already tried multiple fixes
- Previous fix didn't work
- You don't fully understand the issue

**Don't skip when:**
- Issue seems simple (simple bugs have root causes too)
- You're in a hurry (rushing guarantees rework)
- Manager wants it fixed NOW (systematic is faster than thrashing)

## The Four Phases

You MUST complete each phase before proceeding to the next.

### Phase 1: Root Cause Investigation

**BEFORE attempting ANY fix:**

1. **Read Error Messages Carefully**
   - Don't skip past errors or warnings
   - They often contain the exact solution
   - Read stack traces completely
   - Note line numbers, file paths, error codes

2. **Reproduce Consistently**
   - Can you trigger it reliably?
   - What are the exact steps?
   - Does it happen every time?
   - If not reproducible → gather more data, don't guess

3. **Check Recent Changes**
   - What changed that could cause this?
   - Git diff, recent commits
   - New dependencies, config changes
   - Environmental differences

4. **Gather Evidence in Multi-Component Systems**

   **WHEN system has multiple components (CI → build → signing, API → service → database):**

   **BEFORE proposing fixes, add diagnostic instrumentation:**
   ```
   For EACH component boundary:
     - Log what data enters component
     - Log what data exits component
     - Verify environment/config propagation
     - Check state at each layer

   Run once to gather evidence showing WHERE it breaks
   THEN analyze evidence to identify failing component
   THEN investigate that specific component
   ```

   **Example (multi-layer system):**
   ```bash
   # Layer 1: Workflow
   echo "=== Secrets available in workflow: ==="
   echo "IDENTITY: $([ -n "${IDENTITY:-}" ] && echo SET || echo UNSET)"

   # Layer 2: Build script
   echo "=== Env vars in build script: ==="
   printenv IDENTITY >/dev/null 2>&1 && echo "IDENTITY in environment" || echo "IDENTITY not in environment"

   # Layer 3: Signing script
   echo "=== Keychain state: ==="
   security list-keychains
   security find-identity -v

   # Layer 4: Actual signing
   codesign --sign "$IDENTITY" --verbose=4 "$APP"
   ```

   **This reveals:** Which layer fails (secrets → workflow ✓, workflow → build ✗)

5. **Trace Data Flow**

   **WHEN error is deep in call stack:**

   See `root-cause-tracing.md` in this directory for the complete backward tracing technique.

   **Quick version:**
   - Where does bad value originate?
   - What called this with bad value?
   - Keep tracing up until you find the source
   - Fix at source, not at symptom

### Phase 2: Pattern Analysis

**Find the pattern before fixing:**

1. **Find Working Examples**
   - Locate similar working code in same codebase
   - What works that's similar to what's broken?

2. **Compare Against References**
   - If implementing pattern, read reference implementation COMPLETELY
   - Don't skim - read every line
   - Understand the pattern fully before applying

3. **Identify Differences**
   - What's different between working and broken?
   - List every difference, however small
   - Don't assume "that can't matter"

4. **Understand Dependencies**
   - What other components does this need?
   - What settings, config, environment?
   - What assumptions does it make?

### Phase 3: Hypothesis and Testing

**Scientific method:**

1. **Form Single Hypothesis**
   - State clearly: "I think X is the root cause because Y"
   - Write it down
   - Be specific, not vague

2. **Test Minimally**
   - Make the SMALLEST possible change to test hypothesis
   - One variable at a time
   - Don't fix multiple things at once

3. **Verify Before Continuing**
   - Did it work? Yes → Phase 4
   - Didn't work? Form NEW hypothesis
   - DON'T add more fixes on top

4. **When You Don't Know**
   - Say "I don't understand X"
   - Don't pretend to know
   - Ask for help
   - Research more

### Phase 4: Implementation

**Fix the root cause, not the symptom:**

1. **Create Failing Test Case**
   - Simplest possible reproduction
   - Automated test if possible
   - One-off test script if no framework
   - MUST have before fixing
   - Use the `god-tdd` skill for writing proper failing tests

2. **Implement Single Fix**
   - Address the root cause identified
   - ONE change at a time
   - No "while I'm here" improvements
   - No bundled refactoring

3. **Verify Fix**
   - Test passes now?
   - No other tests broken?
   - Issue actually resolved?
   - Use the `verification-before-completion` skill before claiming success

4. **If Fix Doesn't Work**
   - STOP
   - Count: How many fixes have you tried?
   - If < 3: Return to Phase 1, re-analyze with new information
   - **If ≥ 3: STOP and question the architecture (step 5 below)**
   - DON'T attempt Fix #4 without architectural discussion

5. **If 3+ Fixes Failed: Question Architecture**

   **Pattern indicating architectural problem:**
   - Each fix reveals new shared state/coupling/problem in different place
   - Fixes require "massive refactoring" to implement
   - Each fix creates new symptoms elsewhere

   **STOP and question fundamentals:**
   - Is this pattern fundamentally sound?
   - Are we "sticking with it through sheer inertia"?
   - Should we refactor architecture vs. continue fixing symptoms?

   **Discuss with your human partner before attempting more fixes**

   This is NOT a failed hypothesis - this is a wrong architecture.

## Red Flags - STOP and Follow Process

If you catch yourself thinking:
- "Quick fix for now, investigate later"
- "Just try changing X and see if it works"
- "Add multiple changes, run tests"
- "Skip the test, I'll manually verify"
- "It's probably X, let me fix that"
- "I don't fully understand but this might work"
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
