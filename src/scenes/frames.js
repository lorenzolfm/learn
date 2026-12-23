// main calls add: a frame is pushed, values are copied in and out, and it's popped.
import { put, part } from "./kit.js";

export default {
  label: "The stack while main calls add",
  steps: [
    { at: [8], say: "<code>main</code> is running. Its <b class=\"tint-stack\">frame</b> already has room for <code>a</code> and <code>c</code>, but nobody has written to them." },
    { at: [9], say: "<code>a</code> gets its value: 24." },
    { at: [10, 1], say: "Calling <code>add</code> pushes a second frame, and the 24 is <b>copied</b> into it. From here on, <code>a</code> exists twice.", takes: 1.5 },
    { at: [2], say: "<code>b</code> is 24 too." },
    { at: [3], say: "<code>c</code> is the two of them together: 48." },
    { at: [5, 10], say: "<code>return</code> copies the 48 out to <code>main</code>, and <code>add</code>’s frame is popped. Look at what stays behind.", takes: 1.6 },
    { at: [12], out: "48", say: "<code>main</code> prints its own <code>c</code>. It never needed <code>add</code>’s." },
  ],
  draw(pen, s) {
    const d = pen.solo({ rows: 9, heads: 2, gap: 12, maxRow: 56 });
    const { x, w, row, gap } = d;
    const y2 = d.y + pen.head(row) + 4 * row + gap;
    const size = Math.min(row * 0.5, 22);
    pen.strip(d.strip.x, d.strip.y, d.strip.w, d.strip.h, ["stack"], { fans: [{ of: "stack", x: x - 8, y: d.y, h: y2 - gap - d.y + (d.used - y2 + d.y + gap) * s.on(2, 0, 0.45) * (1 - s.on(5, 0.6, 1)) }] });
    const main = (i) => pen.slot(x, d.y, w, row, i);
    const add = (i) => pen.slot(x, y2, w, row, i);
    const push = s.on(2, 0, 0.45);
    const send = s.on(2, 0.45, 1);
    const sum = s.on(4, 0, 0.85);
    const back = s.on(5, 0, 0.55);
    const pop = s.on(5, 0.6, 1);
    pen.frame(x, d.y, w, row, { name: "main", rows: [
      { k: "ret", v: "libc", of: "code" }, { k: "sfp", v: "libc" }, put("a", "24", s.on(1)), put("c", "48", back),
    ] });
    pen.frame(x, y2, w, row, { name: "add", grow: push, live: 1 - pop, note: "popped", alpha: 1 - 0.55 * s.on(6), rows: [
      { k: "ret", v: "main", of: "code" }, { k: "sfp", v: "main" }, put("a", "24", send), put("b", "24", s.on(3)), put("c", "48", sum),
    ] });
    pen.fly("24", main(2), add(2), send, { size, arc: 0 });
    if (sum < 0.9) {
      const p = part(sum, 0, 0.9);
      pen.fly("24", { x: add(2).x, y: add(2).y }, { x: add(4).x - size * 1.2, y: add(4).y }, p, { size, arc: 0 });
      pen.fly("24", { x: add(3).x, y: add(3).y }, { x: add(4).x + size * 0.4, y: add(4).y }, p, { size, arc: 0 });
    }
    pen.fly("48", add(4), main(3), back, { size, arc: 0 });
  },
};
