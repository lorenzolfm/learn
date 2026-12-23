// free() hands a chunk back, but every copy of its address survives.
import { part } from "./kit.js";

export default {
  label: "A pointer to a chunk of the heap that has been freed",
  steps: [
    { at: [5, 6], say: "<code>malloc</code> hands over a chunk of the <b class=\"tint-heap\">heap</b>. <code>p</code> keeps its address, and a 42 goes in." },
    { at: [9], say: "<code>free</code> gives the chunk back. Nothing tells <code class=\"tint-bad\">p</code>: it holds the same address, and what’s in there now is the allocator’s business." },
    { at: [11], say: "<code>q</code> asks for a chunk of the same size. Where does it land?", ask: { options: ["In the same place", "Somewhere new"], right: 0 } },
    { at: [11, 12], say: "In the same place, since that chunk was free and fits. Now two pointers lead to one 99.", takes: 1.4 },
    { at: [14], out: "*p = 99", say: "And reading through the dead one gives you <code>q</code>’s value." },
  ],
  draw(pen, s) {
    const d = pen.desk({ rows: 2, tallHeap: 0.5, maxRow: 70 });
    const { stack: a, heap: b } = d;
    const f = pen.field(b, { rows: 3, cols: 6, max: 84 });
    pen.strip(d.strip.x, d.strip.y, d.strip.w, d.strip.h, ["stack", "heap"], { fans: [
      { of: "stack", x: a.x - 6, y: a.y, h: a.h }, ...(d.side ? [] : [{ of: "heap", x: b.x - 6, y: f.y, h: f.h }]),
    ] });
    const q = f.at(7);
    const freed = s.on(1) * (1 - s.on(3, 0.1, 0.6));
    const late = s.on(3, 0.5, 1);
    pen.cell(q.x, q.y, f.a + 1, f.a + 1, { of: "heap", own: 1 - freed, dash: freed > 0.5, text: late > 0.5 ? "99" : s.on(1) > 0.5 ? "?" : "42", size: Math.min(34, f.a * 0.42) });
    const has = s.on(3, 0, 0.5);
    pen.frame(a.x, a.y, a.w, a.row, { name: "main", rows: [{ k: "p", v: "" }, { k: "q", v: has > 0.5 ? "" : "?", own: has }] });
    const y = (i) => a.y + pen.head(a.row) + (i + 0.5) * a.row;
    const near = a.x + a.w - 24;
    if (d.side) {
      pen.arrow({ x: near, y: y(0) }, { x: q.x - 3, y: q.y + f.a * 0.32 }, { tone: "fg", other: "bad", p: s.on(1), dash: s.on(1) > 0.5 });
      pen.arrow({ x: near, y: y(1) }, { x: q.x - 3, y: q.y + f.a * 0.72 }, { grow: has });
    } else {
      pen.arrow({ x: near, y: y(0) }, { x: q.x + f.a + 3, y: q.y + f.a * 0.5 }, { bend: 34, tone: "fg", other: "bad", p: s.on(1), dash: s.on(1) > 0.5 });
      pen.arrow({ x: a.x + a.w * 0.5, y: y(1) }, { x: q.x + f.a * 0.5, y: q.y - 2 }, { bend: "y", grow: has });
    }
    const read = s.on(4);
    if (read > 0 && read < 1) pen.fly("99", { x: q.x + f.a / 2, y: q.y + f.a / 2 }, { x: near - 20, y: y(0) }, part(read, 0, 0.95), { of: "heap", arc: -10 });
  },
};
