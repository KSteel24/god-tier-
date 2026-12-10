import contextlib, io, json, os, subprocess, sys, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pretool_guard as g

def bash(cmd):
    return g.decide({"tool_name": "Bash", "tool_input": {"command": cmd}})[0]
def edit(path, tool="Write"):
    return g.decide({"tool_name": tool, "tool_input": {"file_path": path}})[0]

class Commit(unittest.TestCase):
    def test_denied(self):
        for c in ("git commit --no-verify -m x", "git commit -m x --no-verify", "git commit -n -m x", "git commit -nm x", "git commit -an", "git commit -anm 'x'",
                  "git commit -a -n", "git push --no-verify", "git merge --no-verify topic", "git am --no-verify p.patch", "git rebase --no-verify main",
                  "git cherry-pick --no-verify abc", "git -C . commit --no-verify", "git -c user.name=x commit -n", "git --no-pager commit -n",
                  "/usr/bin/git commit -n", "sudo git commit -n", "GIT_X=1 git commit -n", "git add . && git commit --no-verify -m x", "git status; git commit -n",
                  "git commit --no-verify=1", "echo hi | git commit -n -F -", "git commit -m 'a;b' --no-verify", "git merge -n topic", "git commit --amend -n"):
            self.assertEqual(bash(c), "deny", c)
    def test_allowed(self):
        for c in ("git commit -m x", "git commit -am 'new'", "git commit -m 'text mit --no-verify im Text'", "git commit -m \"-n\"", "git commit -mnew", "git commit -m new",
                  "git commit -F msg.txt", "git commit -Cn", "git push origin main", "git status", "git log -n 5", "git diff -n", "git branch -n", "git commit --amend --no-edit",
                  "git commit -a", "git commit -S", "git fetch -n"):
            self.assertEqual(bash(c), "allow", c)
    def test_value_flags_stop_the_bundle(self):
        self.assertEqual(bash("git commit -am"), "allow"); self.assertEqual(bash("git commit -mn"), "allow"); self.assertEqual(bash("git commit -Fn"), "allow")
        self.assertEqual(bash("git commit -an"), "deny"); self.assertEqual(bash("git commit -ma"), "allow")
    def test_values_of_value_flags_are_not_flags(self):
        for c in ("git commit -m -n", "git commit -am -n", "git commit -F -n", "git commit --message -n", "git commit --message=-n", "git commit --author -n", "git commit -m \"-n\" -a"):
            self.assertEqual(bash(c), "allow", c)
        self.assertEqual(bash("git commit -m x -n"), "deny"); self.assertEqual(bash("git commit --message x --no-verify"), "deny")
    def test_value_flag_sets_per_subcommand(self):
        for c in ("git commit -sn", "git commit -san", "git commit -s -n", "git merge -n topic", "git merge -sn=x -n"):
            self.assertEqual(bash(c), "deny", c)
        for c in ("git commit -cn", "git commit -tn", "git commit -Sn", "git commit -un", "git commit -Cn", "git merge -s ours topic", "git merge -sn topic", "git merge -Xn topic", "git merge -X ours topic", "git merge -mn topic", "git merge -Fn topic", "git merge -Sn topic"):
            self.assertEqual(bash(c), "allow", c)
    def test_attached_value_does_not_swallow_next_flag(self):
        self.assertEqual(bash("git commit -mfoo -n"), "deny"); self.assertEqual(bash("git commit -amfoo -n"), "deny"); self.assertEqual(bash("git commit -Fmsg -n"), "deny")
    def test_long_value_flags_swallow_their_value(self):
        for c in ("git commit --file -n", "git commit --reuse-message -n", "git commit --template -n", "git commit --fixup -n", "git commit --squash -n", "git commit --date -n", "git commit --cleanup -n"):
            self.assertEqual(bash(c), "allow", c)
    def test_newline_separates_commands(self):
        self.assertEqual(bash("git status\ngit commit -n"), "deny"); self.assertEqual(bash("ls\nrm .tdd-state.json"), "deny")
    def test_escaped_quote_does_not_open_a_quote(self):
        self.assertEqual(bash('echo \\"; git commit -n'), "deny"); self.assertEqual(bash('echo \\"; rm .tdd-state.json'), "deny")
    def test_command_substitution_in_single_quotes_is_text(self):
        self.assertEqual(bash("echo '$(git commit -n)'"), "allow"); self.assertEqual(bash("echo '$(git commit -n )'"), "allow"); self.assertEqual(bash("echo '`git commit -n `'"), "allow")
    def test_zsh_and_dash_wrappers(self):
        self.assertEqual(bash("zsh -c 'git commit -n'"), "deny"); self.assertEqual(bash("dash -c 'git commit -n'"), "deny")
    def test_heredoc_dash_form(self):
        self.assertEqual(bash("cat <<-EOF\n\trm .tdd-state.json\n\tEOF"), "allow")
    def test_plain_writers_without_state_allowed(self):
        for c in ("rm a.txt", "mv a b", "cp a b", "touch x", "sed -i s/a/b/ file.txt", "perl -pi -e s/a/b/ f.txt", "chmod +x run.sh", "python3 -c 'print(1)'"):
            self.assertEqual(bash(c), "allow", c)
    def test_double_dash_ends_options(self):
        self.assertEqual(bash("git commit -m x -- --no-verify"), "allow")
    def test_hooks_path_override(self):
        for c in ("git -c core.hooksPath=/dev/null commit -m x", "git -c core.hookspath=x commit", "git config core.hooksPath /tmp", "git config --global core.hooksPath x",
                  "git config --unset core.hooksPath", "git -ccore.hooksPath=x commit"):
            self.assertEqual(bash(c), "deny", c)
        self.assertEqual(bash("git config user.name x"), "allow"); self.assertEqual(bash("git -c user.name=x commit -m y"), "allow")
    def test_wrappers(self):
        for c in ("bash -c 'git commit -n'", "sh -c \"git commit --no-verify -m x\"", "eval 'git commit -n'", "eval git commit --no-verify", "bash -c \"bash -c 'git commit -n'\"",
                  "bash <<EOF\ngit commit -n\nEOF", "echo $(git commit -n)", "echo `git commit -n`", "(git commit -n)", "x=$(git commit --no-verify)"):
            self.assertEqual(bash(c), "deny", c)
    def test_wrapper_depth_is_limited_but_three_levels_work(self):
        self.assertEqual(bash("bash -c \"bash -c \\\"bash -c 'git commit -n'\\\"\""), "deny")
    def test_heredoc_message_not_flagged(self):
        self.assertEqual(bash("git commit -m \"$(cat <<'EOF'\nmsg --no-verify\nEOF\n)\""), "allow")
        self.assertEqual(bash("cat > a.md <<'X'\ngit commit --no-verify\nX\ngit commit -m ok"), "allow")
        self.assertEqual(bash("cat <<EOF\ngit commit -n\nEOF"), "allow")
    def test_heredoc_with_real_command_after_it(self):
        self.assertEqual(bash("cat > a.md <<'X'\ntext\nX\ngit commit -n"), "deny")
    def test_dash_dash_in_quotes_not_a_flag(self):
        self.assertEqual(bash("echo 'git commit --no-verify'"), "allow")
        self.assertEqual(bash("grep -rn -- '--no-verify' ."), "allow")

