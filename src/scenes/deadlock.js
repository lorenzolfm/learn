// Two threads, two locks, and the order in which they take them.
import { mix, clamp, ease } from "./kit.js";
import { fit, thread, turns, reset, take } from "./interleave.js";

const NAMES = ["ana", "bia"];
const order = (who, same) => (who && !same ? [1, 0] : [0, 1]);

// Plays the turns up to k. A thread that asks for a taken lock waits, and gets
// it the moment the other one lets go.
const play = (seq, k, same) => {
  const m = { pos: [0, 0], holder: [null, null], wait: [null, null], link: [[0, 0], [0, 0]], money: [100, 100], fly: null, last: null };
  for (const { who, p } of turns(seq, k)) {
    const op = m.pos[who];
    const over = p >= 0.999;
    m.last = { who, op };
    if (op < 2) {
      const lock = order(who, same)[op];
      m.link[who][lock] = m.wait[who] === lock ? 1 : p;
      if (m.holder[lock] === null || m.holder[lock] === who) { m.holder[lock] = who; if (over) m.pos[who]++; } else m.wait[who] = lock;
    } else if (op === 2) {
      if (over) { m.money[who] -= 10; m.money[1 - who] += 10; m.pos[who]++; } else m.fly = { who, p };
    } else if (op === 3) {
      m.link[who] = [1 - p, 1 - p];
      if (!over) continue;
      m.pos[who]++;
      m.holder = m.holder.map((h) => (h === who ? null : h));
      const other = 1 - who;
      if (m.wait[other] !== null) { m.holder[m.wait[other]] = other; m.wait[other] = null; m.pos[other]++; }
    }
  }
  m.stuck = m.wait[0] !== null && m.wait[1] !== null;
  return m;
};
const script = [0, 1, 0, 1];
const now = (s) => play(s.seq ?? [], (s.seq ?? []).length, s.wish.same);
const off = (s, who) => { const m = now(s); return m.wait[who] !== null || m.pos[who] > 3; };

export default {
  label: "Two threads taking the same two locks",
  values: { k: 0, same: 0 },
  enter(s, i) { if (i < 4 || !s.seq) { reset(s); s.wish.same = s.values.same = 0; s.freshen(); } },
  steps: [
    { say: "Thread 1 moves money from ana to bia, and thread 2 from bia to ana. Each of them needs both accounts locked." },
    { say: "Each one locks the account it’s taking from. So far nobody is in anybody’s way.", takes: 1.8 },
    { say: "Thread 1 asks for bia, but thread 2 has it, so it waits. Now thread 2 asks for ana. Who gets to go on?", takes: 1.2, ask: { options: ["Thread 1", "Thread 2", "Neither"], right: 2 } },
    { say: "Neither. Each one is holding what the other one needs: a <b class=\"tint-bad\">deadlock</b>. Nothing crashes, the program just stops there.", takes: 1.2 },
    { say: "Your turn. Try to get both transfers done, and then see if you can still make them stop when both lock ana first.",
      play: [
        { label: "Thread 1", off: (s) => off(s, 0), run: (s) => take(s, 0) },
        { label: "Thread 2", off: (s) => off(s, 1), run: (s) => take(s, 1) },
        { label: "Same order", pressed: (s) => !!s.wish.same, run: (s) => { reset(s); s.wish.same = s.values.same = s.wish.same ? 0 : 1; } },
        { label: "Start over", run: (s) => reset(s) },
      ] },
  ],
  draw(pen, s) {
    const { W, H } = pen;
    const free = s.t >= 3.999;
    const same = free && s.wish.same ? 1 : 0;
    const k = free ? s.value("k") : s.t <= 1 ? 2 * s.t : s.t <= 3 ? 1 + s.t : 4 * (1 - (s.t - 3));
    const m = play(free ? s.seq ?? [] : script, k, same);

    const row = Math.min(H / 9.3, 52 * pen.big);
    const gap = clamp(W * 0.12, 26, 220);
    const col = Math.min((W - gap - 12) / 2, 380 * pen.big);
    const x0 = (W - col * 2 - gap) / 2;
    const xs = [x0, x0 + col + gap];
    const y0 = Math.max(0, (H - row * 9.2) / 2);
    const lists = [0, 1].map((who) => [...order(who, same).map((l) => `lock ${NAMES[l]}`), "move 10", "unlock both"]);
    const size = fit(pen, "unlock both", col - 20, clamp(row * 0.42, 11, 24));
    xs.forEach((x, who) => {
      const waits = m.wait[who] !== null;
      pen.box(x - 6, y0 + row - 4, col + 12, row * 4 + 8, { stroke: pen.tone("stack", 0.7), wide: 2 });
      const mine = m.last?.who === who;
      thread(pen, { x, y: y0, w: col, row, name: `thread ${who + 1}`, size, state: waits ? "waiting" : m.pos[who] > 3 ? "done" : "", bad: m.stuck ? 1 : 0,
        ops: lists[who].map((text, i) => ({ text, done: i < m.pos[who] ? 1 : 0, now: (waits && i === m.pos[who]) || (mine && m.last.op === i) ? 1 : 0, wrong: m.stuck && i === m.pos[who] })) });
    });
    const top = y0 + row * 5 + 4;
    const cy = y0 + row * 7;
    const ch = row * 1.15;
    const cs = Math.min(clamp(ch * 0.46, 13, 28), col * 0.16);
    xs.forEach((x, lock) => {
      pen.cell(x, cy, col, ch, { key: NAMES[lock], text: String(m.money[lock]), size: cs });
      const h = m.holder[lock];
      const label = h === null ? "unlocked" : `locked by thread ${h + 1}`;
      pen.text(label, x + col / 2, cy + ch + row * 0.45, { size: fit(pen, "locked by thread 1", col, clamp(row * 0.38, 11, 20)), tone: "dim", align: "center", weight: 500 });
      if (m.stuck) pen.box(x - 5, cy - 5, col + 10, ch + 10, { stroke: pen.tone("bad"), wide: 4 });
    });
    for (const who of [0, 1]) for (const lock of [0, 1]) {
      const p = m.link[who][lock];
      const waits = m.wait[who] === lock;
      const a = { x: xs[who] + col * (lock ? 0.75 : 0.25), y: top + 2 };
      const b = { x: xs[lock] + col * (who ? 0.75 : 0.25), y: cy - (m.stuck ? 8 : 3) };
      pen.arrow(a, b, { grow: ease(p), bend: "y", tone: m.stuck && waits ? "bad" : "fg", dash: waits });
    }
    if (m.fly) {
      const mid = (l) => ({ x: xs[l] + col - cs, y: cy + ch / 2 });
      pen.fly("10", mid(m.fly.who), mid(1 - m.fly.who), ease(m.fly.p), { size: cs * 0.85, arc: 0 });
    }
  },
};
