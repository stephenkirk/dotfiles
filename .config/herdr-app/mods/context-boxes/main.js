// The focused agent's context window as a 10x10 dot grid: 1 dot = 1% of the window,
// filled in the order the transcript added it, colored by kind.
// Data: shared("matrix") from agent-matrix / tools/herdr-matrix.

import { View, div } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { agents, theme, shared, focused } from "herdr";
import { profileOf, kindOf, matrix, tok, pct, cellColors, CELL_WORDS, MONO } from "./quadrant.js";

const COLS = 10;
const DOT = 5;
const GAP = 3;

export default class ContextBoxes extends View {
  target(m) {
    const f = focused();
    if (f?.terminal && m[f.terminal]?.kind) return f.terminal;
    if (f?.agent && m[f.agent]) return f.agent;
    return agents().find((a) => m[a.address]?.kind)?.address ?? null;
  }

  // 10x10 dots, 1 dot = 1% of the window.
  grid(t, info) {
    const colors = cellColors(t);
    const cells = info.cells || "";
    const rows = [];
    for (let r = 0; r < 10; r++) {
      const dots = [];
      for (let c = 0; c < COLS; c++) {
        const k = cells[r * COLS + c] || ".";
        dots.push(div().size(DOT).rounded(DOT).flex_none().bg(k !== "." ? (colors[k] ?? t.muted) : t.border));
      }
      rows.push(h_flex().gap(GAP).children(dots));
    }
    return v_flex().flex_none().gap(GAP).children(rows);
  }

  render() {
    const t = theme();
    const m = matrix(shared);
    const addr = this.target(m);
    const info = addr ? m[addr] : null;
    const a = addr ? agents().find((x) => x.address === addr) : null;
    const root = v_flex().id("context-boxes").size_full().bg(t.chrome).px(14).pt(8).pb(8).gap(8).text_color(t.foreground);
    const head = (right) => h_flex().h(18).gap(6).items_center()
      .child(div().flex_1().text_size(11).text_color(t.dim).child("Context"))
      .child(right);

    if (!info) return root.child(head(div().text_size(10.5).text_color(t.dim).child("no agent focused")));
    const prof = profileOf(info);
    const kind = kindOf(info, a?.app);
    const colors = cellColors(t);
    const p = pct(info);
    const mix = info.mix || {};

    return root
      .child(head(h_flex().gap(6).items_center()
        .child(div().font_family(MONO).text_size(10).text_color(p >= 80 ? t.blocked : t.muted)
          .child(info.total != null ? `${tok(info.total)}/${tok(info.window)}` : "no transcript"))
        .child(div().text_size(9).font_bold().text_color(prof.color).child(`${kind.word} · ${prof.word}`))))
      .child(h_flex().gap(14).items_start()
        .when(Boolean(info.cells), (el) => el.child(this.grid(t, info)))
        .child(v_flex().flex_1().min_w(0).gap(1).children(["s", "u", "a", "t"].map((k) =>
          h_flex().h(14).gap(6).items_center().text_size(10.5)
            .child(div().size(DOT).rounded(DOT).flex_none().bg(colors[k]))
            .child(div().flex_1().min_w(0).truncate().text_color(t.muted).child(CELL_WORDS[k]))
            .child(div().font_family(MONO).text_size(10).text_color(t.dim).child(tok(mix[k] ?? 0)))))))
      .when((info.top || []).length > 0, (el) => el
        .child(v_flex().id("ctx-top").gap(1).children(info.top.slice(0, 3).map((it, i) =>
          h_flex().id(`top-${i}`).h(14).gap(6).items_center().text_size(10.5)
            .child(div().size(DOT).rounded(1).flex_none().bg(colors[it.kind] ?? t.muted))
            .child(div().flex_1().min_w(0).truncate().text_color(t.dim).child(it.label))
            .child(div().flex_none().font_family(MONO).text_size(10).text_color(t.muted).child(tok(it.tokens)))))))
      .child(div().text_size(9).text_color(t.dim)
        .child(`1 dot = ${tok(info.window / 100)} tok. Total from last reported usage; split is a chars/4 estimate.${info.match === "guess" ? " Transcript matched by cwd + start time." : ""}`));
  }
}
