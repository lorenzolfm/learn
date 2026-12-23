// A move copies three fields and leaves the bytes alone.
import { mix, clamp, part, ease } from "./kit.js";

export default {
  label: "What moving a String does in memory",
  values: { huge: 0 },
  enter(s, i) { if (i < 5) { s.wish.huge = 0; s.freshen(); } },
  steps: [
    { say: "<code>s</code> is three fields on the <b class=\"tint-stack\">stack</b>. The five letters are on the <b class=\"tint-heap\">heap</b>." },
    { say: "<code>let t = s;</code> copies the three fields, bit for bit. The letters don’t go anywhere.", takes: 1.5 },
    { say: "Two variables, one buffer. If both of them were owners, what would happen at the closing brace?", ask: { options: ["It’s freed once", "It’s freed twice"], right: 1 } },
    { say: "<code>t</code> frees it, then <code>s</code> frees it again: a <b class=\"tint-bad\">double free</b>.", takes: 1.4 },
    { say: "So Rust lets only one of them be the owner. The bits of <code>s</code> are still in the frame, but the compiler treats it as uninitialized: no reading it, no dropping it." },
    { say: "The move copied 24 bytes, and that’s all it ever copies, however long the string is.",
      play: [{ label: "Make it 5 GB", pressed: (s) => !!s.wish.huge, run: (s) => { s.wish.huge = s.wish.huge ? 0 : 1; } }] },
  ],
  draw(pen, s) {
    const d = pen.desk({ rows: 6, tallHeap: 0.27, maxRow: 58 });
    const { stack: a, heap: b } = d;
    const f = pen.field(b, { rows: d.side ? 5 : 2, cols: 7, max: 72 });
    const head = pen.head(a.row);
    pen.strip(d.strip.x, d.strip.y, d.strip.w, d.strip.h, ["stack", "heap"], { fans: [
      { of: "stack", x: a.x - 6, y: a.y, h: a.h }, ...(d.side ? [] : [{ of: "heap", x: b.x - 6, y: f.y, h: f.h }]),
    ] });
    const y = (i) => a.y + head + i * a.row;
    const copy = s.on(1);
    const twice = s.during(3, 4);
    const lost = s.on(4);
    const huge = ease(s.value("huge"));
    const size = huge > 0.5 ? "5,000,000,000" : "5";
    pen.text("main", a.x, a.y + head * 0.45, { size: clamp(a.row * 0.5, 13, 21), tone: "stack" });
    const fields = ["ptr", "len", "cap"];
    fields.forEach((k, i) => {
      pen.cell(a.x, y(i), a.w, a.row + 1, { own: 1 - lost, key: `s.${k}`, text: i ? size : "", ghost: 0.7, dash: true });
      const p = ease(clamp(copy * 1.45 - i * 0.2));
      pen.cell(a.x, y(3 + i), a.w, a.row + 1, { own: part(p, 0.9, 1), key: p > 0.96 ? `t.${k}` : "", text: p > 0.96 && i ? size : "", alpha: mix(0.5, 1, p) });
      if (p > 0 && p < 1) pen.cell(a.x + Math.sin(Math.PI * p) * 14, mix(y(i), y(3 + i), p), a.w, a.row, { key: `s.${k}`, text: i ? size : "" });
    });
    const row = d.side ? 14 : 0;
    const q = f.at(row);
    [..."hello"].forEach((l, i) => {
      const c = f.at(row + i);
      pen.cell(c.x, c.y, f.a + 1, f.a + 1, { of: "heap", text: l, size: f.a * 0.5 });
    });
    if (huge > 0) {
      const from = q.x + 5 * f.a;
      const wide = (pen.W - from + 10) * huge;
      pen.box(from, q.y, wide, f.a + 1, { fill: pen.tone("heap-fill") });
      for (let i = 0; i < 40; i++) if (i * f.a < wide) pen.box(from + i * f.a, q.y, 2, f.a, { fill: pen.tone("well", 0.45) });
    }
    if (twice > 0) {
      const wide = f.a * 5 + 1;
      pen.with(twice, () => {
        pen.box(q.x - 5, q.y - 5, wide + 10, f.a + 11, { stroke: pen.tone("bad"), wide: 4 });
        const under = d.side ? q.y + f.a + 34 : q.y + f.a + clamp(f.a * 0.5, 14, 26);
        const word = clamp(f.a * 0.42, 14, 28);
        pen.text("free", q.x, under, { size: word, tone: "bad", alpha: part(twice, 0, 0.4) });
        pen.text("free", q.x + word * 3.4, under, { size: word, tone: "bad", alpha: part(twice, 0.5, 0.9) });
      });
    }
    const near = a.x + a.w - 24;
    if (d.side) {
      pen.arrow({ x: near, y: y(0.5) }, { x: q.x - 4, y: q.y + f.a * 0.3 }, { alpha: 1 - 0.8 * lost, dash: lost > 0.5 });
      pen.arrow({ x: near, y: y(3.5) }, { x: q.x - 4, y: q.y + f.a * 0.7 }, { grow: part(copy, 0.55, 1) });
    } else {
      pen.arrow({ x: a.x + a.w * 0.62, y: y(0.5) }, { x: q.x + f.a * 3.5, y: q.y - 3 }, { pull: [0.9, 0.2], alpha: 1 - 0.8 * lost, dash: lost > 0.5 });
      pen.arrow({ x: a.x + a.w * 0.42, y: y(3.5) }, { x: q.x + f.a * 1.5, y: q.y - 3 }, { pull: [1, 0.2], grow: part(copy, 0.55, 1) });
    }
  },
};
