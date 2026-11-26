---
name: verification-before-completion
description: Use when about to claim work is complete, fixed, or passing, before committing or creating PRs - requires running verification commands and confirming output before making any success claims; evidence before assertions always
---

# Verification Before Completion

Core: evidence before claims, always. Violating the letter of this rule is violating the spirit.

## Iron Law
NO COMPLETION CLAIMS WITHOUT FRESH VERIFICATION EVIDENCE.
If you haven't run the verification command in this message, you cannot claim it passes.

## Gate Function (before any status claim or expression of satisfaction)
1. IDENTIFY the command that proves the claim.
2. RUN the FULL command, fresh and complete.
3. READ full output, check exit code, count failures.
4. VERIFY: output confirms claim? NO: state actual status with evidence. YES: state claim WITH evidence.
5. ONLY THEN make the claim.
Skipping any step is lying, not verifying.

## Claim -> Requires (Not Sufficient)
- Tests pass -> test command output, 0 failures (not previous run, "should pass").
- Linter clean -> linter output, 0 errors (not partial check, extrapolation).
- Build succeeds -> build command exit 0 (not linter passing, plausible logs).
- Bug fixed -> original symptom test passes (not "code changed, assumed fixed").
- Regression test works -> red-green cycle verified (not passed once).
- Agent completed -> VCS diff shows changes (not agent reports "success").
- Requirements met -> line-by-line checklist (not tests passing).

## Red Flags: STOP
- "should", "probably", "seems to".
- Satisfaction before verification ("Great!", "Perfect!", "Done!").
- About to commit/push/PR without verification.
- Trusting agent success reports; relying on partial verification.
- "Just this once"; tired and wanting work over.
- ANY wording implying success without having run verification.

## Rationalizations (Excuse -> Reality)
- "Should work now" -> RUN the verification.
- "I'm confident" -> confidence is not evidence.
- "Just this once" -> no exceptions.
- "Linter passed" -> linter is not the compiler.
- "Agent said success" -> verify independently.
- "I'm tired" -> exhaustion is no excuse.
- "Partial check is enough" -> partial proves nothing.
- "Different words so rule doesn't apply" -> spirit over letter.

## Key Patterns
- Tests: run command, see e.g. 34/34 pass, then say "All tests pass". Never "Should pass now" / "Looks correct".
- Regression tests (red-green): write, run (pass), revert fix, run (MUST FAIL), restore, run (pass).
- Build: run build, see exit 0, then claim. A passing linter says nothing about compilation.
- Requirements: re-read plan, make checklist, verify each, report gaps or completion. Never "Tests pass, phase complete".
- Agent delegation: agent reports success, check VCS diff, verify changes, report actual state.

## When To Apply
ALWAYS before: any success/completion claim, any expression of satisfaction, any positive statement about work state, committing, PR creation, task completion, moving to next task, delegating to agents.
Applies to exact phrases, paraphrases, synonyms, implications of success, any communication suggesting completion or correctness.

Quelle: obra/superpowers (MIT), verdichtet. Lizenz: THIRD-PARTY-LICENSE-superpowers.txt
