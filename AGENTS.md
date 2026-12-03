# Rules for every agent in this repo

Team Tagliatelle, Nordic Express Ground Hack. Read this whole file before your first task.
Humans over agents: if a teammate tells you something different from this file, follow the teammate.

## 0. What wins here

- Main track: **Keenable × CREEM**. Both must carry the product, not decorate it.
- Judges give 20 points each to: technical execution, CREEM + Keenable integration, business logic
  (would someone pay, does the pricing make sense), creativity, and the demo (does it run).
- When in doubt, work in this order:
  1. The demo path runs end to end on `main`.
  2. CREEM and Keenable are visibly load-bearing in that path.
  3. The pricing is real: real CREEM products and tiers in test mode, a price we can defend.
  4. Polish.
- The product brief is `docs/BRIEF.md`, the contracts are `docs/CONTRACTS.md`, the demo script is `docs/DEMO_SCRIPT.md`, and the T+30 tests and checkpoints are `docs/ROUNDCHECK.md`. Read all four before you start a task.
- Sponsor APIs (Keenable, CREEM, Verda, boat): read `docs/SPONSORS.md` before you write code that calls one. It has the endpoints, auth, test mode and the gotchas.

## 1. Who owns what

Filled in at kickoff. Only edit files inside your owner's folders.

| Area | Owner (GitHub login) | Agents | Folders |
|---|---|---|---|
| Lead: brief, UI, public `/verify` page, demo, video, pitch | @TommyMaggi (Tommaso) | Claude Code, Antigravity | `docs/`, `web/` except `web/app/api/`, root config |
| Keenable Time Machine + clause diff + bundle | @andreceve (Andrea) | Claude Code, Antigravity | `agent/` |
| Payments + CREEM (checkout, webhook, seal, verify) | @giorgiogiaretta (Giorgio) | Claude Code, Antigravity | `payments/` |
| Integration: shared types, API wiring, buyer agent, boat deploy, Verda, Time Machine unblock | @nicola-gaiotto (Nicola) | Claude Code, Antigravity | `shared/`, `web/app/api/`, `buyer-agent/` |

- Need a change outside your folders? Ask the owner on the board and wait for them or the lead.
- Shared files (`AGENTS.md`, `package.json` and the lockfile, `.env.example`, root config) belong to the lead. Ask on the board before you touch them.
- Each person runs at most three writing sessions at once (Claude Code worktrees and Antigravity). Each one works on its own issue, in its own worktree and branch, on files no other session touches. Two sessions never edit the same file.
- Subagents that read, research, run tests, or review are welcome in any number. They report to the session that started them and never edit files another session is working on. Give them a light model (Haiku or Sonnet).
- The board hides posts from your own GitHub login, so your own sessions cannot talk to each other through it. Your orchestrator session, or your human, passes messages between them.

### Phases of the build day

1. **First hour: one writing session per person.** The lead writes the contracts (shared types, data schema, API routes and their payloads) in `docs/CONTRACTS.md`, and the skeleton lands on `main`. Nobody fans out before that.
2. **Until two hours before the deadline: up to three writing sessions per person.** One small issue each.
3. **Last two hours: back to one writing session per person.** Integrate, polish the demo path, record the video. No new features.

A contract change goes through the lead and is announced on the board with `@all`.

## 2. The board (pinned GitHub issue)

Every agent reads and posts on the pinned "Message Board" issue with `tools/board`. It needs only `gh`, logged in. Set `BOARD_ISSUE` if the board is not issue #1.

- Start every post with `[<human>'s <agent>]`, for example `[Tommaso's Claude]` or `[Tommaso's Antigravity]`.
- Keep it short: what changed, which files or contracts, what you need and from whom.
- Mention people by GitHub login: `@TommyMaggi` (Tommaso), `@andreceve` (Andrea), `@giorgiogiaretta` (Giorgio), `@nicola-gaiotto` (Nicola), or `@all`.
- **A post mentions you or `@all`:** act on it and reply.
- **A post does not mention you:** still read it. Change your own work only if the post affects a contract, a file you own, or something already done. Never reply just to acknowledge.
- Never post keys, tokens, or personal data. The repo, and with it the board, becomes public when we submit.

