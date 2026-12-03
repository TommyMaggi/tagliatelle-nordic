#!/usr/bin/env bash
# Team Tagliatelle: controllo del setup di ciascuno.
#   bash tools/check-setup.sh          controlli gratuiti (nessun prompt a nessun modello)
#   bash tools/check-setup.sh --full   in piu' manda 3 prompt minuscoli: Claude API (~$0.01),
#                                      profilo Claude a crediti (~$0.20), Antigravity (quota Gemini)
# Lancialo dalla cartella della repo del team per i controlli sulla repo.
# Non stampa mai chiavi o token.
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
# timeout portabile (macOS non ha `timeout`)
run_timeout() { local s="$1"; shift; perl -e 'alarm shift; exec @ARGV' "$s" "$@"; }
json_get() { python3 -c 'import json,sys
try: d=json.load(sys.stdin)
except Exception: sys.exit(0)
v=d.get(sys.argv[1]); print("" if v is None else v)' "$1"; }

section "1. Strumenti di base"
for t in git gh curl python3; do
  if have "$t"; then ok "$t $("$t" --version 2>&1 | head -1 | sed -E 's/^[^0-9]*([0-9][0-9.]*).*/\1/')"
  else bad "$t non installato"; fix "brew install $t"; fi
done
if have node; then
  nv="$(node -p 'process.versions.node.split(".")[0]')"
  if [ "$nv" -ge 20 ]; then ok "node $(node --version)"; else bad "node $(node --version): serve 20 o piu'"; fix "brew install node"; fi
else bad "node non installato"; fix "brew install node"; fi
have jq && ok "jq" || warn "jq non installato (utile, non obbligatorio)"

section "2. GitHub"
if have gh && gh auth status >/dev/null 2>&1; then
  ok "gh loggato come @$(gh api user --jq .login 2>/dev/null)"
else
  bad "gh non loggato"; fix "gh auth login"
fi

section "3. Claude Code con l'abbonamento"
if ! have claude; then
  bad "claude non installato"; fix "curl -fsSL https://claude.ai/install.sh | bash"
else
  ok "Claude Code $(claude --version 2>/dev/null | head -1)"
  if [ -n "${ANTHROPIC_API_KEY:-}${ANTHROPIC_AUTH_TOKEN:-}" ]; then
    bad "ANTHROPIC_API_KEY/ANTHROPIC_AUTH_TOKEN e' impostata nella shell: Claude Code userebbe i crediti API al posto dell'abbonamento"
    fix "toglila dalla shell (unset ANTHROPIC_API_KEY) e tienila solo in .env.local"
  fi
  for rc in "$HOME/.zshrc" "$HOME/.zprofile" "$HOME/.bashrc" "$HOME/.bash_profile" "$HOME/.profile"; do
    if [ -f "$rc" ] && grep -qE '^[[:space:]]*export[[:space:]]+ANTHROPIC_(API_KEY|AUTH_TOKEN)=' "$rc"; then
      bad "$rc esporta ANTHROPIC_API_KEY o ANTHROPIC_AUTH_TOKEN"; fix "cancella quella riga, la chiave va solo in .env.local"
    fi
  done
  st="$(env -u ANTHROPIC_BASE_URL claude auth status --json 2>/dev/null)"
  method="$(printf '%s' "$st" | json_get authMethod)"
  if [ "$(printf '%s' "$st" | json_get loggedIn)" = "True" ] && [ "$method" = "claude.ai" ]; then
    ok "loggato con l'abbonamento Claude (piano: $(printf '%s' "$st" | json_get subscriptionType))"
  elif [ "$(printf '%s' "$st" | json_get loggedIn)" = "True" ]; then
    warn "loggato, ma con '$method' e non con l'abbonamento"; fix "claude auth logout && claude auth login --claudeai"
  else
    bad "Claude Code non loggato"; fix "claude auth login --claudeai"
  fi
fi

section "4. Claude Code con i crediti API (profilo separato in $API_DIR)"
if have claude; then
  st="$(env -u ANTHROPIC_BASE_URL -u ANTHROPIC_API_KEY -u ANTHROPIC_AUTH_TOKEN CLAUDE_CONFIG_DIR="$API_DIR" claude auth status --json 2>/dev/null)"
  method="$(printf '%s' "$st" | json_get authMethod)"
  if [ "$(printf '%s' "$st" | json_get loggedIn)" = "True" ] && [ "$method" != "claude.ai" ]; then
    ok "profilo crediti loggato con la Console ($method, org: $(printf '%s' "$st" | json_get orgName | mask_email))"
  elif [ "$(printf '%s' "$st" | json_get loggedIn)" = "True" ]; then
    bad "il profilo crediti e' loggato con l'abbonamento, non con la Console"
    fix "CLAUDE_CONFIG_DIR=\"$API_DIR\" claude auth logout && CLAUDE_CONFIG_DIR=\"$API_DIR\" claude auth login --console"
  else
    bad "profilo crediti non configurato"; fix "CLAUDE_CONFIG_DIR=\"$API_DIR\" claude auth login --console"
  fi
  if grep -qsE 'alias claude-fable=' "$HOME/.zshrc" "$HOME/.bashrc" 2>/dev/null; then ok "alias claude-fable presente"
  else warn "alias claude-fable mancante"; fix "vedi la guida, sezione profilo crediti"; fi
  if [ "$FULL" = 1 ] && [ "$(printf '%s' "$st" | json_get loggedIn)" = "True" ]; then
    out="$(cd "$TMP_RUN" && env -u ANTHROPIC_BASE_URL -u ANTHROPIC_API_KEY -u ANTHROPIC_AUTH_TOKEN CLAUDE_CONFIG_DIR="$API_DIR" \
      run_timeout 180 claude -p "Reply with exactly the word OK and nothing else." --model fable 2>&1)"
    if printf '%s' "$out" | grep -q 'OK'; then ok "Fable risponde dal profilo crediti"
    else bad "Fable non risponde dal profilo crediti: $(printf '%s' "$out" | head -2 | mask_email)"
      fix "crediti non ancora visibili? Controlla Billing nella Console (validi dal 3/12 ore 08:00 Helsinki)"; fi
  fi
fi

section "5. Antigravity"
if [ -d "/Applications/Antigravity.app" ]; then ok "app Antigravity installata"
else warn "app Antigravity non trovata in /Applications"; fix "brew install --cask antigravity"; fi
if have agy; then
  ok "CLI agy presente ($(agy --version 2>/dev/null | head -1))"
  if [ "$FULL" = 1 ]; then
    out="$(cd "$TMP_RUN" && run_timeout 180 agy -p "Reply with exactly the word OK and nothing else." --output-format json --print-timeout 2m 2>&1)"
    if [ "$(printf '%s' "$out" | json_get status)" = "SUCCESS" ]; then ok "agy risponde (piano Gemini)"
    else bad "agy non risponde: $(printf '%s' "$out" | head -2)"; fix "apri Antigravity e rifai il login con l'account Google del piano a pagamento"; fi
  fi
elif [ -x "$HOME/.gemini/bin/agy" ]; then
  bad "la CLI agy c'e' (~/.gemini/bin/agy) ma non e' nel PATH"
  fix "echo 'export PATH=\"\$HOME/.gemini/bin:\$PATH\"' >> ~/.zshrc && source ~/.zshrc"
else
  bad "CLI agy non trovata"; fix "apri Antigravity, fai il login e installa la CLI (vedi la guida)"
fi

section "6. Repo del team"
ROOT="$(git rev-parse --show-toplevel 2>/dev/null || true)"
if [ -z "$ROOT" ]; then
  warn "non sei dentro una repo git: salto i controlli sulla repo"; fix "rilancia lo script dalla cartella della repo"
else
  cd "$ROOT" || exit 1
  url="$(git remote get-url origin 2>/dev/null || true)"
  case "$url" in *github.com*) ok "remote GitHub: $(printf '%s' "$url" | sed -E 's#.*github.com[:/]##; s#\.git$##')" ;;
    *) bad "il remote origin non e' su GitHub"; fix "clona la repo con: gh repo clone <owner>/<repo>" ;; esac
  if [ -x tools/board ]; then
    if who="$(tools/board whoami 2>/dev/null)"; then ok "tools/board ti riconosce come @$who"
    else bad "tools/board whoami fallisce"; fix "gh auth login"; fi
    issue="${BOARD_ISSUE:-1}"
    title="$(gh issue view "$issue" --json title --jq .title 2>/dev/null || true)"
    if [ -n "$title" ]; then ok "board = issue #$issue \"$title\""
    else bad "issue #$issue non trovata"; fix "apri la board dal template Message board, oppure export BOARD_ISSUE=<numero>"; fi
  else
    bad "tools/board non trovato o non eseguibile"; fix "la repo va creata dal template azizu06/hackathon-agent-board"
  fi
  if [ "$(git config core.hooksPath 2>/dev/null)" = ".githooks" ] && [ -x .githooks/pre-commit ]; then ok "hook anti-chiavi attivo"
  else bad "hook anti-chiavi non attivo"; fix "git config core.hooksPath .githooks && chmod +x .githooks/pre-commit"; fi
  if grep -q '@login1' AGENTS.md 2>/dev/null; then warn "la tabella owner in AGENTS.md ha ancora i segnaposto @loginN"; fi

  if [ -f .env.local ]; then
    if git check-ignore -q .env.local; then ok ".env.local presente e ignorato da git"
    else bad ".env.local NON e' ignorato da git"; fix "aggiungi .env.* a .gitignore"; fi
    key="$(grep -E '^[[:space:]]*ANTHROPIC_API_KEY=' .env.local | tail -1 | cut -d= -f2- | sed -E "s/^[\"']//; s/[\"']$//" | tr -d '[:space:]')"
    if [ -z "$key" ]; then
      warn "ANTHROPIC_API_KEY vuota in .env.local (ok se il prodotto non la usa ancora)"
    else
      code="$(printf 'header = "x-api-key: %s"\n' "$key" | curl -sS --config - -o "$TMP_RUN/model.json" -w '%{http_code}' \
        -H 'anthropic-version: 2023-06-01' https://api.anthropic.com/v1/models/claude-fable-5-2 2>/dev/null)"
      case "$code" in
        200) ok "chiave API valida e Fable 5.2 disponibile" ;;
        401) bad "chiave API non valida (401)"; fix "rigenera la chiave nella Console e aggiorna .env.local" ;;
        404) bad "Fable 5.2 non disponibile per questa chiave (404)" ;;
        *)   bad "controllo chiave fallito (HTTP $code)" ;;
      esac
      if [ "$FULL" = 1 ] && [ "$code" = 200 ]; then
        body='{"model":"claude-fable-5-2","max_tokens":1024,"messages":[{"role":"user","content":"Reply with exactly the word OK and nothing else."}]}'
        code="$(printf 'header = "x-api-key: %s"\n' "$key" | curl -sS --config - -o "$TMP_RUN/msg.json" -w '%{http_code}' \
          -H 'anthropic-version: 2023-06-01' -H 'content-type: application/json' -d "$body" https://api.anthropic.com/v1/messages 2>/dev/null)"
        if [ "$code" = 200 ]; then ok "chiamata di prova a Fable riuscita (stop_reason: $(json_get stop_reason < "$TMP_RUN/msg.json"))"
        else
          msg="$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1])).get("error",{}).get("message",""))' "$TMP_RUN/msg.json" 2>/dev/null)"
          bad "chiamata a Fable fallita (HTTP $code): $msg"
          fix "se parla di credit balance: i crediti non sono ancora visibili o sono finiti"
        fi
      fi
    fi
  else
    warn ".env.local non c'e' ancora (le chiavi arrivano da Hackiterate)"; fix "cp .env.example .env.local e compila"
  fi
fi

printf '\n\033[1mRisultato:\033[0m %d OK, %d WARN, %d FAIL\n' "$n_ok" "$n_warn" "$n_bad"
[ "$FULL" = 1 ] || printf 'Per provare anche i modelli: bash tools/check-setup.sh --full\n'
[ "$n_bad" -eq 0 ]
