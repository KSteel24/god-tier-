---
name: writing-plans
description: Use when you have a spec or requirements for a multi-step task, before touching code
---

# Writing Plans

Audience: an engineer who has not seen this codebase or spec and writes idiomatic code once given the exact interface and test. Document what only you decided: files, names, signatures, spec values, tests per task. Bite-sized tasks. DRY. YAGNI. TDD. Frequent commits.
- Announce at start: "I'm using the writing-plans skill to create the implementation plan."
- Isolated worktree, if used, comes from the `using-git-worktrees` skill at execution time.
- Save to `docs/superpowers/plans/YYYY-MM-DD-<feature-name>.md` (user preference overrides).

## Scope and File Structure
- Spec spans multiple independent subsystems: suggest separate plans, one per subsystem, each yielding working testable software.
- Before tasks, map files to create/modify and each one's single responsibility. Clear boundaries and interfaces; small focused files; files that change together live together; split by responsibility, not layer.
- Follow existing codebase patterns; do not restructure unilaterally (splitting an unwieldy file you modify is fine).

## Task Right-Sizing
- A task = smallest unit with its own test cycle worth a fresh reviewer's gate. Fold setup, config, scaffolding, docs into the task needing them; split only where a reviewer could reject one task yet approve its neighbor. Each task ends with an independently testable deliverable.
- Each step = one action with a checkable result: write failing test, run it (fails), minimal implementation, run (passes), commit.

## Plan Header (MUST start every plan)
`# [Feature Name] Implementation Plan`, then note "For agentic workers: implement task-by-task, verify each before the next; steps use `- [ ]` checkboxes", then:
- **Goal** (one sentence), **Architecture** (2-3 sentences), **Tech Stack**, **Spec** (path; executors read both).
- **Global Constraints:** project-wide spec requirements (version floors, dependency limits, naming/copy rules, platforms), one line each, exact values verbatim; apply to every task.
- **Review Focus:** the five input classes/failure modes the spec implies but no task tests, most likely to bite first, one line each (input/condition and expected behavior). Spec silence is not permission to break. Then add the pinning test to the owning task.

## Task Structure
`### Task N: [Component]`, then:
- **Files:** `Create: exact/path`, `Modify: exact/path:123-145`, `Test: tests/exact/path`.
- **Interfaces:** Consumes (exact signatures from earlier tasks), Produces (exact names, parameter and return types later tasks rely on; implementer sees only their own task).
- Steps: 1 failing test (code), 2 run with command and expected FAIL, 3 implement `function(input: T) -> R` in exact file (one line on approach if a choice remains; code block only for algorithms not determined), 4 run with expected PASS, 5 commit with `git add <paths>` and message.

## What a Step Contains
A step is done when the implementer can write exactly one reasonable thing from it: unambiguous, not complete.
- Test step: test name and assertions as code, with the spec's exact values.
- Code step: exact signature, file, spec-pinned values; body only for undetermined algorithm or spec-fixed copy.
- Verification step: command and the output meaning pass.
- Cross-task reference: point to that task's Interfaces; do not repeat its code.
- No placeholders: "TBD", "handle edge cases", "add appropriate validation", "write tests for the above", or any type/function no task defines. A plan longer than the code has written the code instead.

## Self-Review (run yourself, no subagent)
1. Spec coverage: every requirement maps to a task; list gaps and add tasks.
2. Step scan: each step allows exactly one reasonable thing; deciding-nothing lines are gaps, determined bodies are transcripts; fix both.
3. Type consistency: names and signatures in later tasks match earlier ones (`clearLayers()` vs `clearFullLayers()` is a bug).
4. Review Focus: each spec-implied failure mode has a task test; empty section means checked and none found.
5. Proportion: plan several times longer than spec = transcript; replace bodies with signatures, test names, assertions.
Fix issues inline, no re-review.

## Execution Handoff
Save, self-review, link plan to human partner. Wait for their review before implementation.
- Method already supplied: "Plan complete and saved to `docs/superpowers/plans/<filename>.md`. Please review the plan. Does it capture what you want?" then use the preserved method.
- Not supplied: same message plus ask which approach, recommending one with one sentence (task interdependence, count, cost of a shipped mistake):
  - Subagent-driven: fresh subagent per task plus fresh reviewer before the next, whole-branch review at the end; most thorough, costs context. Dispatch one per task (see dispatching-parallel-agents), review between tasks.
  - Native: implement all tasks in this session in order, verify after each, then one fresh reviewer on the most capable model checks the whole branch; cheapest, no independent review until the end.

Quelle: obra/superpowers (MIT), verdichtet. Lizenz: THIRD-PARTY-LICENSE-superpowers.txt
