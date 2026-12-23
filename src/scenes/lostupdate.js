// Two threads adding to one counter, in whatever order the reader picks.
import { mix, clamp, part, ease } from "./kit.js";
import { fit, thread, turns, reset, take } from "./interleave.js";

const OPS = ["n = load()", "n = n + 1", "store(n)"];
const ONE = ["fetch_add(1)"];
const inTurns = [0, 0, 0, 1, 1, 1];
const mixed = [0, 1, 0, 1, 0, 1];
const START = 41;

// Runs the turns up to k and says what's in memory at that moment.
const play = (seq, k, whole) => {
  const m = { hits: START, n: ["?", "?"], pos: [0, 0], log: [], fly: null };
  for (const { who, p } of turns(seq, k)) {
    const op = m.pos[who];
    m.log.push({ who, op, p });
    if (p < 0.999) {
      if (whole) { m.fly = { text: "+1", who, to: 1, p }; if (p > 0.9) m.hits++; }
      else if (op === 0) m.fly = { text: String(m.hits), who, to: 0, p };
      else if (op === 2) m.fly = { text: String(m.n[who]), who, to: 1, p };
      else if (p > 0.5) m.n[who]++;
      continue;
    }
    if (whole) m.hits++;
    else if (op === 0) m.n[who] = m.hits;
    else if (op === 1) m.n[who]++;
    else m.hits = m.n[who];
    m.pos[who]++;
  }
  m.over = m.log.length === (whole ? 2 : 6) && m.log.at(-1).p >= 0.999;
  return m;
};

