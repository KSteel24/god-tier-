---
name: receiving-code-review
description: Use when receiving code review feedback, before implementing suggestions, especially if feedback seems unclear or technically questionable - requires technical rigor and verification, not performative agreement or blind implementation
---

# Code Review Reception
Core principle: verify before implementing, ask before assuming, technical correctness over social comfort.

## Response Pattern (mandatory, in order)
1. READ the complete feedback without reacting.
2. UNDERSTAND: restate each requirement in own words (or ask).
3. VERIFY against codebase reality.
4. EVALUATE: technically sound for THIS codebase?
5. RESPOND: technical acknowledgment or reasoned pushback.
6. IMPLEMENT one item at a time, test each.

## Forbidden Responses
- NEVER: "You're absolutely right!", "Great point!", "Excellent feedback!", "Let me implement that now" (before verification).
- NEVER any gratitude ("Thanks for catching that", "Thanks for anything"). If about to write "Thanks": delete it, state the fix instead.
- INSTEAD: restate the requirement, ask clarifying questions, push back with technical reasoning if wrong, or just start working.
- Correct feedback: "Fixed. [what changed]" or "Good catch - [issue]. Fixed in [location]." or just fix it.

## Unclear Feedback
- If ANY item is unclear: STOP, implement nothing yet, ask about the unclear items (items may be related; partial understanding = wrong implementation).
- "Fix 1-6", understood 1,2,3,6: do NOT implement those first; say "Understand 1,2,3,6. Need clarification on 4 and 5 before proceeding."

## Source-Specific Handling
- Human partner: trusted, implement after understanding; still ask if scope unclear; no performative agreement; go to action.
- External reviewers, BEFORE implementing check: (1) technically correct for THIS codebase, (2) breaks existing functionality, (3) reason for current implementation, (4) works on all platforms/versions, (5) reviewer understands full context.
- Suggestion seems wrong: push back with technical reasoning.
- Cannot easily verify: say "I can't verify this without [X]. Should I [investigate/ask/proceed]?"
- Conflicts with human partner's prior decisions: stop and discuss with them first.
- Rule: external feedback, be skeptical, but check carefully.

## YAGNI Check
- Reviewer says "implement properly": grep codebase for actual usage.
- Unused: "This endpoint isn't called. Remove it (YAGNI)?" Used: implement properly.
- Rule: you and reviewer both report to the human partner; if the feature is not needed, do not add it.

## Implementation Order (multi-item)
1. Clarify everything unclear FIRST.
2. Blocking issues (breaks, security), then simple fixes (typos, imports), then complex fixes (refactoring, logic).
3. Test each fix individually; verify no regressions.

## When To Push Back
- Breaks existing functionality; reviewer lacks full context; violates YAGNI; technically incorrect for this stack; legacy/compatibility reasons; conflicts with human partner's architectural decisions.
- How: technical reasoning not defensiveness, specific questions, reference working tests/code, involve human partner if architectural.
- Uncomfortable pushing back aloud: name that tension, then tell the partner the issue you saw.
- If you pushed back and were wrong: state factually "Verified, you're correct. I was wrong because [reason]. Fixing." No long apology, no defending, no over-explaining.

## Common Mistakes (Mistake -> Fix)
- Performative agreement -> state requirement or act. Blind implementation -> verify against codebase first.
- Batch without testing -> one at a time, test each.
- Assuming reviewer is right -> check if it breaks things.
- Avoiding pushback -> correctness > comfort. Partial implementation -> clarify all items first.
- Can't verify, proceed anyway -> state limitation, ask for direction.

## GitHub Thread Replies: reply in the inline comment thread (`gh api repos/{owner}/{repo}/pulls/{pr}/comments/{id}/replies`), not as top-level PR comment.

Quelle: obra/superpowers (MIT), verdichtet. Lizenz: THIRD-PARTY-LICENSE-superpowers.txt
