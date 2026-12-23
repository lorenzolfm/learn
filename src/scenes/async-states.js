// An async fn is a value that remembers where it stopped. poll is a normal call.
import { clamp } from "./kit.js";

export default {
  label: "The state machine the compiler makes out of an async function",
  steps: [
    { at: [1], say: "Calling <code>order()</code> runs none of its code. It only makes this value: the <b>future</b>, with room for what it’ll have to remember." },
    { at: [2, 3], say: "The first <code>poll</code> is a normal function call, with a frame on the <b class=\"tint-stack\">stack</b>. It runs until <code>cook()</code> says it isn’t ready.", takes: 1.3 },
    { at: [3], say: "So <code>poll</code> returns <code>Pending</code>, and its frame is popped. The thread is free, and the future remembers where it was." },
    { at: [4, 5], say: "The second <code>poll</code> jumps straight to where it stopped. <code>cook()</code> has a 12 for us, so it goes on until the next <code>.await</code>.", takes: 1.3 },
    { at: [5], say: "<code>Pending</code> again. <code>bill</code> isn’t used after this <code>.await</code>, so it doesn’t need to be saved. <code>table</code> is, so it is." },
    { at: [6], say: "The third <code>poll</code> gets to the end and returns <code>Ready(7)</code>. There’s nothing left to run." },
  ],
  draw(pen, s) {
    const d = pen.desk({ rows: 3, tallHeap: 0.52, maxRow: 60, share: 0.44, aside: 40 });
    const { stack: a, heap: b } = d;
    const row = Math.min(a.row, d.side ? 99 : (b.h - 8) / 4.2);
    const w = d.side ? Math.min(b.w, a.w * 1.1) : a.w;
    const by = d.side ? a.y : b.y + Math.max(0, (b.h - row * 3 - pen.head(row)) / 2);
    pen.strip(d.strip.x, d.strip.y, d.strip.w, d.strip.h, ["stack", "heap"], { fans: [
      { of: "stack", x: a.x - 6, y: a.y, h: a.h }, ...(d.side ? [] : [{ of: "heap", x: b.x - 6, y: by, h: row * 3 + pen.head(row) }]),
    ] });
    const t = s.t;
    const state = t < 1.6 ? "not started" : t < 3.6 ? "at cook()" : t < 4.7 ? "at pay()" : "finished";
    const table = s.on(1, 0.4, 0.8) * (1 - s.on(5, 0.5, 1));
    const inner = s.on(1, 0.6, 1) * (1 - s.on(5, 0.2, 0.6));
    pen.frame(b.x, by, w, row, { name: "order(), the future", of: "heap", rows: [
      { k: "state", v: state },
      { k: "table", v: table > 0.5 ? "7" : "", own: table },
      { k: "awaiting", v: inner > 0.5 ? (t < 3.4 ? "cook()" : "pay(24)") : "", own: inner },
    ] });
    const up = [1, 3, 5].map((n) => s.on(n, 0, 0.35));
    const down = [2, 4].map((n) => s.on(n, 0.2, 0.8));
    const n = t < 2.5 ? 0 : t < 4.5 ? 1 : 2;
    const live = 1 - (down[n] ?? 0);
    const bill = n === 1 ? s.on(3, 0.55, 0.85) : 0;
    pen.frame(a.x, a.y, a.w, a.row, { name: `poll, call ${n + 1}`, grow: up[n], live, note: n < 2 ? (pen.W < 520 ? "Pending" : "returned Pending") : "", rows: [
      { k: "self", v: "" },
      { k: "food", v: bill > 0.2 ? "12" : "", own: bill },
      { k: "bill", v: bill > 0.6 ? "24" : "", own: bill },
    ] });
    const y = a.y + pen.head(a.row) + a.row / 2;
    const go = up[n] * live;
    if (d.side) pen.arrow({ x: a.x + a.w - 24, y }, { x: b.x - 5, y: by + pen.head(row) + row / 2 }, { grow: go });
    else pen.arrow({ x: a.x + a.w - 24, y }, { x: b.x + w + 5, y: by + pen.head(row) + row / 2 }, { grow: go, bend: clamp(pen.W * 0.09, 30, 70) });
    const end = s.on(5, 0.6, 1);
    pen.text("returns Ready(7)", a.x, a.y + pen.head(a.row) + a.row * 3.32, { size: clamp(a.row * 0.4, 12, 20), alpha: d.side ? end : 0 });
  },
};
