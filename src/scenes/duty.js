// A condition the compiler can't check climbs the calls until somebody meets it.
import { clamp, mix, ease, part } from "./kit.js";

export default {
  label: "A safety condition passed from an unsafe function to its caller",
  values: { bare: 0 },
  enter(s, i) { if (i < 4) { s.wish.bare = 0; s.freshen(); } },
  off: (s) => (s.shown === 4 && s.wish.bare ? [7, 8, 9] : []),
  steps: [
    { at: [3], say: "Reading through a raw pointer comes with a condition: here, <code>i</code> has to be less than the length. The compiler can’t check it, so somebody else has to." },
    { at: [1], say: "<code>at</code> can’t tell if it’s true, since it doesn’t know where <code>i</code> came from. So it becomes an <code>unsafe fn</code>: it hands the condition to whoever calls it.", takes: 1.4 },
    { at: [7, 8, 9, 10, 11], say: "<code>last</code> does know. The list isn’t empty at this point, so the last position exists. Its <code>unsafe</code> block says the condition is met.", takes: 1.4 },
    { at: [15], say: "The condition stops there. <code>main</code> never hears about it, and there’s nothing it could pass to <code>last</code> that would go wrong." },
    { at: [11], say: "Take the check out and everything still compiles. The block goes on saying the condition is met, but now an empty list makes it a <b class=\"tint-bad\">lie</b>.",
      play: [{ label: "Remove the check", name: (s) => (s.wish.bare ? "Put the check back" : "Remove the check"), run: (s) => { s.wish.bare = s.wish.bare ? 0 : 1; } }] },
  ],
  draw(pen, s) {
    const { W, H } = pen;
    const w = Math.min(W - 4, 600 * pen.big);
    const x = (W - w) / 2;
    // Three calls, one below the other, with room for an arrow between them.
    const unit = Math.min(H / 12.6, 62 * pen.big);
    const name = clamp(unit * 0.44, 13, 22);
    const head = Math.max(name * 1.5, unit * 0.8);
    const high = (H - 2 - head * 3) / 3.9;
    const body = Math.min(high, unit * 2.2);
    const gap = Math.min(body * 0.42, 44);
    const used = head * 3 + body * 3 + gap * 2;
    const y0 = Math.max(0, (H - used) / 2);
    const y = (i) => y0 + i * (head + body + gap) + head;
    const pad = clamp(body * 0.12, 4, 16);
    const cw = (w - pad * 3) / 2;
    const ch = body - pad * 2;
    const size = clamp(Math.min(ch * 0.34, cw / 11.5), 11, 22);
    const bare = ease(s.value("bare")) * part(s.t, 3.5, 4);
    const left = x + pad;
    const right = x + pad * 2 + cw;

    const names = [["fn main", ""], ["fn last", ""], ["unsafe fn at", ""]];
    names.forEach(([n], i) => {
      const lit = [s.on(3), s.on(1), 1][i];
      pen.with(mix(0.45, 1, lit), () => {
        pen.text(n, x, y(i) - head * 0.48, { size: name, tone: "stack" });
        pen.box(x, y(i), w, body, { fill: pen.tone("stack-fill", 0.1), stroke: pen.tone("stack"), wide: 2 });
      });
    });
    // The arrows run to the right of the names they pass.
    const ax = left + cw * 0.86;
    const call = (i, p) => pen.arrow({ x: ax, y: y(i) + body }, { x: ax, y: y(i + 1) - 3 }, { grow: 1, bend: "y", alpha: p, wide: 2.5 });
    call(0, mix(0.35, 1, s.on(3)));
    call(1, mix(0.35, 1, s.on(1)));

    pen.cell(left, y(0) + pad, cw, ch, { text: "last(v)", size, alpha: mix(0.45, 1, s.on(3)) });
    const check = s.on(2, 0, 0.5);
    pen.cell(left, y(1) + pad, cw, ch, { own: check * (1 - bare), text: bare > 0.5 ? "no check" : "v isn’t empty", size, alpha: mix(0.45, 1, check), dash: true });
    pen.cell(left, y(2) + pad, cw, ch, { text: "*pointer", size });

    // The condition: hollow while it is open, solid once somebody meets it.
    const up = s.on(1);
    const met = s.on(2, 0.45, 1);
    const ty = mix(y(2), y(1), up) + pad;
    const own = met * (1 - bare);
    const tag = (yy, solid, bad, alpha = 1) => pen.with(alpha, () => {
      pen.box(right, yy, cw, ch, { fill: pen.tone("well") });
      pen.box(right, yy, cw, ch, { fill: pen.tone("fg", solid), stroke: pen.tone("fg", 1, "bad", bad), wide: 3, dash: solid < 0.5 ? [7, 6] : undefined });
      const lines = [["i < v.len()", -0.62], [bad > 0.5 ? "not true" : solid > 0.5 ? "met here" : "who checks?", 0.68]];
      for (const [str, dy] of lines) pen.text(str, right + cw / 2, yy + ch / 2 + dy * size, { size: dy > 0 ? size * 0.88 : size, align: "center", tone: bad > 0.5 ? "bad" : "fg", other: "well", p: solid, weight: dy > 0 ? 500 : 600 });
    });
    if (up > 0) pen.with(up, () => {
      pen.box(right, y(2) + pad, cw, ch, { stroke: pen.tone("dim", 0.6), wide: 2, dash: [4, 6] });
      pen.text("caller’s job", right + cw / 2, y(2) + pad + ch / 2, { size: size * 0.9, tone: "dim", align: "center", weight: 500, alpha: part(up, 0.6, 1) });
    });
    tag(ty, own, bare);
    const calm = s.on(3);
    pen.text("nothing to check", right + cw / 2, y(0) + pad + ch / 2, { size: size * 0.9, tone: "dim", align: "center", weight: 500, alpha: calm * (1 - bare) });
    pen.text("v can be empty", right + cw / 2, y(0) + pad + ch / 2, { size: size * 0.9, tone: "bad", align: "center", weight: 600, alpha: calm * bare });
  },
};