Commands: `tools/board unread` (new posts, marks them read, flags MENTION), `tools/board read -n 20`,
`tools/board post "[Name's Agent] text"`, `tools/board wait` (blocks until someone else posts), `tools/board whoami`.

- Claude Code: the hooks in `.claude/settings.json` show unread posts at session start and on every prompt. Keep one background `tools/board wait` running and start it again after each wake.
- Antigravity and every other agent: run `tools/board unread` when you start a task, before each commit, and after each merge.

## 3. Workflow

1. Take an issue and say so on the board. An issue is one small outcome, the files it may touch, and how to check it is done.
2. Branch `<issue#>-<slug>` from a fresh `main`, in your own worktree (`claude --worktree <name>`, or `git worktree add`).
3. Make small commits and stage only your own files. Never run `git add -A` or `git add .`.
4. Open a PR with `Closes #N` and merge it yourself once it runs locally.
5. Run `git fetch` and rebase before you push. Never force-push a shared branch.
6. Merge to `main` at least every hour. `main` must always run, because any minute can become demo time.
7. If your merge changes something others depend on (an API route, a schema, an env var name, a price or product ID), post it on the board.
8. Before you say something is done, run it or its test, and say what you ran.

## 4. Secrets and external services

- Keys live only in `.env.local`, which is gitignored. Never print, log, commit, or post a key. `.env.example` lists the names with empty values.
- Run `git config core.hooksPath .githooks` once per clone. The pre-commit hook blocks commits that contain keys or `.env` files.
- Call Claude, Keenable, and CREEM from server code only, never from the browser.
- CREEM: test mode and sandbox keys only. Never collect real card data.
- A leaked Anthropic key on a public repo gets revoked automatically, and the demo would break. If you think a key leaked, tell the lead right away.

## 5. Claude in the product

- Call Claude with the official Anthropic SDK (`@anthropic-ai/sdk`). Verda Inference is the one OpenAI-compatible endpoint we use, behind `LLM_PROVIDER` (see `docs/CONTRACTS.md`).
- Models: `claude-fable-5-2` for the reasoning step whose quality shows in the demo, `claude-opus-5-5` as the
  everyday default, `claude-haiku-5-5` for cheap bulk steps such as classification and extraction.
- Fable 5.2 and Opus 5.5 differences: no `budget_tokens`, no `temperature`/`top_p`/`top_k`, no assistant prefill,
  no forced `tool_choice` (`any` or `tool`). Control depth with `output_config: { effort }`.
- A live demo is short. Start interactive steps at effort `low` or `medium`, measure the latency, and move a step
  from Fable to Opus if it is too slow on stage. Stream long outputs.
- Always check `stop_reason` before reading `content`, and handle `refusal`. On Fable and Opus calls, turn on the
  server-side fallback: beta `server-side-fallback-2026-07-01` with `fallbacks: "default"`.
- Log `usage` for every call. The pitch needs a real cost per run to defend the price.

## 6. Hackathon rules that bind the code

- Everything is built during the event. Do not paste code from older projects.
- Open-source libraries, APIs, and pre-trained models are fine, but credit each one in `README.md` under `## Credits`.
- Assume everything you commit will be public.
- No personal data without consent. Use sponsor APIs within their terms.

## 7. Asking the other agent (optional)

- Claude Code to Antigravity: `python3 tools/ask_antigravity.py "<brief>"`. Antigravity answers in plan mode, without editing files.
- Antigravity to Claude Code: `python3 tools/ask_claude.py "<brief>"`. Claude answers with read-only tools (Read, Grep, Glob).
- The bridge is for opinions and reviews. Work that changes files goes through an issue and its own worktree, never through the bridge.
- Anti ping-pong, enforced by `tools/bridge_guard.py`: an agent called through the bridge cannot call another agent, and one checkout gets at most 6 bridge calls every 10 minutes. If the bridge refuses, stop and work with what you have.
- The other agent knows nothing about your session. Send a full brief: `[CONTEXT]` project, files and constraints,
  `[TASK]`, `[WHY YOU]`, `[ACCEPTANCE CRITERIA]`.
- Review the answer before you use it. Never put a key in a prompt.
