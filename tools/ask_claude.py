"""Ask Claude Code (claude -p) one question and print its answer.

Usage: python3 tools/ask_claude.py "[CONTEXT] ... [TASK] ... [WHY YOU] ... [ACCEPTANCE CRITERIA] ..." [claude flags]
Claude starts read-only (tools Read, Grep, Glob) on Sonnet. Extra claude flags go after the prompt,
e.g. --model opus. Anti ping-pong rules: tools/bridge_guard.py.
Anthropic API-key variables are removed so the call uses your Claude subscription, not the API credits.
"""
import os
import shutil
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bridge_guard  # noqa: E402

if len(sys.argv) < 2 or not sys.argv[1].strip():
    sys.exit(__doc__)

claude = shutil.which("claude.cmd") or shutil.which("claude")
if not claude:
    sys.exit("claude not found on PATH. Install Claude Code and log in first.")

env, prompt = bridge_guard.check("Claude Code", sys.argv[1])
for var in ("ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN",
            "CLAUDE_CODE_USE_BEDROCK", "CLAUDE_CODE_USE_VERTEX"):
    env.pop(var, None)

extra = sys.argv[2:]
if "--model" not in extra:
    extra = ["--model", "sonnet", *extra]
if "--tools" not in extra:
    extra = ["--tools", "Read,Grep,Glob", *extra]

try:
    proc = subprocess.run(
        [claude, "-p", prompt, *extra],
        env=env, stdin=subprocess.DEVNULL, timeout=600,
        capture_output=True, text=True, encoding="utf-8", errors="replace",
    )
except subprocess.TimeoutExpired:
    sys.exit("Claude Code did not answer within 10 minutes.")

print(proc.stdout)
if proc.returncode:
    sys.exit(proc.stderr or proc.returncode)
