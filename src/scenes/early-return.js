// A sound function that today's borrow checker refuses.
import { clamp, ease } from "./kit.js";
import { stop, path } from "./lifetime-parts.js";

export default {
  label: "A borrow that is returned on one path and gets in the way on the other",
  code: false,
  values: { next: 0 },
  enter(s, i) { s.wish.next = i === 3 ? 1 : 0; s.freshen(); },
  steps: [
    { say: "If the <code>Vec</code> has a first element we return it. If it doesn’t, we add one. On the second path <code>s</code> doesn’t even exist." },
    { say: "On the first path <code>s</code> goes back to the caller, so the borrow has to last until after the function returns.", takes: 1.4 },
    { say: "But the signature gives that borrow <b>one</b> lifetime, and stable Rust applies it from the borrow onwards, on every path. So <code>v.push</code> finds <code>v</code> <b class=\"tint-bad\">still borrowed</b>.", takes: 1.4 },
    { say: "The next borrow checker keeps track of which path the borrow travels on, and lets the <code>push</code> through.",
      play: [
        { label: "Rust 1.100", pressed: (s) => !s.wish.next, run: (s) => { s.wish.next = 0; } },
        { label: "the next one", pressed: (s) => !!s.wish.next, run: (s) => { s.wish.next = 1; } },
      ] },
  ],
  draw(pen, s) {
    const { W, H } = pen;
    const wide = Math.min(W - 8, 820 * pen.big);
    const mid = W / 2;
    const size = clamp(Math.min(wide / 27, H / 13), 11, 22 * pen.big);
    const half = size * 1.05;
    const thick = clamp(size * 0.45, 6, 11);
    const y = (i) => half + 3 + ((H - half * 2 - 6) * i) / 3;
    const off = Math.min(wide * 0.26, 260 * pen.big);
    const L = mid - off;
    const R = mid + off;
    const need = s.on(1);
    const over = s.on(2) * (1 - ease(clamp(s.value("next"))));
    const seg = (a, b) => clamp((need - a) / (b - a));
    const o = { wide: thick };
    const branch = y(0) + half + (y(1) - y(0) - half * 2) * 0.4;
    path(pen, [{ x: L, y: y(0) + half }, { x: L, y: y(1) - half }], { ...o, lit: seg(0.66, 1) });
    path(pen, [{ x: L, y: y(1) + half }, { x: L, y: y(3) - half }], { ...o, lit: seg(0, 0.6) });
    path(pen, [{ x: R, y: y(0) + half }, { x: R, y: y(1) - half }], { ...o, lit: over, tone: "bad", dash: [thick * 1.6, thick * 1.1] });
    path(pen, [{ x: R, y: y(1) + half }, { x: R, y: y(2) - half }], {});
    path(pen, [{ x: R, y: y(2) + half }, { x: R, y: y(3) - half }], {});
    const word = { size: size * 0.95, tone: "dim", weight: 500 };
    pen.text("Some(s)", L - size, branch + size * 0.3, { ...word, align: "right" });
    pen.text("None", R + size, branch + size * 0.3, word);
    // The line where the function ends and the caller goes on.
    const edge = (y(2) + y(3)) / 2 - half * 0.2;
    pen.line({ x: mid - wide / 2, y: edge }, { x: mid + wide / 2, y: edge }, { tone: "line", dash: [6, 6] });
    pen.text("the caller", mid, edge + size * 0.95, { ...word, size: size * 0.8, align: "center" });
    stop(pen, { x: mid, y: y(0) }, "if let Some(s) = v.first()", { size, good: need, w: off * 2 + size * 6 });
    stop(pen, { x: L, y: y(1) }, "return s", { size, good: need });
    stop(pen, { x: R, y: y(1) }, "v.push(…)", { size, bad: clamp(over * 3 - 2), good: s.on(3) * ease(clamp(s.value("next"))) });
    stop(pen, { x: R, y: y(2) }, "&v[0]", { size });
    stop(pen, { x: L, y: y(3) }, "reads it", { size, good: need });
    stop(pen, { x: R, y: y(3) }, "reads it", { size });
  },
};
