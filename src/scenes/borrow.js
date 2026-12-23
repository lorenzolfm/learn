// A reference is the address of a value somebody else owns.
import { clamp } from "./kit.js";

export default {
  label: "A function borrowing a String through a reference",
  steps: [
    { at: [2], say: "<code>s</code> owns the <code>String</code>: three fields on the <b class=\"tint-stack\">stack</b>, five letters on the <b class=\"tint-heap\">heap</b>." },
    { at: [3, 7], say: "<code>count</code> gets a frame with a single pointer in it. <code>r</code> holds the address of <code>s</code>, not of the letters.", takes: 1.3 },
    { at: [8], say: "To get the length, <code>count</code> follows <code>r</code> and reads <code>s.len</code>. It never has to touch the heap.", takes: 1.2 },
    { at: [9], say: "<code>count</code> returns and <code>r</code> is gone. It didn’t own anything, so nothing gets dropped." },
    { at: [4], out: "hello has 5 letters", say: "And <code>s</code> is still here, as if nothing had happened." },
  ],
  draw(pen, s) {
    const d = pen.desk({ rows: 5.4, heads: 2, tallHeap: 0.24, maxRow: 56, aside: 44 });
    const { stack: a, heap: b } = d;
    const f = pen.field(b, { rows: d.side ? 5 : 2, cols: 7, max: 66 });
    pen.strip(d.strip.x, d.strip.y, d.strip.w, d.strip.h, ["stack", "heap"], { fans: [
      { of: "stack", x: a.x - 6, y: a.y, h: a.h }, ...(d.side ? [] : [{ of: "heap", x: b.x - 6, y: f.y, h: f.h }]),
    ] });
    const head = pen.head(a.row);
    const call = s.on(1, 0, 0.45);
    const point = s.on(1, 0.4, 1);
    const gone = s.on(3);
    const read = s.on(2);
    const back = s.on(3, 0, 0.5);
    pen.frame(a.x, a.y, a.w, a.row, { name: "main", rows: [
      { k: "s.ptr", v: "" }, { k: "s.len", v: "5" }, { k: "s.cap", v: "5" }, { k: "n", v: back > 0.96 ? "5" : "?", own: back },
    ] });
    const y2 = a.y + head + a.row * 4.4;
    pen.frame(a.x, y2, a.w, a.row, { name: "count", rows: [{ k: "r", v: "" }], grow: call, live: 1 - gone, note: "popped" });
    const y = (i) => a.y + head + (i + 0.5) * a.row;
    const edge = a.x + a.w;
    const look = point * (1 - gone);
    pen.box(a.x - 4, a.y + head - 4, a.w + 8, a.row * 3 + 9, { stroke: pen.tone("fg"), wide: 3, alpha: look });
    const q = f.at(d.side ? 14 : 0);
    [..."hello"].forEach((l, i) => {
      const c = f.at((d.side ? 14 : 0) + i);
      pen.cell(c.x, c.y, f.a + 1, f.a + 1, { of: "heap", text: l, size: f.a * 0.5 });
    });
    if (d.side) pen.arrow({ x: edge - 24, y: y(0) }, { x: q.x - 4, y: q.y + f.a / 2 });
    else pen.arrow({ x: a.x + a.w * 0.6, y: y(0) }, { x: q.x + f.a * 2.5, y: q.y - 3 }, { pull: [0.9, 0.2], alpha: 1 - 0.75 * call * (1 - gone) });
    pen.arrow({ x: edge - 24, y: y2 + head + a.row / 2 }, { x: edge + 7, y: y(1.4) }, { bend: clamp(pen.W * 0.06, 34, 74), grow: point, alpha: 1 - gone });
    pen.fly("5", { x: edge - 40, y: y(1) }, { x: edge - 70, y: y2 + head + a.row / 2 }, read, { arc: 0, size: clamp(a.row * 0.42, 12, 22) });
  },
};