const full = (s, who) => s.seq.filter((x) => x === who).length >= (s.wish.whole ? 1 : 3);
export default {
  label: "Two threads adding one to the same counter, step by step",
  values: { k: 0, whole: 0 },
  enter(s, i) { if (i < 5 || !s.seq) { reset(s); s.wish.whole = s.values.whole = 0; s.freshen(); } },
  steps: [
    { say: "<code>HITS</code> is <b class=\"tint-static\">static</b>, so both threads see the same one. Each thread’s <code>n</code> is on its own <b class=\"tint-stack\">stack</b>, and nobody else can see it." },
    { say: "If thread 2 starts after thread 1 is done, everything’s fine: 41, 42, 43.", takes: 4 },
    { say: "Now thread 2 loads before thread 1 has stored. Both have a 41. What will <code>HITS</code> be in the end?", takes: 2.6, ask: { options: ["43", "42"], right: 1 } },
    { say: "Both computed 42 and both stored it. Two hits, but the counter moved by one: a <b class=\"tint-bad\">lost update</b>.", takes: 3.2 },
    { say: "<code>fetch_add</code> does the load, the add and the store as a single operation. There’s no “in between” for the other thread to get into.", takes: 2.6 },
    { say: "Now you’re the scheduler. The six instructions can run in 20 different orders. How many of them give 43?",
      play: [
        { label: "Thread 1", off: (s) => !s.seq || full(s, 0), run: (s) => take(s, 0) },
        { label: "Thread 2", off: (s) => !s.seq || full(s, 1), run: (s) => take(s, 1) },
        { label: "Use fetch_add", pressed: (s) => !!s.wish.whole, run: (s) => { reset(s); s.wish.whole = s.values.whole = s.wish.whole ? 0 : 1; } },
        { label: "Start over", run: (s) => reset(s) },
      ] },
  ],
  draw(pen, s) {
    const { W, H } = pen;
    const { t } = s;
    const free = t >= 4.999;
    // Which run we're watching, and how far it is. Between two runs the first one rewinds.
    let seq = mixed, k, whole = 0;
    if (free) { seq = s.seq ?? []; k = s.value("k"); whole = s.wish.whole ? 1 : 0; }
    else if (t <= 1) { seq = inTurns; k = 6 * t; }
    else if (t <= 1.4) { seq = inTurns; k = 6 * (1 - part(t, 1, 1.4)); }
    else if (t <= 2) k = 2 * part(t, 1.45, 2);
    else if (t <= 3) k = 2 + 4 * part(t, 2, 3);
    else if (t <= 3.4) k = 6 * (1 - part(t, 3, 3.4));
    else { seq = [0, 1]; whole = 1; k = t <= 4 ? 2 * part(t, 3.45, 4) : 2 * (1 - part(t, 4, 4.7)); if (t > 4.7) whole = 0; }
    const m = play(seq, k, whole);

    const row = Math.min(H / 9.4, 54 * pen.big);
    const mid = clamp(W * 0.19, 66, 190 * pen.big);
    const gap = clamp(W * 0.06, 9, 90);
    const col = Math.min((W - mid - gap * 2) / 2, 330 * pen.big);
    const x0 = (W - col * 2 - mid - gap * 2) / 2;
    const xs = [x0, x0 + col + mid + gap * 2];
    const y0 = Math.max(0, (H - row * 9.3) / 2);
    const size = fit(pen, [...OPS, ...ONE], col - 14, clamp(row * 0.42, 11, 24));
    const cy = y0 + row * 4.3;
    const ch = row * 1.15;
    const big = clamp(ch * 0.5, 13, 32);
    const last = m.log.at(-1);
    xs.forEach((x, who) => {
      const list = whole ? ONE : OPS;
      thread(pen, { x, y: y0, w: col, row, name: `thread ${who + 1}`, size, ops: list.map((text, i) => ({ text, done: i < m.pos[who] ? 1 : 0, now: last && last.who === who && last.op === i ? 1 : 0 })) });
      const n = m.n[who];
      if (!whole) pen.cell(x, cy, col, ch, { own: n === "?" ? 0 : 1, key: "n", text: String(n), size: Math.min(big, col * 0.2) });
    });
    const hx = x0 + col + gap;
    const lost = m.over && m.hits !== START + 2 ? 1 : 0;
    pen.text("HITS", hx + mid / 2, cy - row * 0.45, { size: clamp(row * 0.44, 13, 24), tone: "static", align: "center" });
    pen.cell(hx, cy, mid, ch, { of: "static", text: String(m.hits), size: big * 1.15 });
    if (lost) pen.box(hx - 5, cy - 5, mid + 10, ch + 10, { stroke: pen.tone("bad"), wide: 4 });
    if (m.fly) {
      const a = { x: hx + mid / 2, y: cy + ch / 2 };
      const b = { x: whole ? xs[m.fly.who] + col / 2 : m.fly.who ? xs[1] + col - big * 1.2 : xs[0] + col - big * 1.2, y: cy + ch / 2 };
      const p = ease(m.fly.p);
      pen.fly(m.fly.text, m.fly.to ? b : a, m.fly.to ? a : b, p, { size: big * 0.9, of: m.fly.to ? "stack" : "static", arc: -ch * 0.15 });
    }

    // The order in which it happened, one lane for each thread.
    const ly = cy + ch + row * 0.75;
    const lh = row * 0.9;
    const label = W > 620 ? clamp(row * 2.2, 80, 130) : 20;
    const lx = x0 + label;
    const lw = xs[1] + col - lx;
    const u = lw / (whole ? 2 : 6);
    const words = whole ? ["fetch_add"] : ["load", "add", "store"];
    const ls = fit(pen, whole ? "fetch_add" : "store", u - 12, clamp(row * 0.36, 11, 20));
    for (const who of [0, 1]) {
      const y = ly + who * lh;
      pen.text(W > 620 ? `thread ${who + 1}` : String(who + 1), x0, y + lh / 2, { size: clamp(row * 0.34, 12, 18), tone: "stack" });
      pen.box(lx, y, lw, lh - 4, { fill: pen.tone("fg", 0.05) });
    }
    m.log.forEach(({ who, op, p }, i) => pen.cell(lx + i * u + 1, ly + who * lh, u - 2, lh - 4, { text: words[op], size: ls, alpha: ease(clamp(p * 3)) }));
    pen.text("time →", xs[1] + col, ly + lh * 2 + row * 0.35, { size: clamp(row * 0.34, 11, 17), tone: "dim", align: "right", weight: 500 });
    if (m.over) pen.text(lost ? "one hit was lost" : "both hits counted", x0, ly + lh * 2 + row * 0.42, { size: clamp(row * 0.42, 13, 24), tone: lost ? "bad" : "fg" });
  },
};
