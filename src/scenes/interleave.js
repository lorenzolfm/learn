// What the drawings about threads share: two threads left and right, each with
// the list of what it's about to do, and the order in which it all happened.
import { clamp } from "./kit.js";

// The biggest size, up to max, at which every text still fits in w.
export const fit = (pen, texts, w, max) => {
  const widest = Math.max(...[texts].flat().map((t) => pen.measure(t, 100)));
  return Math.min(max, (w / widest) * 100);
};

// A thread: its name, how it's doing, and its lines of code.
// ops: [{ text, done, now }], done and now from 0 to 1.
export const thread = (pen, { x, y, w, row, name, state = "", bad = 0, ops, size, alpha = 1 }) => {
  const head = clamp(row * 0.46, 12, 24);
  pen.with(alpha, () => {
    pen.text(name, x, y + row * 0.45, { size: Math.min(head, fit(pen, name, w * 0.52, 24)), tone: "stack" });
    if (state) pen.text(state, x + w, y + row * 0.45, { size: Math.min(head * 0.86, fit(pen, "waiting", w * 0.38, 24)), tone: "dim", other: "bad", p: bad, align: "right" });
    ops.forEach((op, i) => {
      const top = y + row * (1 + i);
      if (op.now) pen.box(x, top, w, row, { fill: pen.tone("fg", 0.12 * op.now) });
      pen.text(op.text, x + size * 0.6, top + row / 2, { size, tone: "dim", other: op.wrong ? "bad" : "fg", p: Math.max(op.done ?? 0, op.now ?? 0) });
    });
  });
};

// How far a list of turns has got: the ones that are over, and the running one.
export const turns = (seq, k) => seq.map((who, i) => ({ who, p: clamp(k - i) })).filter((t) => t.p > 0.001);

// Lets a scene's last step collect turns from the reader. The drawing plays them
// back from s.seq, and s.values.k says how far it is.
export const reset = (s, seq = []) => { s.seq = seq; s.wish.k = s.values.k = seq.length; };
export const take = (s, who) => { s.seq = [...s.seq, who]; s.wish.k = s.seq.length; };
