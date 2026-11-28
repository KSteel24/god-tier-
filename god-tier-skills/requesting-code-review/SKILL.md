---
name: requesting-code-review
description: Use when completing tasks, implementing major features, or before merging to verify work meets requirements
---

# Requesting Code Review

Dispatch a code reviewer subagent to catch issues before they cascade. It gets precisely crafted context for evaluation, never your session's history.
Core: review early, review often.

## When to Request
- Mandatory: after each task in subagent-driven development; after completing a major feature; before merge to main.
- Optional but valuable: when stuck (fresh perspective); before refactoring (baseline check); after fixing a complex bug.

## How to Request
1. Get SHAs: `BASE_SHA=$(git rev-parse HEAD~1)` (or `git merge-base origin/main HEAD`), `HEAD_SHA=$(git rev-parse HEAD)`.
2. Dispatch a `general-purpose` subagent, filling the template at [code-reviewer.md](code-reviewer.md). Placeholders:
   - `{DESCRIPTION}` brief summary of what you built
   - `{PLAN_OR_REQUIREMENTS}` what it should do
   - `{BASE_SHA}` starting commit
   - `{HEAD_SHA}` ending commit
3. Act on feedback:
   - Fix Critical issues immediately.
   - Fix Important issues before proceeding.
   - Note Minor issues for later.
   - Push back if reviewer is wrong (with reasoning).

## Rationalizations (Excuse -> Reality)
- "I'll just review the diff myself instead of dispatching a reviewer" -> You're the coordinator; inline review burns the context you need. Dispatch a subagent, only findings come back.
- "The reviewer needs my whole session history" -> Hand it precisely crafted context, never session history; keeps it on the work product.

## Red Flags
Never:
- Skip review because "it's simple".
- Ignore Critical issues.
- Proceed with unfixed Important issues.
- Argue with valid technical feedback.

If reviewer is wrong:
- Push back with technical reasoning.
- Show code/tests that prove it works.
- Request clarification.

Template: [code-reviewer.md](code-reviewer.md)

Quelle: obra/superpowers (MIT), verdichtet. Lizenz: THIRD-PARTY-LICENSE-superpowers.txt
