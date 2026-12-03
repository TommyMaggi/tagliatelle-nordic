"""Anti ping-pong guard shared by tools/ask_claude.py and tools/ask_antigravity.py.

1. One hop only: an agent that was called through a bridge cannot call another agent.
   The bridge passes AGENT_BRIDGE_DEPTH=1 to the agent it calls, and refuses when it is already set.
2. Rate cap: at most AGENT_BRIDGE_MAX_CALLS calls (default 6) every 10 minutes in this checkout,
   counted in .board/bridge.log (gitignored).
3. The called agent gets a note saying it was called by another agent and must not call anyone.
The bridge scripts also start the called agent read-only unless the caller asks otherwise.
"""
import json
import os
import subprocess
import sys
import time

WINDOW_SECONDS = 600


def _log_path():
    try:
        root = subprocess.run(["git", "rev-parse", "--show-toplevel"],
                              capture_output=True, text=True, check=True).stdout.strip()
    except (OSError, subprocess.CalledProcessError):
        root = os.getcwd()
    folder = os.path.join(root, ".board")
    os.makedirs(folder, exist_ok=True)
    return os.path.join(folder, "bridge.log")


def check(target, prompt):
    """Exit if this call would start a ping-pong. Return (env, prompt) for the called agent."""
    try:
        depth = int(os.environ.get("AGENT_BRIDGE_DEPTH") or 0)
    except ValueError:
        depth = 1
    if depth >= 1:
        sys.exit(f"Anti ping-pong: you were called by another agent through a bridge, "
                 f"so you cannot call {target}. Answer with what you have.")

    try:
        max_calls = int(os.environ.get("AGENT_BRIDGE_MAX_CALLS") or 6)
    except ValueError:
        max_calls = 6
    path = _log_path()
    now = time.time()
    recent = 0
    try:
        with open(path, encoding="utf-8") as log:
            for line in log:
                try:
                    if now - float(json.loads(line)["t"]) < WINDOW_SECONDS:
                        recent += 1
                except (ValueError, KeyError, TypeError):
                    continue
    except FileNotFoundError:
        pass
    if recent >= max_calls:
        sys.exit(f"Anti ping-pong: {recent} bridge calls in the last 10 minutes (limit {max_calls}). "
                 f"Stop, work with the answers you already have, or ask your human.")
    with open(path, "a", encoding="utf-8") as log:
        log.write(json.dumps({"t": now, "to": target}) + "\n")

    env = os.environ.copy()
    env["AGENT_BRIDGE_DEPTH"] = str(depth + 1)
    note = ("[Sent to you by another coding agent through a bridge script. Answer directly. "
            "Do not call any other agent and do not run tools/ask_claude.py or tools/ask_antigravity.py.]\n\n")
    return env, note + prompt
