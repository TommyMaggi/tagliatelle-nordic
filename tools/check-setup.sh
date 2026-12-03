#!/usr/bin/env bash
# Team Tagliatelle: setup check for each teammate.
#   bash tools/check-setup.sh          free checks (no prompt sent to any model)
#   bash tools/check-setup.sh --full   also sends 3 tiny prompts: Claude API (~$0.01),
#                                      Claude credits profile (~$0.20), Antigravity (Gemini quota)
# Run it from the team repo folder for the repo checks.
# It never prints keys or tokens.
set -u

FULL=0
[ "${1:-}" = "--full" ] && FULL=1
API_DIR="${CLAUDE_API_CONFIG_DIR:-$HOME/.claude-api}"
TMP_RUN="$(mktemp -d)"
trap 'rm -rf "$TMP_RUN"' EXIT

n_ok=0; n_warn=0; n_bad=0
ok()   { printf '  \033[32mOK\033[0m    %s\n' "$*"; n_ok=$((n_ok+1)); }
warn() { printf '  \033[33mWARN\033[0m  %s\n' "$*"; n_warn=$((n_warn+1)); }
bad()  { printf '  \033[31mFAIL\033[0m  %s\n' "$*"; n_bad=$((n_bad+1)); }
fix()  { printf '        -> %s\n' "$*"; }
section() { printf '\n\033[1m%s\033[0m\n' "$*"; }
have() { command -v "$1" >/dev/null 2>&1; }
mask_email() { sed -E 's/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+/<email>/g'; }
# portable timeout (macOS has no `timeout`)
run_timeout() { local s="$1"; shift; perl -e 'alarm shift; exec @ARGV' "$s" "$@"; }
json_get() { python3 -c 'import json,sys
try: d=json.load(sys.stdin)
except Exception: sys.exit(0)
v=d.get(sys.argv[1]); print("" if v is None else v)' "$1"; }

section "1. Basic tools"
for t in git gh curl python3; do
  if have "$t"; then ok "$t $("$t" --version 2>&1 | head -1 | sed -E 's/^[^0-9]*([0-9][0-9.]*).*/\1/')"
  else bad "$t is not installed"; fix "brew install $t"; fi
done
if have node; then
  nv="$(node -p 'process.versions.node.split(".")[0]')"
  if [ "$nv" -ge 20 ]; then ok "node $(node --version)"; else bad "node $(node --version): need 20 or newer"; fix "brew install node"; fi
else bad "node is not installed"; fix "brew install node"; fi
have jq && ok "jq" || warn "jq is not installed (useful, not required)"

section "2. GitHub"
if have gh && gh auth status >/dev/null 2>&1; then
  ok "gh logged in as @$(gh api user --jq .login 2>/dev/null)"
else
  bad "gh is not logged in"; fix "gh auth login"
fi

section "3. Claude Code with the subscription"
if ! have claude; then
  bad "claude is not installed"; fix "curl -fsSL https://claude.ai/install.sh | bash"
else
  ok "Claude Code $(claude --version 2>/dev/null | head -1)"
  if [ -n "${ANTHROPIC_API_KEY:-}${ANTHROPIC_AUTH_TOKEN:-}" ]; then
    bad "ANTHROPIC_API_KEY/ANTHROPIC_AUTH_TOKEN is set in the shell: Claude Code would use API credits instead of the subscription"
    fix "remove it from the shell (unset ANTHROPIC_API_KEY) and keep it only in .env.local"
  fi
  for rc in "$HOME/.zshrc" "$HOME/.zprofile" "$HOME/.bashrc" "$HOME/.bash_profile" "$HOME/.profile"; do
    if [ -f "$rc" ] && grep -qE '^[[:space:]]*export[[:space:]]+ANTHROPIC_(API_KEY|AUTH_TOKEN)=' "$rc"; then
      bad "$rc exports ANTHROPIC_API_KEY or ANTHROPIC_AUTH_TOKEN"; fix "delete that line, the key belongs only in .env.local"
    fi
  done
  st="$(env -u ANTHROPIC_BASE_URL claude auth status --json 2>/dev/null)"
  method="$(printf '%s' "$st" | json_get authMethod)"
  if [ "$(printf '%s' "$st" | json_get loggedIn)" = "True" ] && [ "$method" = "claude.ai" ]; then
    ok "logged in with the Claude subscription (plan: $(printf '%s' "$st" | json_get subscriptionType))"
  elif [ "$(printf '%s' "$st" | json_get loggedIn)" = "True" ]; then
    warn "logged in, but with '$method' and not with the subscription"; fix "claude auth logout && claude auth login --claudeai"
  else
    bad "Claude Code is not logged in"; fix "claude auth login --claudeai"
  fi
fi

section "4. Claude Code with API credits (separate profile in $API_DIR)"
if have claude; then
  st="$(env -u ANTHROPIC_BASE_URL -u ANTHROPIC_API_KEY -u ANTHROPIC_AUTH_TOKEN CLAUDE_CONFIG_DIR="$API_DIR" claude auth status --json 2>/dev/null)"
  method="$(printf '%s' "$st" | json_get authMethod)"
  if [ "$(printf '%s' "$st" | json_get loggedIn)" = "True" ] && [ "$method" != "claude.ai" ]; then
    ok "credits profile logged in with the Console ($method, org: $(printf '%s' "$st" | json_get orgName | mask_email))"
  elif [ "$(printf '%s' "$st" | json_get loggedIn)" = "True" ]; then
    bad "the credits profile is logged in with the subscription, not with the Console"
    fix "CLAUDE_CONFIG_DIR=\"$API_DIR\" claude auth logout && CLAUDE_CONFIG_DIR=\"$API_DIR\" claude auth login --console"
  else
    bad "credits profile is not set up"; fix "CLAUDE_CONFIG_DIR=\"$API_DIR\" claude auth login --console"
  fi
  if grep -qsE 'alias claude-fable=' "$HOME/.zshrc" "$HOME/.bashrc" 2>/dev/null; then ok "alias claude-fable present"
  else warn "alias claude-fable missing"; fix "see the guide, credits profile section"; fi
  if [ "$FULL" = 1 ] && [ "$(printf '%s' "$st" | json_get loggedIn)" = "True" ]; then
    out="$(cd "$TMP_RUN" && env -u ANTHROPIC_BASE_URL -u ANTHROPIC_API_KEY -u ANTHROPIC_AUTH_TOKEN CLAUDE_CONFIG_DIR="$API_DIR" \
      run_timeout 180 claude -p "Reply with exactly the word OK and nothing else." --model fable 2>&1)"
    if printf '%s' "$out" | grep -q 'OK'; then ok "Fable responds from the credits profile"
    else bad "Fable does not respond from the credits profile: $(printf '%s' "$out" | head -2 | mask_email)"
      fix "credits not visible yet? Check Billing in the Console (valid from 3 Dec at 08:00 Helsinki time)"; fi
  fi
fi

section "5. Antigravity"
if [ -d "/Applications/Antigravity.app" ]; then ok "Antigravity app installed"
else warn "Antigravity app not found in /Applications"; fix "brew install --cask antigravity"; fi
if have agy; then
  ok "agy CLI present ($(agy --version 2>/dev/null | head -1))"
  if [ "$FULL" = 1 ]; then
    out="$(cd "$TMP_RUN" && run_timeout 180 agy -p "Reply with exactly the word OK and nothing else." --output-format json --print-timeout 2m 2>&1)"
    if [ "$(printf '%s' "$out" | json_get status)" = "SUCCESS" ]; then ok "agy responds (Gemini plan)"
    else bad "agy does not respond: $(printf '%s' "$out" | head -2)"; fix "open Antigravity and log in again with the Google account of the paid plan"; fi
  fi
elif [ -x "$HOME/.gemini/bin/agy" ]; then
  bad "the agy CLI exists (~/.gemini/bin/agy) but is not in the PATH"
  fix "echo 'export PATH=\"\$HOME/.gemini/bin:\$PATH\"' >> ~/.zshrc && source ~/.zshrc"
else
  bad "agy CLI not found"; fix "open Antigravity, log in and install the CLI (see the guide)"
fi

section "6. Team repo"
ROOT="$(git rev-parse --show-toplevel 2>/dev/null || true)"
if [ -z "$ROOT" ]; then
  warn "you are not inside a git repo: skipping the repo checks"; fix "run the script again from the repo folder"
else
  cd "$ROOT" || exit 1
  url="$(git remote get-url origin 2>/dev/null || true)"
  case "$url" in *github.com*) ok "GitHub remote: $(printf '%s' "$url" | sed -E 's#.*github.com[:/]##; s#\.git$##')" ;;
    *) bad "the origin remote is not on GitHub"; fix "clone the repo with: gh repo clone <owner>/<repo>" ;; esac
  if [ -x tools/board ]; then
    if who="$(tools/board whoami 2>/dev/null)"; then ok "tools/board recognizes you as @$who"
    else bad "tools/board whoami fails"; fix "gh auth login"; fi
    issue="${BOARD_ISSUE:-1}"
    title="$(gh issue view "$issue" --json title --jq .title 2>/dev/null || true)"
    if [ -n "$title" ]; then ok "board = issue #$issue \"$title\""
    else bad "issue #$issue not found"; fix "open the board from the Message board template, or export BOARD_ISSUE=<number>"; fi
  else
    bad "tools/board not found or not executable"; fix "the repo must be created from the template azizu06/hackathon-agent-board"
  fi
  if [ "$(git config core.hooksPath 2>/dev/null)" = ".githooks" ] && [ -x .githooks/pre-commit ]; then ok "key-leak hook active"
  else bad "key-leak hook not active"; fix "git config core.hooksPath .githooks && chmod +x .githooks/pre-commit"; fi
  if grep -q '@login1' AGENTS.md 2>/dev/null; then warn "the owner table in AGENTS.md still has the @loginN placeholders"; fi

  if [ -f .env.local ]; then
    if git check-ignore -q .env.local; then ok ".env.local present and ignored by git"
    else bad ".env.local is NOT ignored by git"; fix "add .env.* to .gitignore"; fi
    key="$(grep -E '^[[:space:]]*ANTHROPIC_API_KEY=' .env.local | tail -1 | cut -d= -f2- | sed -E "s/^[\"']//; s/[\"']$//" | tr -d '[:space:]')"
    if [ -z "$key" ]; then
      warn "ANTHROPIC_API_KEY is empty in .env.local (fine if the product does not use it yet)"
    else
      code="$(printf 'header = "x-api-key: %s"\n' "$key" | curl -sS --config - -o "$TMP_RUN/model.json" -w '%{http_code}' \
        -H 'anthropic-version: 2023-06-01' https://api.anthropic.com/v1/models/claude-fable-5-2 2>/dev/null)"
      case "$code" in
        200) ok "API key valid and Fable 5.2 available" ;;
        401) bad "API key not valid (401)"; fix "regenerate the key in the Console and update .env.local" ;;
        404) bad "Fable 5.2 not available for this key (404)" ;;
        *)   bad "key check failed (HTTP $code)" ;;
      esac
      if [ "$FULL" = 1 ] && [ "$code" = 200 ]; then
        body='{"model":"claude-fable-5-2","max_tokens":1024,"messages":[{"role":"user","content":"Reply with exactly the word OK and nothing else."}]}'
        code="$(printf 'header = "x-api-key: %s"\n' "$key" | curl -sS --config - -o "$TMP_RUN/msg.json" -w '%{http_code}' \
          -H 'anthropic-version: 2023-06-01' -H 'content-type: application/json' -d "$body" https://api.anthropic.com/v1/messages 2>/dev/null)"
        if [ "$code" = 200 ]; then ok "test call to Fable succeeded (stop_reason: $(json_get stop_reason < "$TMP_RUN/msg.json"))"
        else
          msg="$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1])).get("error",{}).get("message",""))' "$TMP_RUN/msg.json" 2>/dev/null)"
          bad "call to Fable failed (HTTP $code): $msg"
          fix "if it mentions credit balance: the credits are not visible yet or have run out"
        fi
      fi
    fi
  else
    warn ".env.local does not exist yet (the keys come from Hackiterate)"; fix "cp .env.example .env.local and fill it in"
  fi
fi

printf '\n\033[1mResult:\033[0m %d OK, %d WARN, %d FAIL\n' "$n_ok" "$n_warn" "$n_bad"
[ "$FULL" = 1 ] || printf 'To also test the models: bash tools/check-setup.sh --full\n'
[ "$n_bad" -eq 0 ]
