// A push that moves the elements while a reference is still looking at one.
import { mix, mixAt, part, ease, clamp } from "./kit.js";

export default {
  label: "A reference into a Vec that has to move its elements to grow",
  off: (s) => (s.shown === 5 ? [4] : []),
  steps: [
    { at: [2], say: "A <code>Vec</code> with four elements, in a chunk with room for four. It’s full." },
    { at: [3], say: "<code>first</code> borrows the first element. It points straight into the <b class=\"tint-heap\">heap</b>." },
    { at: [4], say: "Let’s pretend the compiler lets this line through. Where does <code>first</code> point after the <code>push</code>?", ask: { options: ["At the new chunk", "At the old chunk"], right: 1 } },
    { at: [4], say: "The elements move to a bigger chunk and the old one is freed. <code>v.ptr</code> gets the new address. Nobody tells <code class=\"tint-bad\">first</code>.", takes: 2.4 },
    { at: [5], say: "So this line would read freed memory: the same <b class=\"tint-bad\">dangling pointer</b> as always." },
    { at: [3, 5], say: "That’s why Rust doesn’t let it through. While <code>first</code> is still going to be used, nobody gets to change <code>v</code>.", takes: 1.4 },
  ],
  draw(pen, s) {
    const d = pen.desk({ rows: 4, tallHeap: 0.44, maxRow: 58 });
    const { stack: a, heap: b } = d;
    const f = pen.field(b, { rows: 4, cols: 8 });
    pen.strip(d.strip.x, d.strip.y, d.strip.w, d.strip.h, ["stack", "heap"], { fans: [
      { of: "stack", x: a.x - 6, y: a.y, h: a.h }, ...(d.side ? [] : [{ of: "heap", x: b.x - 6, y: f.y, h: f.h }]),
    ] });
    const undo = 1 - s.on(5);
    const room = s.on(3, 0, 0.2) * undo;
    const swing = s.on(3, 0.55, 0.75) * undo;
    const gone = s.on(3, 0.7, 0.88) * undo;
    const last = s.on(3, 0.85, 1) * undo;
    const has = s.on(1);
    const size = Math.min(26, f.a * 0.46);
    // Where the old and the new chunk sit, so that no arrow crosses the other one.
    const A = d.side ? 28 : 4;
    const B = d.side ? 0 : 16;
    for (let i = 0; i < 4; i++) {
      const q = f.at(A + i);
      pen.cell(q.x, q.y, f.a + 1, f.a + 1, { of: "heap", own: 1 - gone, text: String(i + 1), size, alpha: mix(1, 0.5, gone), dash: gone > 0.5 });
    }
    for (let i = 0; i < 8; i++) {
      const q = f.at(B + i);
      const p = i < 4 ? s.on(3, 0.2 + i * 0.05, 0.38 + i * 0.05) : i === 4 ? last : 0;
      const own = i < 4 ? part(p, 0.9, 1) : ease(p);
      pen.cell(q.x, q.y, f.a + 1, f.a + 1, { of: "heap", own, text: own > 0.5 ? String(i + 1) : "", size, alpha: room });
      if (i < 4 && p > 0 && p < 1 && undo === 1) {
        const c = mixAt(f.at(A + i), q, p);
        pen.cell(c.x, c.y, f.a, f.a, { of: "heap", text: String(i + 1), size });
      }
    }
    pen.frame(a.x, a.y, a.w, a.row, { name: "main", rows: [
      { k: "v.ptr", v: "" }, { k: "v.len", v: last > 0.5 ? "5" : "4" }, { k: "v.cap", v: swing > 0.5 ? "8" : "4" }, { k: "first", v: has > 0.5 ? "" : "?", own: has },
    ] });
    const y = (i) => a.y + pen.head(a.row) + (i + 0.5) * a.row;
    const o = f.at(A);
    const n = f.at(B);
    const red = { tone: "fg", other: "bad", p: gone, dash: gone > 0.5, grow: has };
    if (d.side) {
      pen.arrow({ x: a.x + a.w - 24, y: y(0) }, mixAt({ x: o.x - 4, y: o.y + f.a * 0.3 }, { x: n.x - 4, y: n.y + f.a * 0.4 }, swing));
      pen.arrow({ x: a.x + a.w - 24, y: y(3) }, { x: o.x - 4, y: o.y + f.a * 0.75 }, red);
    } else {
      pen.arrow({ x: a.x + a.w * 0.42, y: y(0) }, mixAt({ x: o.x + f.a * 0.25, y: o.y - 3 }, { x: n.x + f.a * 0.5, y: n.y - 3 }, swing), { pull: [0.8, 0.3] });
      pen.arrow({ x: a.x + a.w * 0.72, y: y(3) }, { x: o.x + f.a * 0.75, y: o.y - 3 }, { ...red, bend: "y" });
    }
    const bad = s.during(4, 5);
    pen.box(o.x - 5, o.y - 5, f.a + 11, f.a + 11, { stroke: pen.tone("bad"), wide: 4, alpha: clamp(bad) });
  },
};