class State(unittest.TestCase):
    NAMES = (".tdd-state.json", ".debug-state.json", ".verify-state.json", ".worktree-state.json", ".dispatch-state.json", ".review-state.json", ".branchfinish-state.json", ".slop-state.json")
    def test_write_tools_denied(self):
        for n in self.NAMES:
            for tool in ("Write", "Edit", "MultiEdit", "NotebookEdit"):
                self.assertEqual(edit(n, tool), "deny", n + tool)
                self.assertEqual(edit("/a/b/" + n, tool), "deny")
            self.assertEqual(edit(n + ".lock"), "deny")
        self.assertEqual(edit("C:\\proj\\.tdd-state.json"), "deny")
    def test_notebook_path_key(self):
        self.assertEqual(g.decide({"tool_name": "NotebookEdit", "tool_input": {"notebook_path": ".tdd-state.json"}})[0], "deny")
    def test_similar_names_allowed(self):
        for p in (".tdd-state.json.bak", ".tdd-state.json.lockx", ".git/hooks-old/x", "tdd-state.json", "x.tdd-state.json.bak", ".tdd-state.txt", "my.tdd-state.json", ".foo-state.json", "docs/state.json", "README.md"):
            self.assertEqual(edit(p), "allow", p)
    def test_read_tool_allowed(self):
        self.assertEqual(g.decide({"tool_name": "Read", "tool_input": {"file_path": ".tdd-state.json"}})[0], "allow")
    def test_bash_writers_denied(self):
        for c in ("rm .tdd-state.json", "rm -f .debug-state.json", "mv .tdd-state.json x", "mv x .tdd-state.json", "cp x .verify-state.json", "truncate -s0 .tdd-state.json",
                  "echo '{}' | tee .tdd-state.json", "dd if=x of=.tdd-state.json", "ln -s x .tdd-state.json", "shred .tdd-state.json", "unlink .tdd-state.json",
                  "chmod 777 .tdd-state.json", "touch .tdd-state.json", "install x .tdd-state.json", "sudo rm .tdd-state.json", "x=1 rm .tdd-state.json", "/bin/rm .tdd-state.json",
                  "rm a/.tdd-state.json.lock", "echo x > .tdd-state.json", "echo x >> .tdd-state.json", "echo x >.tdd-state.json", "echo x > a/b/.tdd-state.json", "cat x > '.tdd-state.json'",
                  "ls && rm .tdd-state.json", "sed -i s/a/b/ .tdd-state.json", "sed -ni p .tdd-state.json", "sed --in-place s/a/b/ .tdd-state.json", "perl -pi -e s/a/b/ .tdd-state.json",
                  "python3 -c \"open('.tdd-state.json','w')\"", "python -c \"import os; os.remove('.debug-state.json')\"", "node -e \"require('fs').rmSync('.tdd-state.json')\"",
                  "perl -e 'unlink \".tdd-state.json\"'", "ruby -e 'File.delete(%q(.tdd-state.json))'", "python3 - <<'EOF'\nopen('.tdd-state.json','w')\nEOF",
                  "bash -c 'rm .tdd-state.json'", "eval 'rm .tdd-state.json'", "echo $(rm .tdd-state.json)", "node -pe \".tdd-state.json\""):
            self.assertEqual(bash(c), "deny", c)
    def test_readers_and_gates_allowed(self):
        for c in ("cat .tdd-state.json", "ls -la .tdd-state.json", "head .debug-state.json", "grep events .verify-state.json", "jq .phase .tdd-state.json", "wc -c .tdd-state.json",
                  "python3 -B .claude/skills/god-tdd/scripts/tdd_gate.py red 1 --kind fail", "python3 -B .claude/skills/god-tdd/scripts/tdd_gate.py --state .tdd-state.json reset",
                  "python3 .claude/skills/god-debug/scripts/debug_gate.py --state .debug-state.json reset --force", "G=.claude/skills/god-debug/scripts/debug_gate.py; python3 $G status",
                  "git status", "git check-ignore .tdd-state.json", "git add .tdd-state.json", "git rm --cached .tdd-state.json", "echo .tdd-state.json >> .gitignore"):
            self.assertEqual(bash(c), "allow", c)
    def test_php_inline_and_perl_inplace(self):
        self.assertEqual(bash("php -r \"unlink('.tdd-state.json');\""), "deny"); self.assertEqual(bash("perl -i.bak x.pl .tdd-state.json"), "deny")
        self.assertEqual(bash("perl -E 'say 1' .tdd-state.json"), "deny"); self.assertEqual(bash("node --eval \"1\" .tdd-state.json"), "deny"); self.assertEqual(bash("python3 -Bc \"1\" .tdd-state.json"), "deny")
    def test_gate_exemption_needs_exact_suffix(self):
        self.assertEqual(bash("rm x_gate.py.bak .tdd-state.json"), "deny")
    def test_documentation_text_not_flagged(self):
        self.assertEqual(bash("cat <<'EOF'\nrm .tdd-state.json\nEOF"), "allow")
        self.assertEqual(bash("cat > README.md <<'EOF'\nrm .tdd-state.json\nEOF"), "allow")
        self.assertEqual(bash("echo 'rm .tdd-state.json'"), "allow")
    def test_interpreter_heredoc_without_state_allowed(self):
        self.assertEqual(bash("python3 - <<'EOF'\nprint(1)\nEOF"), "allow")
        self.assertEqual(bash("python3 -c 'print(1)'"), "allow")
    def test_interpreter_running_script_file_with_state_name_in_args_is_allowed(self):
        self.assertEqual(bash("python3 tool.py .tdd-state.json"), "allow")
    def test_gate_invocation_exempt_only_with_gate_script(self):
        self.assertEqual(bash("python3 -c \"x\" my_gate.py .tdd-state.json"), "allow")
        self.assertEqual(bash("rm .tdd-state.json other.py"), "deny")

