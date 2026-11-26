---
name: finishing-a-development-branch
description: Use when implementation is complete, all tests pass, and you need to decide how to integrate the work
---

# Finishing a Development Branch

Flow: Verify tests, detect environment, present options, execute choice, clean up.
Announce: "I'm using the finishing-a-development-branch skill to complete this work."

1. **Verify tests:** run the full suite (`npm test` / `cargo test` / `pytest` / `go test ./...`). Failing: report "Tests failing (<N> failures). Must fix before completing:" plus failures, then STOP. Menu only after green.
2. **Detect environment** (capture NOW, inside workspace; Step 5 changes directory):
   `GIT_DIR=$(cd "$(git rev-parse --git-dir)" && pwd -P)`; `GIT_COMMON=$(cd "$(git rev-parse --git-common-dir)" && pwd -P)`; `WORKTREE_PATH=$(git rev-parse --show-toplevel)`
   - GIT_DIR == GIT_COMMON: normal repo, 3 options, no worktree cleanup.
   - GIT_DIR != GIT_COMMON, named branch: 3 options, provenance-based cleanup (Step 6).
   - GIT_DIR != GIT_COMMON, detached HEAD: 2 options (no merge), externally managed, leave in place.
3. **Base branch:** from plan, conversation or upstream. Unknown: ask "This branch split from <guess> - is that correct?" Confirm before merging.
4. **Present exactly these options, then WAIT (decision is the human partner's):**
   - Normal/named branch: 1. Merge back to <base-branch> locally; 2. Push and create a Pull Request; 3. Keep the branch as-is.
   - Detached HEAD: 1. Push as new branch and create a Pull Request; 2. Keep as-is.
   - Never add a discard option. Discard only when the human partner explicitly asks.
5. **Execute:**
   - Option 1 Merge: `MAIN_ROOT=$(git -C "$(git rev-parse --git-common-dir)/.." rev-parse --show-toplevel)`; `cd "$MAIN_ROOT"`; `git checkout <base>`; `git pull`; `git merge <feature>`; run tests on merged result. Tests fail: STOP, keep worktree and branch, investigate (nothing pushed). Green: Step 6 cleanup, then `git branch -d <feature>`.
   - Option 2 PR: `git push -u origin <feature>` (detached: `git push origin HEAD:refs/heads/<new-branch>`). Create PR against <base> via forge CLI or printed URL, follow repo PR template, report URL. KEEP worktree.
   - Option 3 Keep: report "Keeping branch <name>. Worktree preserved at <path>."
   - Discard (explicit request only): show "This will permanently delete: Branch <name>, All commits: <commit-list>, Worktree at <path>. Type 'discard' to confirm." Wait for that exact word. Then cd to MAIN_ROOT, Step 6 cleanup, `git branch -D <feature>`.
6. **Cleanup** (only Option 1 and confirmed discard; Options 2 and 3 always keep worktree). Run from main repo root, outside the worktree, using values captured in Step 2.
   - GIT_DIR == GIT_COMMON: nothing to clean.
   - WORKTREE_PATH under `.worktrees/` or `worktrees/`: we own it: `git worktree remove "$WORKTREE_PATH"` then `git worktree prune`.
   - Removal refused (modified or untracked files): NEVER `--force` on your own. Run `git -C "$WORKTREE_PATH" status --porcelain -uall`, show the uncommitted files, ask: 1. Commit them to <branch>; 2. Move them into <main repo root>; 3. Delete them (unrecoverable). Carry out the choice, then remove.
   - Otherwise: host owns the workspace, leave it; use a workspace-exit tool if the platform has one.

## Quick Reference
| Option | Merge | Push | Keep Worktree | Delete Branch |
|---|---|---|---|---|
| 1 Merge locally | yes | - | - | yes |
| 2 PR | - | yes | yes | - |
| 3 Keep | - | - | yes | - |
| Discard (explicit only) | - | - | - | yes (force) |

## Excuses (Ausrede -> Realität)
- "Tests passed earlier" -> Run the suite on the tree you are about to integrate.
- "They obviously want it merged" -> Integration is the human partner's decision; present menu, wait.
- "They seem done, offer discard" -> Menu is complete as written; discard only on explicit request.
- "'Get rid of it' is confirmation" -> Only the typed word `discard` authorizes deletion.
- "PR is up, worktree is clutter" -> PR feedback is fixed there; keep until work lands.
- "Other worktree looks stale, clean it too" -> Only `.worktrees/` or `worktrees/`; the rest belongs to the host.
- "Removal refused, --force just finishes cleanup" -> Files exist only there; force destroys them. Show and ask.
- "Merged-result failure is probably flaky" -> It stops everything; branch and worktree stay.
- "Base is obviously main" -> Confirm the fork point or ask.
- "Push rejected, force-push fixes it" -> Remote moved; investigate; force-push only on explicit request.

Quelle: obra/superpowers (MIT), verdichtet. Lizenz: THIRD-PARTY-LICENSE-superpowers.txt
