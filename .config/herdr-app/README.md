# herdr

Run `bash ~/dotfiles/scripts/herdr-setup.sh` after edits. Setup copies the mods,
layout and themes because Herdr requires local imports and doesn't hot-reload
symlinked mods. It merges keys and programs, expanding `$HOME` in these templates.
Keep live state and `~/.cache/herdr-matrix` out of Git: they can contain transcript
paths, prompt excerpts and tool arguments.

## Agent matrix: [claude, codex] x [personal, work]

- **Identity** comes from the agent process env (`ps eww <pid>`): `CLAUDE_CONFIG_DIR`, `CODEX_HOME`.
  `~/.claude`/`~/.codex` = PERSONAL (green), `*-work` = WORK (blue), anything else = UNKNOWN (amber).
  Works for sessions started any way, no wrappers needed.
- **Layout `matrix`** (clone of `main`): pane header `quadrant-header` (colored band + `CLAUDE · WORK` chip
  + 10-box context strip), sidebar `agent-matrix` (four launchers, Needs you, spaces tree with agents as children; replaces the built-in `spaces` block), `context-boxes`.
  Window title = focused agent's quadrant.
- **Needs you** lists blocked agents and unseen completions across spaces. Click an item to focus its pane and clear a completion from the list.
- `agent-matrix` is the data producer: runs `tools/herdr-matrix` every 4s, publishes `shared("matrix")`.

## Hotkeys (HYPER = held Esc via Karabiner = cmd-ctrl-alt-shift)

| Key | Action |
|---|---|
| ✦U / ✦I | new tab: Claude personal / Claude work |
| ✦J / ✦K | new tab: Codex personal / Codex work |
| ✦M | toggle context boxes |
| ✦O | toggle agent matrix |
| ✦L | switch to `matrix` layout |
| ✦T / ✦Y | next / previous theme (same lightness; toast shows the name) |
| ✦[ / ✦] | prev / next agent (tree order, folded spaces skipped) |

Grid mirrors the 2x2: rows = agent, columns = profile. ALT was skipped: Swedish-Pro Option types
`@ [ ] { } | $`. Hammerspoon owns ✦R D A N H.

## Context boxes

10x10 dot grid, 1 dot = 1% of the window, filled in transcript order, colored by kind
(system/harness, prompts, replies+calls, tool results).

- Total: last reported usage in the transcript (Claude: input + cache read + cache write + output;
  Codex: `last_token_usage`). Exact as of the last turn.
- Split: chars/4 per item, images flat 1600, scaled so the dynamic part sums to the total.
  Base (system prompt + tools) = first turn's usage minus what preceded it. Estimate.
- Window: Claude is 1M. Codex reports `model_context_window` per session (varies by model); 272k fallback before the first turn.
- Transcript match: `agent.transcript` label from the SessionStart hook (`tools/herdr-agent-label`,
  wired in both profiles' settings.json in dotfiles-private); else newest file for cwd after process start (marked "guess").
  Codex is always guessed (cwd + start time).
- Compaction resets the grid (`compact_boundary` / `compacted`).

## Ideas not built
- Tab bar dots per quadrant (needs a `tabs` clone).
- Autocompact threshold line on the grid.