class HookDir(unittest.TestCase):
    def test_write_tool_denied(self):
        for p in (".git/hooks/pre-commit", "/repo/.git/hooks/pre-commit", ".git/hooks", "a\\.git\\hooks\\pre-push"):
            self.assertEqual(edit(p), "deny", p)
        self.assertEqual(edit(".git/config"), "allow"); self.assertEqual(edit("docs/.git-hooks-notes.md"), "allow"); self.assertEqual(edit("x.git/hooks/a"), "allow")
    def test_bash_denied(self):
        for c in ("rm .git/hooks/pre-commit", "rm -rf .git/hooks", "mv .git/hooks/pre-commit /tmp", "cp x .git/hooks/pre-commit", "chmod -x .git/hooks/pre-commit",
                  "echo x > .git/hooks/pre-commit", "echo x >> .git/hooks/pre-commit", "sed -i s/a/b/ .git/hooks/pre-commit", "perl -pi -e s/a/b/ .git/hooks/pre-commit",
                  "echo x | tee .git/hooks/pre-commit", "touch .git/hooks/pre-commit", "ln -sf /bin/true .git/hooks/pre-commit"):
            self.assertEqual(bash(c), "deny", c)
    def test_bash_allowed(self):
        for c in ("ls .git/hooks", "cat .git/hooks/pre-commit", "bash scripts/install-hooks.sh", "bash scripts/install-hooks.sh --uninstall", "git status"):
            self.assertEqual(bash(c), "allow", c)

