---
name: using-git-worktrees
description: Use when starting feature work that needs isolation from current workspace or before executing implementation plans - ensures an isolated workspace exists via native tools or git worktree fallback
---

# Using Git Worktrees

Core principle: detect existing isolation first, then native tools, then git fallback. Never fight the harness.
Announce: "I'm using the using-git-worktrees skill to set up an isolated workspace."

## Step 0: Detect Existing Isolation (before creating anything)
1. `GIT_DIR=$(cd "$(git rev-parse --git-dir)" && pwd -P)`; `GIT_COMMON=$(cd "$(git rev-parse --git-common-dir)" && pwd -P)`; `BRANCH=$(git branch --show-current)`.
2. Submodule guard: `GIT_DIR != GIT_COMMON` is also true in submodules. If `git rev-parse --show-superproject-working-tree` returns a path, it is a submodule: treat as normal repo.
3. `GIT_DIR != GIT_COMMON` and not a submodule: already in a linked worktree. Do NOT create another; skip to Step 2. Report: on branch "Already in isolated workspace at <path> on branch <name>."; detached "... (detached HEAD, externally managed). Branch creation needed at finish time."
4. `GIT_DIR == GIT_COMMON` (or submodule): normal checkout. Honor an already declared worktree preference without asking; else ask consent: "Would you like me to set up an isolated worktree? It protects your current branch from changes." Declined: work in place, skip to Step 2.

## Step 1: Create Isolated Workspace (in this order)
- **1a Native tool (preferred):** if you have `EnterWorktree`, `WorktreeCreate`, `/worktree` or `--worktree`, use it and skip to Step 2. Raw `git worktree add` next to a native tool creates phantom state the harness cannot manage. Go to 1b only if no native tool exists.
- **1b Git fallback.** Directory priority (explicit user preference beats filesystem state):
  1. Declared preference in instructions: use without asking.
  2. Existing `.worktrees` (preferred) or `worktrees`; both exist: `.worktrees` wins.
  3. No guidance: default `.worktrees/` at project root.
- **Safety (project-local dirs), MUST verify ignored before creating:** `git check-ignore -q .worktrees || git check-ignore -q worktrees`. NOT ignored: add to .gitignore, commit that change, then proceed (prevents committing worktree contents).
- **Create:** `path="$LOCATION/$BRANCH_NAME"`; `git worktree add "$path" -b "$BRANCH_NAME"`; `cd "$path"`.
- **Sandbox fallback:** permission error on `git worktree add`: tell the user the sandbox blocked it, work in the current directory, run setup and baseline tests in place.

## Step 2: Project Setup (auto-detect)
`package.json` -> npm install | `Cargo.toml` -> cargo build | `requirements.txt` -> pip install -r requirements.txt | `pyproject.toml` -> poetry install | `go.mod` -> go mod download. None present: skip install.

## Step 3: Verify Clean Baseline
Run the project tests (`npm test` / `cargo test` / `pytest` / `go test ./...`). Fail: report failures, ask whether to proceed or investigate (human partner's call). Pass: report
"Worktree ready at <full-path>. Tests passing (<N> tests, 0 failures). Ready to implement <feature-name>."

## Quick Reference
| Situation | Action |
|---|---|
| Already in linked worktree | Skip creation (Step 0) |
| In a submodule | Treat as normal repo |
| Native tool available | Use it (1a) |
| No native tool | Git fallback (1b) |
| `.worktrees/` or `worktrees/` exists | Use it, verify ignored; both: `.worktrees/` |
| Neither exists | Check instruction file, default `.worktrees/` |
| Directory not ignored | Add to .gitignore + commit |
| Permission error | Sandbox fallback, work in place |
| Baseline tests fail | Report + ask |

## Excuses (Ausrede -> Realität)
- "Obviously not in a worktree" -> Run Step 0; harness isolation and submodules fool eyeballing.
- "git worktree add is quicker than a native tool" -> Native tool owns placement, branching, cleanup; bypassing is the #1 mistake.
- "Directory is surely ignored" -> Run `git check-ignore`; unignored commits the whole tree.
- "Any directory name works" -> Explicit instructions beat existing local dir beats `.worktrees/` default.
- "Fresh workspace, baseline can wait" -> Dirty baseline makes later failures ambiguous; run tests now.

Quelle: obra/superpowers (MIT), verdichtet. Lizenz: THIRD-PARTY-LICENSE-superpowers.txt
