// A pointer into a popped frame, and the next call that lands on the same bytes.
import { mix, part, ease } from "./kit.js";

export default {
  label: "A pointer into a stack frame that has been popped",
  values: { call: 1 },
  off: (s) => (s.wish.call ? [] : [16]),
  enter(s, i) { if (i < 5 && !s.wish.call) { s.wish.call = 1; s.values.call = 1; s.freshen(); } },
  steps: [
    { at: [14], say: "<code>main</code> has a pointer, <code>p</code>, and nothing in it yet." },
    { at: [15, 6], say: "It calls <code>leak</code>, which puts a 42 in a variable of its own." },
    { at: [7, 15], say: "<code>leak</code> returns the address of <code>x</code> and its frame is popped. The 42 is still there, but <code class=\"tint-bad\">p</code> points at memory nobody owns.", takes: 1.5 },
    { at: [16], say: "Next, <code>overwrite</code> is called. What will <code>*p</code> be after that?", ask: { options: ["42", "99"], right: 1 } },
    { at: [16, 11], say: "Its frame lands exactly where <code>leak</code>’s was, and <code>y</code> sits on the bytes that used to be <code>x</code>.", takes: 1.3 },
    { at: [17], out: (s) => (s.wish.call ? "99" : "42"), say: "So a pointer to <code>x</code> reads <code>y</code>. Take the call away and the dead 42 comes back.",
      play: [{ label: "Comment out overwrite()", pressed: (s) => !s.wish.call, run: (s) => { s.wish.call = s.wish.call ? 0 : 1; } }] },
  ],
  draw(pen, s) {
    const bend = pen.W < 520 ? 46 : 96;
    const d = pen.solo({ rows: 2, heads: 2, gap: 26, maxRow: 84, spare: bend + 14 });
    const { x, w, row, gap } = d;
    const y2 = d.y + pen.head(row) + row + gap;
    pen.strip(d.strip.x, d.strip.y, d.strip.w, d.strip.h, ["stack"], { fans: [{ of: "stack", x: x - 8, y: d.y, h: d.used }] });
    const given = s.on(2, 0, 0.5);
    const over = s.on(4) * s.value("call");
    const popped = s.on(2, 0.5, 1) * (1 - s.on(4, 0, 0.5)) + s.on(5, 0, 0.4);
    const dead = s.on(5) > 0 ? 1 : popped;
    const late = over > 0.5;
    pen.frame(x, d.y, w, row, { name: "main", rows: [{ k: "p", v: given > 0.5 ? "" : "?", own: given }] });
    pen.frame(x, y2, w, row, { name: late ? "overwrite" : "leak", note: "popped", grow: s.on(1, 0, 0.6), live: 1 - Math.min(1, dead), rows: [
      { k: late ? "y" : "x", v: "", own: s.on(1, 0.5, 1) },
    ] });
    const at = pen.slot(x, y2, w, row, 0);
    const size = Math.min(row * 0.5, 34);
    const solid = 1 - Math.min(1, dead);
    const turn = Math.abs(over - 0.5) * 2;
    if (s.on(1) > 0.5) {
      const { ctx } = pen;
      ctx.save();
      ctx.translate(at.x, at.y);
      ctx.scale(1, over > 0 && over < 1 ? Math.max(0.05, turn) : 1);
      pen.text(late ? "99" : "42", 0, 0, { size, align: "center", tone: "stack", other: "on-fill", p: solid, alpha: part(s.on(1), 0.5, 1) });
      ctx.restore();
    }
    pen.arrow({ x: x + w - 26, y: pen.slot(x, d.y, w, row, 0).y }, { x: x + w + 3, y: at.y }, { bend, grow: given, tone: "fg", other: "bad", p: Math.min(1, s.on(2, 0.5, 1)), dash: s.on(2) > 0.6 });
    const read = s.on(5, 0.35, 1);
    if (read > 0 && read < 1) pen.fly(late ? "99" : "42", at, { x: x + w * 0.4, y: mix(at.y, pen.H + 30, ease(read)) }, read, { size: size * 0.8, arc: 0 });
  },
};