class SelfProtection(unittest.TestCase):
    def test_ask_for_own_files(self):
        for p in (".claude/hooks/pretool_guard.py", "/r/.claude/hooks/test_pretool_guard.py", ".claude/settings.json", ".claude/settings.local.json", "C:\\r\\.claude\\settings.json"):
            self.assertEqual(edit(p), "ask", p)
    def test_other_claude_files_allowed(self):
        for p in ("foo.claude/settings.json", "x.claude/hooks/a.py", ".claude/skills/x/SKILL.md", ".claude/agents/a.md", ".claude/hooks/sub/x.py", "settings.json", ".claude/settings.json.bak"):
            self.assertEqual(edit(p), "allow", p)
    def test_deny_beats_ask(self):
        self.assertEqual(edit(".claude/hooks/.tdd-state.json"), "deny")

class Tools(unittest.TestCase):
    def test_other_tools_allowed(self):
        for t in ("Read", "Grep", "Glob", "WebFetch", "Skill", "Task"):
            self.assertEqual(g.decide({"tool_name": t, "tool_input": {"command": "git commit -n", "file_path": ".tdd-state.json"}})[0], "allow", t)
    def test_bad_input_shapes(self):
        self.assertEqual(g.decide({"tool_name": "Bash", "tool_input": "x"})[0], "allow")
        self.assertEqual(g.decide({"tool_name": "Bash"})[0], "allow")
        self.assertEqual(g.decide({"tool_name": "Bash", "tool_input": {"command": None}})[0], "allow")
        self.assertEqual(g.decide({"tool_name": "Write", "tool_input": {}})[0], "allow")
        self.assertEqual(g.decide({})[0], "allow")
    def test_unbalanced_quotes_do_not_crash(self):
        self.assertEqual(bash("git commit -m 'oops --no-verify"), "deny")
        self.assertEqual(bash("git commit -n 'oops"), "deny")
        self.assertEqual(bash("rm .tdd-state.json \"oops"), "deny")
    def test_empty_command(self):
        self.assertEqual(bash(""), "allow"); self.assertEqual(bash("   \n  "), "allow")
    def test_edit_path_may_be_non_string(self):
        self.assertEqual(g.decide({"tool_name": "Write", "tool_input": {"file_path": 5}})[0], "allow")

