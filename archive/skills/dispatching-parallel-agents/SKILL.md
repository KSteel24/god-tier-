---
name: dispatching-parallel-agents
description: Use when facing 2+ independent tasks that can be worked on without shared state or sequential dependencies
---

# Dispatching Parallel Agents

Delegate to agents with isolated context: never let them inherit your session history; construct exactly what they need (also preserves your context for coordination). Core principle: one agent per independent problem domain, run concurrently.

## Independence Gate (all must hold before parallel dispatch)
1. Multiple failures (e.g. 3+ test files, different root causes or subsystems).
2. They are independent: fixing one cannot fix or affect others.
3. Each is understandable without context from the others.
4. No shared state: agents would not edit the same files or use the same resources.
- Related failures: one agent investigates all (fix one might fix others).
- Need full system state, or exploratory debugging (unknown what is broken): do not parallelize.
- Independent but shared state: sequential agents.

## Pattern
1. Identify domains: group failures by what is broken (e.g. file A tool approval, file B batch completion, file C abort).
2. Per agent task: specific scope (one test file or subsystem), clear goal (make these tests pass), constraints (do not change other code), expected output (summary of findings and fixes).
3. Dispatch all in ONE response: multiple subagent calls in one response = parallel; one per response = sequential.
4. Integrate: read each summary, verify fixes do not conflict, run the full suite, integrate all changes.

## Agent Prompt Requirements
- Focused: one problem domain. Self-contained: error messages, test names, file paths pasted. Specific about output: what to return.
- Include: read test file and understand each test; identify root cause (timing vs real bug); fix without just raising timeouts (use event-based waiting); constraints such as "Do NOT change production code" or "Fix tests only"; "Return: root cause and changes".

## Common Mistakes (Mistake -> Fix)
- Too broad ("Fix all the tests") -> one file or subsystem.
- No context ("Fix the race condition") -> paste errors and test names.
- No constraints (agent refactors everything) -> state what must not change.
- Vague output ("Fix it") -> require summary of root cause and changes.

## Verification (after agents return)
1. Review each summary, understand what changed.
2. Check for conflicts: did agents edit the same code?
3. Run the full suite, verify all fixes work together.
4. Spot check: agents can make systematic errors.

Quelle: obra/superpowers (MIT), verdichtet. Lizenz: THIRD-PARTY-LICENSE-superpowers.txt
