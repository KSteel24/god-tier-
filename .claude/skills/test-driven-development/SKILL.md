---
name: test-driven-development
description: Use when implementing any feature or bugfix, before writing implementation code
---

# Test-Driven Development (TDD)

Core: if you didn't watch the test fail, you don't know it tests the right thing. Violating the letter of the rules is violating the spirit.

## When to Use
Always: new features, bug fixes, refactoring, behavior changes. Exceptions (ask your human partner): throwaway prototypes, generated code, configuration files. "Skip TDD just this once"? Rationalization, stop.

## Iron Law
NO PRODUCTION CODE WITHOUT A FAILING TEST FIRST. Code before test? Delete it, start over. No keeping as "reference", no "adapting", don't look at it. Delete means delete; implement fresh from tests.

## Red-Green-Refactor
1. RED: write one minimal test (one behavior, clear name describing behavior and showing intent, real code, mocks only if unavoidable). "and" in name? Split it.
2. Verify RED (MANDATORY): run the test. It must fail (not error), with the expected message, because the feature is missing (not a typo). Passes = testing existing behavior, fix test. Errors = fix, re-run until it fails correctly.
3. GREEN: simplest code to pass. No extra features, no refactoring other code, no options beyond the test (YAGNI).
4. Verify GREEN (MANDATORY): test passes, other tests pass, output pristine (no errors, warnings). Test fails = fix code, not test. Others fail = fix now.
5. "Other tests" means the project's whole suite (bare `pytest`, `npm test`, `cargo test`), even if the task named one file. Scope bounds the deliverable, not verification. Report every failure by name, including ones you didn't cause.
6. REFACTOR (after green only): remove duplication, improve names, extract helpers. Stay green, add no behavior. Then repeat with the next failing test.

Bug fix: write a failing test reproducing it (e.g. `submitForm({email:''})` expects error 'Email required'), watch it fail, fix minimally, watch it pass. Never fix bugs without a test.

When writing or changing any test, read [writing-good-tests.md](writing-good-tests.md):
- Name the production change that would make the test fail, before writing it.
- Assert on real behavior, never on mock behavior.
- Keep test-only code in test utilities, out of production classes.
- Understand a dependency's side effects before mocking it.

## Common Rationalizations (Excuse -> Reality)
- "Too simple to test" -> Simple code breaks; test takes 30 seconds.
- "I'll test after" -> Tests-after pass immediately, prove nothing, may test implementation not behavior; you never saw them fail.
- "Tests after achieve same goals (spirit not ritual)" -> Tests-after answer "what does this do?", tests-first "what should this do?"; biased by your code.
- "Already manually tested" -> Ad-hoc, no record, not re-runnable; "worked when I tried it" is not comprehensive.
- "Deleting X hours is wasteful" -> Sunk cost; keeping untrusted code is the waste.
- "Keep as reference, write tests first" -> You'll adapt it; that is testing after.
- "Need to explore first" -> Fine. Throw exploration away, start with TDD.
- "Test hard = design unclear" -> Listen to the test; hard to test = hard to use.
- "TDD will slow me down" -> TDD is the pragmatic path; shortcuts mean debugging in production.
- "Manual test faster" -> Doesn't prove edge cases; you re-test every change.
- "Existing code has no tests" -> You're improving it; add tests.
## Red Flags: STOP, Delete Code, Start Over with TDD
- Code before test; test after implementation; test passes immediately; can't explain why test failed; tests added "later".
- "Just this once"; "I already manually tested it"; "Tests after achieve the same purpose"; "It's about spirit not ritual".
- "Keep as reference" or "adapt existing code"; "Already spent X hours"; "TDD is dogmatic, I'm being pragmatic"; "This is different because".

## Verification Checklist (before marking complete)
- [ ] Every new function/method has a test
- [ ] Watched each test fail before implementing, for the expected reason (feature missing, not typo)
- [ ] Minimal code for each test; all tests pass; output pristine
- [ ] Tests use real code (mocks only if unavoidable); edge cases and errors covered
Can't check all boxes? You skipped TDD. Start over.
## When Stuck
- Don't know how to test: write wished-for API, assertion first, ask your human partner. Test too complicated: simplify the interface.
- Must mock everything: code too coupled, use dependency injection. Test setup huge: extract helpers; still complex, simplify design.

Final Rule: production code means a test exists and failed first; otherwise not TDD. No exceptions without your human partner's permission.
Quelle: obra/superpowers (MIT), verdichtet. Lizenz: THIRD-PARTY-LICENSE-superpowers.txt
