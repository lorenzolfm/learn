// The borrow checker follows paths, not lines: a branch, then a loop.
import { clamp, ease, mix } from "./kit.js";
import { stop, path } from "./lifetime-parts.js";

const show = "println!(\"{r}\")";
export default {
  label: "The paths through a branch and a loop, and where a reference is still needed on them",
  code: false,
  values: { late: 0, fix: 0 },
  enter(s, i) { s.wish.late = i === 3 ? 1 : 0; s.wish.fix = i === 6 ? 1 : 0; s.freshen(); },
  steps: [
    { say: "The branch, drawn as a map. The compiler doesn’t know which way the program will go, so it checks both." },
    { say: "Start at the line that uses <code>r</code> and go back to the borrow. On those stretches <code>r</code> <b>may still be used</b>: that’s its lifetime.", takes: 1.6 },
    { say: "The other side isn’t part of it. When the program gets to <code>n += 1</code>, nobody is going to look at <code>r</code> anymore, so the write is fine." },
    { say: "Use <code>r</code> after the two sides meet again and its lifetime covers both of them. Now <code>n += 1</code> changes a value that’s <b class=\"tint-bad\">still borrowed</b>.",
      play: [
        { label: "print n", pressed: (s) => !s.wish.late, run: (s) => { s.wish.late = 0; } },
        { label: "print r", pressed: (s) => !!s.wish.late, run: (s) => { s.wish.late = 1; } },
      ] },
    { say: "The loop. If you read it from top to bottom, <code>n += 1</code> comes after the last use of <code>r</code>. Does it compile?", ask: { options: ["Yes", "No"], right: 1 } },
    { say: "It doesn’t. After the write the path goes back up, and the next lap <b class=\"tint-bad\">reads <code>r</code> again</b>.", takes: 1.8 },
    { say: "Borrow again at the end of each lap and there’s a hole around the write: the old address is never read again.",
      play: [{ label: "r = &n", pressed: (s) => !!s.wish.fix, run: (s) => { s.wish.fix = s.wish.fix ? 0 : 1; } }] },
  ],
  draw(pen, s) {
    const { W, H } = pen;
    const wide = Math.min(W - 8, 800 * pen.big);
    const mid = W / 2;
    const size = clamp(Math.min(wide / 25, H / 17), 11, 22 * pen.big);
    const half = size * 1.05;
    const thick = clamp(size * 0.45, 6, 11);
    const rows = (n) => (i) => half + 3 + ((H - half * 2 - 6) * i) / (n - 1);
    const loop = s.on(4);
    const late = ease(clamp(s.value("late")));
    pen.with(clamp(1 - loop * 2), () => {
      const y = rows(5);
      const used = s.on(1);
      const off = Math.min(wide * 0.27, 250 * pen.big);
      const A = { x: mid, y: y(0) }, B = { x: mid, y: y(1) }, C = { x: mid, y: y(2) };
      const L = { x: mid - off, y: y(3) }, R = { x: mid + off, y: y(3) }, E = { x: mid, y: y(4) };
      const lit = (a, b) => clamp((used - a) / (b - a));
      path(pen, [A, { x: B.x, y: B.y - half }], {});
      const o = { wide: thick };
      // With the late use the thick part grows back from the end.
      path(pen, [{ x: C.x - size * 2.2, y: C.y }, { x: L.x, y: C.y }, { x: L.x, y: L.y - half }], { ...o, lit: lit(0, 0.6) });
      path(pen, [{ x: B.x, y: B.y + half }, { x: C.x, y: C.y - half }], { ...o, lit: lit(0.6, 1) });
      const tail = clamp(late * 2);
      const top = clamp(late * 2 - 1);
      path(pen, [{ x: C.x + size * 2.2, y: C.y }, { x: R.x, y: C.y }, { x: R.x, y: R.y - half }], { ...o, lit: top });
      const down = (from, side) => path(pen, [{ x: from.x, y: from.y + half }, { x: from.x, y: E.y }, { x: E.x + side * (pen.measure(show, size) / 2 + size * 0.75), y: E.y }], { ...o, lit: tail });
      down(L, -1); down(R, 1);
      stop(pen, A, "let mut n = 1", { size });
      stop(pen, B, "let r = &n", { size, good: used });
      stop(pen, C, "if lucky", { size });
      stop(pen, L, show, { size, good: used });
      stop(pen, R, "n += 1", { size, good: s.during(2, 3), bad: clamp(late * 3 - 2) });
      stop(pen, E, show, { size, was: "println!(\"{n}\")", p: late, w: pen.measure(show, size) + size * 1.5, good: late });
    });
    pen.with(clamp(loop * 2 - 1), () => {
      const y = rows(5);
      const fix = ease(clamp(s.value("fix")));
      const round = s.on(5);
      const x = mid - Math.min(wide * 0.04, 40);
      const off = Math.min(wide * 0.36, 270 * pen.big);
      const N = [0, 1, 2, 3, 4].map((i) => ({ x, y: y(i) }));
      const o = { wide: thick };
      const between = (i, lit) => path(pen, [{ x, y: N[i].y + (i === 3 ? half : half) }, { x, y: N[i + 1].y - half }], { ...o, lit });
      const seg = (a, b) => clamp((round - a) / (b - a));
      const test = "while n < 3";
      const side = pen.measure(test, size) / 2 + size * 0.75;
      between(0, seg(0.12, 0.25));
      between(1, seg(0, 0.12));
      between(2, seg(0.85, 1) * (1 - fix));
      // The way back up. Without the extra line it starts right at the write.
      const out = x + off;
      path(pen, [{ x: x + side, y: N[1].y }, { x: out, y: N[1].y }, { x: out, y: N[2].y - half }], {});
      stop(pen, { x: out, y: N[2].y }, "}", { size });
      const low = mix(N[3].y + half * 1.9, N[4].y, fix);
      const left = x - off;
      const from = mix(x, x - pen.measure("r = &n", size) / 2 - size * 0.75, fix);
      const start = fix > 0.5 ? [{ x: from, y: low }] : [{ x, y: N[3].y + half }, { x, y: low }];
      path(pen, [...start, { x: left, y: low }, { x: left, y: N[1].y }, { x: x - side, y: N[1].y }], { ...o, lit: seg(0.2, 0.9) });
      pen.with(clamp(fix * 2 - 1), () => between(3, 0));
      stop(pen, N[0], "let mut r = &n", { size, was: "let r = &n", p: fix, w: pen.measure("let mut r = &n", size) + size * 1.5, good: round });
      stop(pen, N[1], test, { size });
      stop(pen, N[2], show, { size, good: round });
      stop(pen, N[3], "n += 1", { size, bad: clamp(round * 6 - 5) * (1 - fix), good: fix });
      stop(pen, N[4], "r = &n", { size, alpha: clamp(fix * 2 - 1), good: 1 });
    });
  },
};
