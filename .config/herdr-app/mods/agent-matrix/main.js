// Launchers for each harness and account, an inbox across spaces, and a tree of spaces
// with their agents as children (replaces the built-in spaces block in this layout).
// Also the data producer: runs tools/herdr-matrix and publishes shared("matrix"),
// which quadrant-header and context-boxes read. Sets the window title to the focused
// agent's quadrant.

import { View, div, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { agents, spaces, theme, run, shared, setShared, exec, checking, focused, setAgentOrder, setWindowTitle, openOverlay, themes, nextCommand, notify, home } from "herdr";
import { PROFILES, KINDS, QUADRANTS, profileOf, kindOf, matrix, pct, MONO } from "./quadrant.js";

const HELPER = `${home()}/dotfiles/tools/herdr-matrix`;
const ATTENTION = { blocked: { label: "Blocked", priority: 2 }, done: { label: "Done", priority: 1 } };
// Space avatar colors, as the built-in spaces mod stores and draws them (shared("space.colors")).
const PALETTE = ["ansi6", "ansi3", "ansi4", "ansi5", "ansi2", "ansi1"];
const MARK = { ansi6: "#22a99a", ansi3: "#e3814f", ansi4: "#5b8def", ansi5: "#8b7cf6", ansi2: "#3fae6a", ansi1: "#d9649a" };
const FOLD_KEY = "agent-matrix.folded";

export default class AgentMatrix extends View {
  init(_props, cx) {
    this.last = "";
    this.title_ = null;
    try { this.folded = new Set(JSON.parse(localStorage.getItem(FOLD_KEY) ?? "[]")); } catch { this.folded = new Set(); }
    if (checking()) return;
    this.refresh(cx);
    cx.timer.every(4000, (cx) => this.refresh(cx));
    // keys.json: ✦T / ✦Y -> "agent-matrix.theme-next" / "theme-prev".
    cx.spawn(async (cx) => {
      for (;;) {
        const c = await nextCommand();
        if (c === "theme-next") this.cycleTheme(1);
        if (c === "theme-prev") this.cycleTheme(-1);
        cx.notify();
      }
    });
  }

  // Steps through the themes of the current lightness. theme() has no name, so the current
  // one is found by its colors; layout `colors` overrides can make that miss (then: first).
  cycleTheme(step) {
    const t = theme();
    const all = themes();
    const same = (x) => ["background", "foreground", "chrome", "ansi1", "ansi4"].every((k) => x.colors[k] === t[k]);
    const cur = all.find(same);
    const light = cur ? cur.light : all.find((x) => x.colors.background === t.background)?.light ?? false;
    const ring = all.filter((x) => x.light === light);
    const i = cur ? ring.findIndex((x) => x.name === cur.name) : -1;
    const next = ring[(i + step + ring.length) % ring.length];
    if (!next) return;
    run("app.theme", { name: next.name });
    notify({ title: `Theme: ${next.name}`, body: `${(i + step + ring.length) % ring.length + 1} / ${ring.length}`, timeout: 1500 });
  }

  refresh(cx) {
    if (this.busy) return;
    this.busy = true;
    cx.spawn(async (cx) => {
      try {
        const r = await exec(HELPER, [], { timeout: 15000 });
        const out = (r.stdout || "").trim();
        if (out && out !== this.last) {
          this.last = out;
          setShared("matrix", JSON.parse(out));
        }
      } catch (e) {
        console.log("herdr-matrix failed", String(e));
      }
      this.busy = false;
      cx.notify();
    });
  }

  tile(t, q, count) {
    // One-line chip: tint = profile, word = agent kind, count of this space's agents.
    const prof = PROFILES[q.profile];
    const kind = KINDS[q.kind];
    return h_flex()
      .id(`tile-${q.kind}-${q.profile}`)
      .flex_1().min_w(0).h(22).px(6).gap(4).items_center().rounded(4)
      .bg(prof.color + (count ? "2a" : "10"))
      .border(1).border_color(prof.color + (count ? "90" : "30"))
      .hover((s) => s.bg(prof.color + "40"))
      .tooltip(`New ${kind.word} · ${prof.word} tab (✦${q.key})`)
      .on_click(() => run("tab.new", { argv: q.argv }))
      .child(div().flex_1().min_w(0).truncate().text_size(9.5).font_bold().text_color(kind.color).child(kind.word))
      .child(div().flex_none().font_family(MONO).text_size(10).text_color(count ? t.foreground : t.dim).child(String(count)));
  }

  statusEl(t, status) {
    if (status === "working") return svg("mods/workspace-chrome/spinner.svg").size(9).flex_none().text_color(t.working).spin(900);
    const c = { blocked: t.blocked, done: t.done, idle: t.idle }[status] ?? t.unknown;
    return div().size(6).flex_none().rounded(3)
      .when(status === "idle", (el) => el.border(1).border_color(c))
      .when(status !== "idle", (el) => el.bg(c));
  }

  heading(t, label, count, action = null) {
    return h_flex().h(20).px(6).mt(6).gap(6).items_center().flex_none()
      .child(div().flex_1().text_size(11).text_color(t.dim).child(label))
      .child(div().font_family(MONO).text_size(10).text_color(t.dim).child(String(count)))
      .when(Boolean(action), (el) => el.child(action));
  }

  // Colors new spaces the way the built-in spaces mod would, since it no longer runs here.
  spaceColors(sp) {
    const stored = shared("space.colors") ?? {};
    const ids = new Set(sp.map((s) => s.id));
    const kept = Object.fromEntries(Object.entries(stored).filter(([id]) => ids.has(id)));
    let changed = Object.keys(kept).length !== Object.keys(stored).length;
    for (const s of sp) {
      if (kept[s.id] || s.name === "~") continue;
      const uses = (c) => Object.values(kept).filter((v) => v === c).length;
      kept[s.id] = PALETTE.reduce((best, c) => (uses(c) < uses(best) ? c : best));
      changed = true;
    }
    if (changed) setShared("space.colors", kept);
    return kept;
  }

  toggle(id, cx) {
    this.folded.has(id) ? this.folded.delete(id) : this.folded.add(id);
    try { localStorage.setItem(FOLD_KEY, JSON.stringify([...this.folded])); } catch {}
    cx.notify();
  }

  title(a) {
    return a.pane_name || (a.title && a.title !== a.program?.name ? a.title : a.tab_name || a.address);
  }

  spaceRow(t, s, items, color) {
    const fill = color?.startsWith("#") ? color : (MARK[color] ?? t[color] ?? MARK.ansi6);
    const folded = this.folded.has(s.id);
    const branch = s.branch && s.branch !== "main" && s.branch !== "master" && s.branch !== s.name ? s.branch : null;
    return h_flex()
      .id(`am-space-${s.id}`)
      .h(24).px(6).gap(7).items_center().rounded(4).flex_none()
      .when(s.active, (el) => el.bg(t.selected))
      .when(!s.active, (el) => el.hover((st) => st.bg(t.hover)))
      .on_click(() => run("space.select", { id: s.id }))
      .on_mouse_down("right", () => openOverlay({ mod: "menu", kind: "popup", width: 200, height: 260, props: { tab: "space", target: { id: s.id } } }))
      .child(div().size(8).flex_none().rounded(2).bg(fill))
      .child(div().flex_initial().min_w(40).truncate().text_size(12.5)
        .text_color(s.active || items.length ? t.foreground : t.muted).child(s.name))
      .child(h_flex().flex_1().min_w(0).gap(6).justify_end().items_center()
        .when(Boolean(branch), (el) => el.child(div().min_w(0).truncate().text_size(10.5).text_color(t.dim).child(branch)))
        // Folded: the space's most urgent status stands in for its hidden agents.
        .when(folded && Boolean(s.status), (el) => el.child(this.statusEl(t, s.status)))
        .when(items.length > 0, (el) => el.child(h_flex().id(`am-fold-${s.id}`).flex_none().gap(2).px(2).items_center().rounded(3)
          .text_color(t.dim).hover((st) => st.text_color(t.foreground))
          .on_click((_e, cx) => { cx.stop_propagation(); this.toggle(s.id, cx); })
          .child(div().font_family(MONO).text_size(10).child(String(items.length)))
          .child(svg(`mods/workspace-chrome/chevron-${folded ? "right" : "down"}.svg`).size(9)))));
  }

  // A tree leaf. Left rule = profile color, square = agent kind, then title, context %, status.
  agentRow(t, a, info, shown) {
    const p = pct(info);
    const profile = profileOf(info);
    const kind = kindOf(info, a.app);
    const title = this.title(a);
    return h_flex()
      .id(`am-agent-${a.address}`)
      .h(22).ml(9).pl(10).pr(6).gap(6).items_center().flex_none().relative()
      .rounded_r(4)
      .when(shown, (el) => el.bg(t.selected))
      .hover((st) => st.bg(t.hover))
      .tooltip(`${title} · ${kind.word} · ${profile.word}${p != null ? ` · ${p}% context` : ""}`)
      .on_click(() => run("pane.focus", { pane: a.pane }))
      .child(div().absolute().left(0).top(3).bottom(3).w(2).rounded(1).bg(profile.color + "b0"))
      .child(div().size(5).flex_none().rounded(1).bg(kind.color))
      .child(div().flex_1().min_w(0).truncate().text_size(12).text_color(shown ? t.foreground : t.muted).child(title))
      .when(p != null, (el) => el.child(div().flex_none().font_family(MONO).text_size(10)
        .text_color(p >= 80 ? t.blocked : t.dim).child(`${p}`)))
      .child(h_flex().w(9).flex_none().justify_center().child(this.statusEl(t, a.status)));
  }

  // Inbox line: status, title, space.
  inboxRow(t, a, info) {
    const title = this.title(a);
    return h_flex()
      .id(`am-attention-${a.address}`)
      .h(22).px(6).gap(7).items_center().rounded(4).flex_none()
      .hover((st) => st.bg(t.hover))
      .tooltip(`${ATTENTION[a.status].label} · ${a.space_name} / ${title} · ${kindOf(info, a.app).word} · ${profileOf(info).word}`)
      // Focusing a completed pane acknowledges it through Herdr's own attention state.
      .on_click(() => run("pane.focus", { pane: a.pane }))
      .child(h_flex().w(8).flex_none().justify_center().child(this.statusEl(t, a.status)))
      .child(div().flex_1().min_w(0).truncate().text_size(12).text_color(t.foreground).child(title))
      .child(div().flex_none().max_w(90).truncate().text_size(10.5).text_color(t.dim).child(a.space_name));
  }

  render() {
    const t = theme();
    const m = matrix(shared);
    const list = agents();
    const current = focused();
    const shown = current?.agent;
    const sp = spaces();
    const colors = this.spaceColors(sp);
    const local = list.filter((a) => a.space === current?.space);
    const bySpace = new Map(sp.map((s) => [s.id, []]));
    for (const a of list) bySpace.get(a.space)?.push(a);
    // Herdr reports "done" only for completions that still need to be seen.
    const attention = list.filter((a) => ATTENTION[a.status]).sort((a, b) =>
      ATTENTION[b.status].priority - ATTENTION[a.status].priority || b.seq - a.seq);
    // agent.next/prev walk the tree as drawn, skipping folded spaces' agents.
    setAgentOrder(sp.flatMap((s) => (this.folded.has(s.id) ? [] : bySpace.get(s.id))).map((a) => a.address));

    // Window title follows the focused agent's quadrant.
    const fa = list.find((a) => a.address === shown);
    if (fa) {
      const info = m[fa.address];
      const title = `${kindOf(info, fa.app).word} · ${profileOf(info).word} — ${fa.title || fa.space_name}`;
      if (title !== this.title_) { this.title_ = title; setWindowTitle(title); }
    }

    const count = (q) => local.filter((a) => {
      const info = m[a.address];
      return info?.profile === q.profile && kindOf(info, a.app) === KINDS[q.kind];
    }).length;
    const add = div().id("am-space-new").size(16).flex_none().flex().items_center().justify_center()
      .rounded(3).text_color(t.dim).hover((st) => st.bg(t.hover).text_color(t.foreground))
      .tooltip("New space").on_click(() => run("space.new")).child(svg("mods/workspace-chrome/plus.svg").size(10));
    return v_flex()
      .id("agent-matrix")
      .size_full().bg(t.chrome).px(8).pt(6).pb(6).gap(2).text_color(t.foreground)
      // Order: claude personal, codex personal | claude work, codex work — profile reads left to right.
      .child(h_flex().gap(3).flex_none()
        .children([QUADRANTS[0], QUADRANTS[2], QUADRANTS[1], QUADRANTS[3]].map((q) => this.tile(t, q, count(q)))))
      .child(v_flex().id("am-list").flex_1().min_h(0).overflow_y_scrollbar()
        .when(attention.length > 0, (el) => el
          .child(this.heading(t, "Needs you", attention.length))
          .children(attention.map((a) => this.inboxRow(t, a, m[a.address]))))
        .child(this.heading(t, "Spaces", sp.length, add))
        .children(sp.flatMap((s) => {
          const items = bySpace.get(s.id);
          const head = this.spaceRow(t, s, items, colors[s.id]);
          if (!items.length || this.folded.has(s.id)) return [head];
          return [head, ...items.map((a) => this.agentRow(t, a, m[a.address], a.address === shown))];
        })));
  }
}
