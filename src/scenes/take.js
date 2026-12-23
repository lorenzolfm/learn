// Moving a value out from behind a &mut, and what has to stay in its place.
import { mix, clamp, part, ease } from "./kit.js";

export default {
  label: "Taking a String out from behind a mutable reference",
  off: (s) => (s.shown === 1 || s.shown === 2 ? [4] : []),
  steps: [
    { at: [3], say: "<code>a</code> owns the <code>String</code>. <code>r</code> can change it, but it’s only borrowing." },
    { at: [], say: "Say <code>let taken = *r;</code> was allowed. The three fields move out, and <code>a</code> is left <b class=\"tint-bad\">uninitialized</b>.", takes: 1.4 },
    { at: [], say: "But the move happened through <code>r</code>, and whoever owns <code>a</code> still counts on finding a <code>String</code> there. At the closing brace both would free the same buffer." },
    { at: [4], say: "<code>mem::take</code> moves the value out too, but puts an empty <code>String</code> in its place.", takes: 1.4 },
    { at: [5], say: "Now each variable holds a valid <code>String</code>, and each can be dropped once. An empty one never allocated, so it has nothing to free." },
  ],
  draw(pen, s) {
    const d = pen.desk({ rows: 7, tallHeap: 0.22, maxRow: 54, aside: 44 });
    const { stack: a, heap: b } = d;
    const f = pen.field(b, { rows: d.side ? 5 : 2, cols: 7, max: 66 });
    pen.strip(d.strip.x, d.strip.y, d.strip.w, d.strip.h, ["stack", "heap"], { fans: [
      { of: "stack", x: a.x - 6, y: a.y, h: a.h }, ...(d.side ? [] : [{ of: "heap", x: b.x - 6, y: f.y, h: f.h }]),
    ] });
    const head = pen.head(a.row);
    const top = (i) => a.y + head + i * a.row;
    const mid = (i) => top(i + 0.5);
    const move = s.on(1);
    const hole = move * (1 - s.on(3, 0.3, 0.9));
    const fill = s.on(3, 0.3, 0.9);
    const bad = s.during(2, 3);
    const size = clamp(a.row * 0.5, 11, 24);
    pen.text("main", a.x, a.y + head * 0.45, { size: clamp(a.row * 0.5, 13, 21), tone: "stack" });
    ["ptr", "len", "cap"].forEach((k, i) => {
      const p = ease(clamp(move * 1.45 - i * 0.2));
      const v = i ? (fill > 0.5 ? "0" : hole > 0.5 ? "?" : "5") : fill > 0.5 ? "no buffer" : "";
      pen.cell(a.x, top(i), a.w, a.row + 1, { own: 1 - hole, key: `a.${k}`, text: v, size, dash: true, ghost: 0.7 });
      const landed = p > 0.96;
      pen.cell(a.x, top(4 + i), a.w, a.row + 1, { own: part(p, 0.9, 1), key: a.w < 320 ? `t.${k}` : `taken.${k}`, text: landed ? (i ? "5" : "") : "?", size });
      if (p > 0 && p < 1) pen.cell(a.x + Math.sin(Math.PI * p) * 14, mix(top(i), top(4 + i), p), a.w, a.row, { key: `a.${k}`, text: i ? "5" : "", size });
    });
    pen.cell(a.x, top(3), a.w, a.row + 1, { key: "r", size });
    pen.box(a.x - 4, top(0) - 4, a.w + 8, a.row * 3 + 9, { stroke: pen.tone("fg", 1, "bad", hole), wide: 3 });
    const base = d.side ? 14 : 0;
    const q = f.at(base);
    [..."hello"].forEach((l, i) => {
      const c = f.at(base + i);
      pen.cell(c.x, c.y, f.a + 1, f.a + 1, { of: "heap", text: l, size: f.a * 0.5 });
    });
    pen.box(q.x - 5, q.y - 5, f.a * 5 + 11, f.a + 11, { stroke: pen.tone("bad"), wide: 4, alpha: bad });
    const edge = a.x + a.w;
    pen.arrow({ x: edge - 24, y: mid(3) }, { x: edge + 7, y: mid(1.3) }, { bend: 34 });
    const old = Math.max(1 - move, bad * 0.5);
    const now = part(move, 0.7, 1);
    if (d.side) {
      pen.arrow({ x: edge - 24, y: mid(0) }, { x: q.x - 8, y: q.y + f.a * 0.3 }, { alpha: old, dash: move > 0.5, other: "bad", p: move });
      pen.arrow({ x: edge - 24, y: mid(4) }, { x: q.x - 8, y: q.y + f.a * 0.7 }, { grow: now });
    } else {
      pen.arrow({ x: a.x + a.w * 0.68, y: mid(0) }, { x: q.x + f.a * 3.5, y: q.y - 7 }, { pull: [0.9, 0.2], alpha: old, dash: move > 0.5, other: "bad", p: move });
      pen.arrow({ x: a.x + a.w * 0.5, y: mid(4) }, { x: q.x + f.a * 1.5, y: q.y - 7 }, { pull: [0.9, 0.2], grow: now });
    }
  },
};