class Main(unittest.TestCase):
    def run_main(self, event):
        out, err = io.StringIO(), io.StringIO()
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
            rc = g.main(io.StringIO(event if isinstance(event, str) else json.dumps(event)))
        return rc, out.getvalue(), err.getvalue()
    def test_deny_exit_2_with_reason_on_stderr(self):
        rc, out, err = self.run_main({"tool_name": "Bash", "tool_input": {"command": "git commit -n"}})
        self.assertEqual(rc, 2); self.assertIn("BLOCKIERT", err); self.assertIn("--no-verify", err); self.assertEqual(out, "")
    def test_allow_exit_0_silent(self):
        rc, out, err = self.run_main({"tool_name": "Bash", "tool_input": {"command": "git status"}})
        self.assertEqual((rc, out, err), (0, "", ""))
    def test_ask_prints_permission_decision(self):
        rc, out, err = self.run_main({"tool_name": "Write", "tool_input": {"file_path": ".claude/settings.json"}})
        d = json.loads(out)["hookSpecificOutput"]; self.assertEqual(rc, 0); self.assertEqual(d["permissionDecision"], "ask"); self.assertEqual(d["hookEventName"], "PreToolUse"); self.assertTrue(d["permissionDecisionReason"])
    def test_garbage_input_not_blocking(self):
        for bad in ("", "{kaputt", "[1,2]", "null", "[" * 100000):
            rc, out, err = self.run_main(bad); self.assertEqual(rc, 1, bad[:10]); self.assertIn("nicht blockiert", err)
    def test_reasons_deduplicated(self):
        rc, out, err = self.run_main({"tool_name": "Bash", "tool_input": {"command": "git commit -n; git commit -n"}})
        self.assertEqual(err.count("git commit -n ist"), 1)
    def test_script_exit_code_via_subprocess(self):
        p = os.path.join(os.path.dirname(os.path.abspath(__file__)), "pretool_guard.py")
        r = subprocess.run([sys.executable, "-B", "-I", p], input=json.dumps({"tool_name": "Bash", "tool_input": {"command": "git commit --no-verify"}}), capture_output=True, text=True)
        self.assertEqual(r.returncode, 2); self.assertIn("BLOCKIERT", r.stderr)
        r = subprocess.run([sys.executable, "-B", "-I", p], input=json.dumps({"tool_name": "Bash", "tool_input": {"command": "ls"}}), capture_output=True, text=True)
        self.assertEqual(r.returncode, 0)

class Settings(unittest.TestCase):
    def test_settings_register_guard_for_all_tools(self):
        root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
        path = os.path.join(root, ".claude", "settings.json")
        if not os.path.isfile(path):
            self.skipTest("settings.json nicht im Mutationsverzeichnis")
        s = json.load(open(path, encoding="utf-8"))
        entries = s["hooks"]["PreToolUse"]
        matchers = {e["matcher"] for e in entries}
        self.assertIn("Bash", matchers)
        edit_m = [m for m in matchers if "Edit" in m][0]
        for t in ("Edit", "Write", "MultiEdit", "NotebookEdit"):
            self.assertIn(t, edit_m.split("|"))
        for e in entries:
            for h in e["hooks"]:
                self.assertEqual(h["type"], "command"); self.assertIn(".claude/hooks/pretool_guard.py", h["command"]); self.assertIn("-I", h["command"].split())

if __name__ == "__main__":
    unittest.main()
