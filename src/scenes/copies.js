// The same assignment, three outcomes: a copy, a move and a clone.
import { mix, clamp, part, ease } from "./kit.js";

export default {
  label: "Copy, move and clone side by side in memory",
  steps: [
    { say: "An <code>i32</code> is four bytes on the <b class=\"tint-stack\">stack</b> and nothing else. This one is a 5." },
    { say: "<code>let y = x;</code> copies the four bytes, and <code>y</code> is complete. Both can be used. That’s a <b>copy</b>.", takes: 1.2 },
    { say: "With a <code>String</code> the same thing happens to its three fields. But they lead to a buffer, so only one side may keep them. That’s a <b>move</b>.", takes: 1.5 },
    { say: "<code>s.clone()</code> does the expensive part too: it asks for a second buffer and copies every letter. Now both sides are whole.", takes: 1.9 },
  ],
  draw(pen, s) {
    const d = pen.desk({ rows: 3, heads: 1, tallHeap: 0.44, maxRow: 74, share: 0.46, aside: 40 });
    const { heap: b } = d;
    const str = s.on(2, 0, 0.35);
    const a = { ...d.stack, x: d.stack.x + (d.side ? ((pen.W - d.stack.w) / 2 - d.stack.x) * (1 - str) : 0) };
    const clone = s.on(3);
    const f = pen.field(b, { rows: 4, cols: 7, max: 66, alpha: str });
    pen.strip(d.strip.x, d.strip.y, d.strip.w, d.strip.h, { stack: 1, heap: str }, { fans: [
      { of: "stack", x: a.x - 6, y: a.y, h: a.h }, ...(d.side ? [] : [{ of: "heap", x: b.x - 6, y: f.y, h: f.h, alpha: str }]),
    ] });
    const head = pen.head(a.row);
    const key = clamp(a.row * 0.8, 26, 52);
    const y0 = a.y + head;
    const y1 = y0 + a.row * 1.55;
    const w = a.w - key;
    const size = clamp(Math.min(a.row * 0.36, w / 13), 11, 24);
    const name = (n, y, alpha = 1) => pen.text(n, a.x, y + a.row / 2, { size: clamp(a.row * 0.42, 14, 26), tone: "stack", alpha });
    const bytes = ["05", "00", "00", "00"];
    const fields = ["len 5", "cap 5", "ptr"];
    const row = (y, words, own, alpha, dx = 0) => words.forEach((word, i) => {
      const u = w / words.length;
      pen.cell(a.x + key + i * u + dx, y, u + 1, a.row, { own, text: word === "ptr" ? "" : word, key: word === "ptr" ? word : "", size, alpha, ghost: 0.7, dash: true });
    });
    name("x", y0, 1 - str); name("y", y1, 1 - str); name("s", y0, str); name("t", y1, str);
    // x and y
    const one = s.on(1);
    pen.with(1 - str, () => {
      row(y0, bytes, 1, 1);
      row(y1, one > 0.97 ? bytes : ["?", "?", "?", "?"], one > 0.97 ? 1 : 0, 1);
      if (one > 0 && one <= 0.97) row(mix(y0, y1, one), bytes, 1, 1);
    });
    // s and t
    const two = s.on(2, 0.4, 0.85);
    const lost = s.on(2, 0.85, 1) * (1 - s.on(3, 0, 0.2));
    pen.with(str, () => {
      row(y0, fields, 1 - lost, 1);
      row(y1, two > 0.97 ? fields : ["?", "?", "?"], two > 0.97 ? 1 : 0, 1);
      if (two > 0 && two <= 0.97) row(mix(y0, y1, two), fields, 1, 1);
      const first = 0;
      const second = 14;
      [..."hello"].forEach((l, i) => {
        const c = f.at(first + i);
        pen.cell(c.x, c.y, f.a + 1, f.a + 1, { of: "heap", text: l, size: f.a * 0.5 });
        const p = ease(clamp(clone * 1.9 - 0.35 - i * 0.12));
        const to = f.at(second + i);
        pen.cell(to.x, to.y, f.a + 1, f.a + 1, { of: "heap", own: part(p, 0.9, 1), text: p > 0.96 ? l : "", size: f.a * 0.5, alpha: part(clone, 0, 0.2) });
        if (p > 0 && p < 1) pen.cell(c.x, mix(c.y, to.y, p), f.a, f.a, { of: "heap", text: l, size: f.a * 0.5 });
      });
      const A = f.at(first);
      const B = f.at(second);
      const swing = s.on(3, 0.05, 0.4);
      // ptr is the last of the three fields, so its arrow leaves the row freely.
      const root = (y) => ({ x: a.x + a.w - 14, y: y + a.row / 2 });
      if (d.side) {
        pen.arrow(root(y0), { x: A.x - 3, y: A.y + f.a * 0.35 }, { alpha: 1 - 0.75 * lost, dash: lost > 0.5 });
        pen.arrow(root(y1), { x: B.x - 3, y: mix(A.y + f.a * 0.75, B.y + f.a * 0.5, swing) }, { grow: part(two, 0.8, 1) });
      } else {
        const end = f.a * 5 + 4;
        const bow = clamp(pen.W * 0.1, 30, 70);
        pen.arrow(root(y0), { x: A.x + end, y: A.y + f.a * 0.35 }, { bend: bow * 1.5, alpha: 1 - 0.75 * lost, dash: lost > 0.5 });
        pen.arrow(root(y1), { x: A.x + end, y: mix(A.y + f.a * 0.75, B.y + f.a * 0.5, swing) }, { bend: bow, grow: part(two, 0.8, 1) });
      }
    });
  },
};
