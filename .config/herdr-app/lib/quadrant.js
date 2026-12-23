// Shared by agent-matrix, quadrant-header and context-boxes (copied into each mod folder).
// One place for the [claude, codex] x [personal, work] palette, names and launch argv.

import { home } from "herdr";
const HOME = home();

// Numbers and counts in every mod. Everything else is the layout's ui_font (Inter).
export const MONO = "Iosevka";

export const PROFILES = {
  personal: { word: "PERSONAL", color: "#5fb85a", ink: "#0d1a0c" },
  work: { word: "WORK", color: "#4c8dff", ink: "#08142b" },
};
export const UNKNOWN = { word: "UNKNOWN", color: "#e5a50a", ink: "#231800" };

export const KINDS = {
  claude: { word: "CLAUDE", color: "#d97757" },
  codex: { word: "CODEX", color: "#a98bf5" },
};

// Row-major 2x2, the same grid as the hyper keys: u i / j k.
export const QUADRANTS = [
  { kind: "claude", profile: "personal", key: "U", argv: ["claude"] },
  { kind: "claude", profile: "work", key: "I", argv: ["env", `CLAUDE_CONFIG_DIR=${HOME}/.claude-work`, "claude"] },
  { kind: "codex", profile: "personal", key: "J", argv: ["codex", "--no-daemon"] },
  { kind: "codex", profile: "work", key: "K", argv: ["env", `CODEX_HOME=${HOME}/.codex-work`, "codex", "--no-daemon"] },
];

// Context cell kinds written by tools/herdr-matrix.
export function cellColors(t) {
  return {
    s: t.dim,
    u: t.ansi3,
    a: t.ansi6,
    t: t.ansi5,
  };
}
export const CELL_WORDS = { s: "system", u: "prompts", a: "replies+calls", t: "tool results" };

export function profileOf(info) {
  return (info && PROFILES[info.profile]) || UNKNOWN;
}
export function kindOf(info, app) {
  const k = info?.kind || (app?.includes("claude") ? "claude" : app?.includes("codex") ? "codex" : null);
  return KINDS[k] || { word: (app || "AGENT").toUpperCase(), color: "#888888" };
}

export function matrix(shared) {
  return shared("matrix") || {};
}

export function tok(n) {
  if (n == null) return "–";
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(n % 1_000_000 ? 1 : 0) + "M";
  if (n >= 1000) return Math.round(n / 1000) + "k";
  return String(n);
}

export function pct(info) {
  if (!info?.window || info.total == null) return null;
  return Math.round((info.total / info.window) * 100);
}
