// A Vec that grows: pushes fill the chunk, then the chunk has to move.
import { clamp, ease, part, mix, mixAt } from "./kit.js";

const set = (s, n, cap) => { s.wish.n = n; if (cap) s.wish.cap = cap; };
export default {
  label: "A Vec growing on the heap",
  values: { n: 5, cap: 0 },   // cap: 0 is a chunk of 8, 1 a chunk of 16
  enter(s, i) { if (i < 5) { s.wish.n = s.values.n = 5; s.wish.cap = s.values.cap = 0; s.freshen(); } },
  steps: [
    { at: [2], say: "<code>Vec::new()</code> asks for nothing. There are no elements, so there’s nothing to hold them in." },
    { at: [5], out: "len 1 cap 4 ptr 0x5f23474dcb50", say: "The first <code>push</code> asks the allocator for room, and gets a chunk with space for four." },
    { at: [5], out: "len 4 cap 4 ptr 0x5f23474dcb50", say: "The next three are just writes into space that’s already there.", takes: 1.6 },
    { at: [5], out: "len 4 cap 4 ptr 0x5f23474dcb50", say: "The program stops here, with the chunk full. What would a fifth <code>push</code> do?", ask: { options: ["Write past the end", "Move to a bigger chunk"], right: 1 } },
    { at: [5], say: "The allocator hands over a chunk for eight, the four values are copied across, and the old chunk is given back. The pointer now holds a new address.", takes: 2.4 },
    { at: [5], out: (s) => `len ${s.wish.n} cap ${s.wish.cap ? 16 : 8}`,
      say: "Now it’s your turn. Three more fit, and the one after that needs a chunk for sixteen. Popping hands nothing back: <code>cap</code> stays where it is.",
      play: [
        { label: "push", off: (s) => s.wish.n >= 16, run: (s) => { if (s.wish.n === 8 && !s.wish.cap) s.wish.cap = 1; set(s, Math.min(16, s.wish.n + 1)); } },
        { label: "pop", off: (s) => s.wish.n <= 0, run: (s) => set(s, Math.max(0, s.wish.n - 1)) },
      ] },
  ],
  draw(pen, s) {
    const d = pen.desk({ rows: 3, tallHeap: 0.52, maxRow: 58 });
    const { stack: a, heap: b } = d;
    const f = pen.field(b, { rows: 4 });
    pen.strip(d.strip.x, d.strip.y, d.strip.w, d.strip.h, ["stack", "heap"], { fans: [
      { of: "stack", x: a.x - 6, y: a.y, h: a.h }, ...(d.side ? [] : [{ of: "heap", x: b.x - 6, y: f.y, h: f.h }]),
    ] });
    const got = s.on(1, 0, 0.45);
    const free = s.t >= 4.999;
    const n = free ? s.value("n") : s.on(1, 0.45, 1) + 3 * part(s.t, 1.08, 1.95) + s.on(4, 0.86, 1);
    const room = s.on(4, 0, 0.22);
    const gone = s.on(4, 0.66, 0.8);
    const swing = s.on(4, 0.62, 0.86);
    const more = free ? ease(s.value("cap")) : 0;
    const B = 16;
    const size = Math.min(26, f.a * 0.46);
    for (let i = 0; i < 4; i++) {
      const q = f.at(i);
      const p = clamp(n - i);
      pen.cell(q.x, q.y, f.a + 1, f.a + 1, { of: "heap", own: ease(p) * (1 - gone), text: p > 0.5 ? String(i) : "", size, alpha: got * (1 - 0.75 * gone), ghost: 1 - gone });
    }
    for (let i = 0; i < 16; i++) {
      const q = f.at(B + i);
      const alpha = i < 8 ? room : clamp(more * 1.6 - (i - 8) * 0.07);
      const arrive = i < 4 ? s.on(4, 0.24 + i * 0.07, 0.42 + i * 0.07) : clamp(n - i);
      const own = i < 4 && !free ? part(arrive, 0.9, 1) : ease(clamp(free ? n - i : arrive));
      pen.cell(q.x, q.y, f.a + 1, f.a + 1, { of: "heap", own, text: own > 0.5 ? String(i) : "", size, alpha });
      if (i < 4 && !free && arrive > 0 && arrive < 1) {
        const c = mixAt(f.at(i), q, arrive);
        pen.cell(c.x, c.y, f.a, f.a, { of: "heap", text: String(i), size });
      }
    }
    const len = Math.round(n);
    const cap = free ? (s.value("cap") > 0.5 ? 16 : 8) : swing > 0.5 ? 8 : got > 0.5 ? 4 : 0;
    pen.frame(a.x, a.y, a.w, a.row, { name: "main", rows: [{ k: "v.ptr", v: got > 0.02 ? "" : a.w < 260 ? "none" : "none yet" }, { k: "v.len", v: String(len) }, { k: "v.cap", v: String(cap) }] });
    const from = { x: d.side ? a.x + a.w - 24 : a.x + a.w * 0.42, y: a.y + pen.head(a.row) + a.row / 2 };
    const tip = (q) => (d.side ? { x: q.x - 3, y: q.y + f.a / 2 } : { x: q.x + f.a / 2, y: q.y - 2 });
    const to = mixAt(tip(f.at(0)), tip(f.at(B)), swing);
    pen.arrow(from, to, { grow: s.on(1, 0.2, 0.7), pull: d.side ? undefined : [1, 0.2] });
  },
};
