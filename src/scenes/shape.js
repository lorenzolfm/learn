// Data that can't live in a frame moves to the heap; a pointer stays behind.
import { mix, mixAt, clamp } from "./kit.js";

export default {
  label: "A pointer on the stack and the data it points to on the heap",
  steps: [
    { say: "A frame’s size is fixed when the program is compiled. A list that keeps growing has no size to give it." },
    { say: "So the list goes to the <b class=\"tint-heap\">heap</b>, where there’s room to ask for more." },
    { say: "The <b class=\"tint-stack\">stack</b> keeps what never changes size: where the list is, how long it is, and how much room it has." },
  ],
  draw(pen, s) {
    const d = pen.desk({ rows: 5, tallHeap: 0.36, maxRow: 56 });
    const { heap: b } = d;
    const a = { ...d.stack, x: d.stack.x + (d.side ? ((pen.W - d.stack.w) / 2 - d.stack.x) * (1 - s.on(1, 0, 0.5)) : 0) };
    const f = pen.field(b, { rows: d.side ? 5 : 3, alpha: s.on(1) });
    pen.strip(d.strip.x, d.strip.y, d.strip.w, d.strip.h, { stack: 1, heap: s.on(1) }, { fans: [
      { of: "stack", x: a.x - 6, y: a.y, h: a.h }, ...(d.side ? [] : [{ of: "heap", x: b.x - 6, y: f.y, h: f.h, alpha: s.on(1) }]),
    ] });
    const move = s.on(1);
    const head = pen.head(a.row);
    const rows = mix(4, 3, move);
    pen.text("main", a.x, a.y + head * 0.45, { size: clamp(a.row * 0.5, 13, 21), tone: "stack" });
    pen.box(a.x, a.y + head, a.w, a.row * rows + 1, { stroke: pen.tone("stack"), wide: 2 });
    const first = d.side ? 16 : 8;
    for (let i = 0; i < 4; i++) {
      const from = { x: a.x, y: a.y + head + i * a.row, w: a.w, h: a.row + 1 };
      const p = clamp(move * 1.5 - i * 0.14);
      const q = mixAt(from, f.at(first + i), p);
      pen.cell(q.x, q.y, q.w + 1, q.h, { of: p > 0.5 ? "heap" : "stack", text: String(i + 1), size: Math.min(24, a.row * 0.5, f.a * 0.6 + 6) });
    }
    const out = 1 - s.on(1, 0, 0.4);
    pen.with(out, () => {
      pen.cell(a.x, a.y + head + 4 * a.row + 8, a.w, a.row * 0.86, { of: "bad", own: 0, text: "5 ?", dash: true });
    });
    const keep = s.on(2);
    ["v.ptr", "v.len", "v.cap"].forEach((k, i) => pen.with(s.on(1, 0.6, 1), () =>
      pen.cell(a.x, a.y + head + i * a.row, a.w, a.row + 1, { of: "stack", own: keep, key: k, text: i ? (keep > 0.5 ? "4" : "?") : "" })));
    const to = f.at(first);
    pen.arrow({ x: d.side ? a.x + a.w - 24 : a.x + a.w * 0.42, y: a.y + head + a.row / 2 }, d.side ? { x: to.x - 3, y: to.y + f.a / 2 } : { x: to.x + f.a / 2, y: to.y - 2 }, { grow: keep, pull: d.side ? undefined : [0.9, 0.3] });
  },
};
