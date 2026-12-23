// Pane header that names the agent's quadrant: [claude|codex] x [personal|work].
// Clone of the shipped `pane` header plus a colored band, a KIND · PROFILE chip and a
// 10-box context strip. Data: shared("matrix"), produced by agent-matrix via tools/herdr-matrix.
// Props from the app: { pane, terminal }.

import { View, div, svg, image } from "gpui-kit";
import { h_flex } from "gpui-base";
import { panes, props, run, theme, home, layout, shared } from "herdr";
import { profileOf, kindOf, matrix, pct, cellColors, MONO } from "./quadrant.js";

function paneFrame(node) {
  if (!node || node.hidden) return null;
  if (node.content?.tab && node.content.pane) return node.content.pane;
  let children = node.children ?? [];
  if (node.type === "stack") {
    const visible = children.filter((c) => !c.hidden);
    children = [visible.find((c) => c.id === node.active) ?? visible[0]];
  }
  for (const child of children) {
    const f = paneFrame(child);
    if (f) return f;
  }
  return null;
}

function icon(p, size, color) {
  if (!p?.icon) return null;
  return p.tint ? svg(p.icon).size(size).flex_none().text_color(color) : image(p.icon).w(size).h(size).flex_none();
}

function folder(cwd) {
  if (!cwd) return "";
  const h = home();
  return cwd === h ? "~" : cwd.startsWith(h + "/") ? "~" + cwd.slice(h.length) : cwd;
}

export default class QuadrantHeader extends View {
  init() { this.hovered = false; }

  me() { return panes().find((p) => p.pane === props()?.pane); }

  button(t, id, ic, command, args) {
    return div().id(id).p(3).rounded(4).text_color(t.dim)
      .hover((s) => s.bg(t.hover).text_color(t.foreground))
      .on_click((_e, cx) => { cx.stop_propagation(); run(command, args); })
      .child(svg(`mods/pane/${ic}.svg`).size(14));
  }

  strip(t, info) {
    // 10 boxes, one per 10% of the window, colored by the dominant kind in that tenth.
    const colors = cellColors(t);
    const cells = info?.cells || "";
    const boxes = [];
    for (let i = 0; i < 10; i++) {
      const chunk = cells.slice(i * 10, i * 10 + 10).replace(/\./g, "");
      const filled = chunk.length >= 4;
      const k = filled ? [...chunk].sort((a, b) => chunk.split(b).length - chunk.split(a).length)[0] : null;
      boxes.push(div().w(6).h(10).rounded(1.5).flex_none()
        .when(filled, (el) => el.bg(colors[k] ?? t.muted))
        .when(!filled, (el) => el.border(1).border_color(t.border)));
    }
    return h_flex().gap(1.5).flex_none().items_center().children(boxes);
  }

  render() {
    const t = theme();
    const p = this.me();
    if (!p) return div();
    const pane = p.pane;
    const isAgent = Boolean(p.status) || Boolean(p.program?.agent);
    const info = p.terminal ? matrix(shared)[p.terminal] : null;
    const prof = profileOf(info);
    const kind = kindOf(info, p.app);
    const name = p.name || ((p.program?.agent || p.program?.shell) && p.program.name) || p.title || p.program?.name || "shell";
    const title = isAgent && p.title && p.title !== name ? p.title : name;
    const st = p.status;
    const bottom = paneFrame(layout())?.header?.position === "bottom";
    const percent = pct(info);

    return h_flex()
      .id(`qh-${pane}`)
      .size_full()
      .pr(10)
      .gap(8)
      .items_center()
      .bg(isAgent ? prof.color + "24" : t.background)
      .when(bottom, (el) => el.border_t(1))
      .when(!bottom, (el) => el.border_b(1))
      .border_color(isAgent ? prof.color + "88" : t.border)
      .text_size(12)
      .on_hover((hovered, cx) => { this.hovered = hovered; cx.notify(); })
      .on_click(() => run("pane.focus", { pane }))
      // Left stripe: profile color, full height.
      .child(div().w(isAgent ? 5 : 0).h_full().flex_none().bg(prof.color))
      .when(!isAgent, (el) => el.child(div().w(5)))
      .when(Boolean(icon(p.program, 14, t.dim)), (el) => el.child(icon(p.program, 14, t.dim)))
      .when(isAgent, (el) => el.child(
        h_flex().flex_none().h(18).px(6).gap(5).items_center().rounded(4).bg(prof.color)
          .text_size(10.5).font_bold().text_color(prof.ink)
          .child(kind.word).child("·").child(prof.word)))
      .child(div().flex_none().truncate().max_w(280).font_medium().text_color(t.foreground).child(title))
      .child(div().flex_1().truncate().text_color(t.dim).child(folder(p.cwd)))
      .when(isAgent && info?.cells, (el) => el
        .child(this.strip(t, info))
        .child(div().flex_none().w(30).font_family(MONO).text_size(10.5).text_color(t.muted).child(percent == null ? "" : `${percent}%`)))
      .when(st === "working", (el) => el.child(svg("mods/workspace-chrome/spinner.svg").size(12).flex_none().text_color(t.working).spin(900)))
      .when(st === "blocked", (el) => el.child(div().flex_none().px(6).h(18).flex().items_center().rounded(5).bg(t.blocked + "26").text_size(10.5).font_semibold().text_color(t.blocked).child("Needs you")))
      .when(st === "done", (el) => el.child(div().size(7).flex_none().rounded(4).bg(t.done)))
      .when(this.hovered, (el) => el
        .child(this.button(t, `qh-r-${pane}`, "split-right", "pane.split", { direction: "right", pane }))
        .child(this.button(t, `qh-d-${pane}`, "split-down", "pane.split", { direction: "down", pane }))
        .child(this.button(t, `qh-z-${pane}`, p.zoomed ? "unzoom" : "zoom", "pane.zoom", { pane }))
        .child(this.button(t, `qh-x-${pane}`, "close", "pane.close", { pane })));
  }
}
