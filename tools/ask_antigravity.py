"""Ask Antigravity (agy CLI) one question and print its answer.

Usage: python3 tools/ask_antigravity.py "[CONTEXT] ... [TASK] ... [WHY YOU] ... [ACCEPTANCE CRITERIA] ..." [agy flags]
Antigravity starts in plan mode (no edits). Extra agy flags go after the prompt,
e.g. --model "<name>" or --conversation <id>. Anti ping-pong rules: tools/bridge_guard.py.
Google API-key variables are removed so the call uses your Gemini plan, not API billing.
"""
import json
import os
import shutil
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bridge_guard  # noqa: E402

if len(sys.argv) < 2 or not sys.argv[1].strip():
    sys.exit(__doc__)

agy = shutil.which("agy") or next(
    (p for p in [os.path.expanduser("~/.gemini/bin/agy")] if os.access(p, os.X_OK)), None)
if not agy:
    sys.exit("agy not found on PATH. Install the Antigravity CLI and log in first.")

env, prompt = bridge_guard.check("Antigravity", sys.argv[1])
for var in ("GEMINI_API_KEY", "GOOGLE_API_KEY",
            "GOOGLE_GENAI_USE_VERTEXAI", "GOOGLE_GENAI_USE_ENTERPRISE"):
    env.pop(var, None)

extra = sys.argv[2:]
if "--mode" not in extra:
    extra = ["--mode", "plan", *extra]

try:
    proc = subprocess.run(
        [agy, "-p", prompt, "--output-format", "json", "--print-timeout", "5m", *extra],
        env=env, stdin=subprocess.DEVNULL, timeout=330,
        capture_output=True, text=True, encoding="utf-8", errors="replace",
    )
except subprocess.TimeoutExpired:
    sys.exit("Antigravity did not answer within 5 minutes.")

try:
    data = json.loads(proc.stdout)
except json.JSONDecodeError:
    sys.exit(proc.stderr or proc.stdout or "No output from agy")

if data.get("status") != "SUCCESS":
    sys.exit(data.get("error") or proc.stderr or "agy did not succeed")

print(data.get("response", ""))
print(f"[conversation_id={data.get('conversation_id')}]", file=sys.stderr)
