// When memory comes and goes, drawn against time.
import { mix, clamp, part } from "./kit.js";

const free = [0.42, 0.56, 0.7, 0.92];
const step = (by) => (s) => { const i = clamp(free.indexOf(s.wish.free) + by, 0, 3); s.wish.free = free[i]; };
const play = () => [
  { label: "Free it earlier", off: (s) => s.wish.free === free[0], run: step(-1) },
  { label: "Free it later", off: (s) => s.wish.free === free[3], run: step(1) },
];
export default {
  label: "Lifetimes of static, stack and heap data over time",
  values: { free: 0.56 },
  steps: [
    { say: "Time runs to the right. <b class=\"tint-static\">Static data</b> is there before <code>main</code> starts, and it outlasts everything." },
    { say: "On the <b class=\"tint-stack\">stack</b>, a value lives from a push to a pop. You can read both off the code." },
    { say: "On the <b class=\"tint-heap\">heap</b>, it lives until somebody frees it. Nothing in the source says when that is.", play: play() },
    { say: "Now draw the pointer’s life under the value’s. Wherever the pointer’s is longer, you have <b class=\"tint-bad\">the bug</b>. Both C programs on this page have it.", play: play() },
  ],
  draw(pen, s) {
    const { W, H } = pen;
    const narrow = W < 620;
    const size = clamp(H * 0.075, 18, 38);
    const left = narrow ? 2 : size * 5.4;
    const w = W - left - 6;
    const at = (t) => left + t * w;
    const bug = s.on(3);
    const base = H - 30;
    const rows = narrow ? 4 : 4;
    const pitch = (base - 8) / rows;
    const h = clamp(pitch * (narrow ? 0.34 : 0.46), 14, 58);
    const y = (i) => 8 + i * pitch + (narrow ? size * 1.15 : (pitch - h) / 2);
    const name = (str, i, of, alpha) => pen.text(str, narrow ? left : left - 24, narrow ? y(i) - size * 0.56 : y(i) + h / 2, { size: narrow ? size * 0.9 : size, face: "read", weight: 500, tone: of, align: narrow ? "left" : "right", alpha });
    const tag = (str, t, i, alpha, align = "center") => pen.text(str, at(t), y(i) + h + 13, { size: 14, tone: "dim", weight: 500, align, alpha });
    const born = 0.1;

    pen.box(left, base, w, 2, { fill: pen.tone("dim") });
    pen.text("time", at(1), base + 17, { size: 15, tone: "dim", align: "right", weight: 500 });
    for (const [t, str] of [[born, "main starts"], [0.985, ""]]) {
      pen.box(at(t), 0, 1.5, base, { fill: pen.tone("line") });
      pen.text(str, at(t), base + 17, { size: 15, tone: "dim", align: narrow ? "left" : "center", weight: 500 });
    }
    const quiet = 1 - 0.72 * bug;
    pen.with(quiet, () => {
      name("Static", 0, "static", 1);
      pen.box(at(0), y(0), w * 0.985, h, { fill: pen.tone("static-fill") });
      const one = s.on(1);
      name("Stack", 1, "stack", part(one, 0, 0.3));
      const bar = (a, b, from, to) => { const p = part(one, from, to); pen.box(at(a), y(1), (b - a) * w * p, h, { fill: pen.tone("stack-fill") }); if (narrow && from) return; tag("push", a, 1, part(p, 0, 0.2), "left"); tag("pop", b, 1, part(p, 0.9, 1), "right"); };
      bar(0.18, 0.44, 0, 0.5);
      bar(0.6, 0.76, 0.6, 1);
    });
    const two = s.on(2);
    const end = s.value("free");
    const a = 0.26;
    name(bug > 0.5 ? "Value" : "Heap", 2, "heap", part(two, 0, 0.3));
    const grown = mix(a, end, part(two, 0.1, 1));
    pen.box(at(a), y(2), at(grown) - at(a), h, { fill: pen.tone("heap-fill"), alpha: two > 0 ? 1 : 0 });
    if (two) { tag("alloc", a, 2, part(two, 0.1, 0.4), "left"); tag("free", end, 2, part(two, 0.9, 1), "right"); }
    const last = 0.86;
    const start = 0.3;
    name("Pointer", 3, "fg", part(bug, 0, 0.4));
    const run = mix(start, last, part(bug, 0.2, 1));
    const safe = Math.min(run, end);
    pen.box(at(start), y(3) + h * 0.3, at(safe) - at(start), h * 0.4, { fill: pen.tone("fg"), alpha: bug ? 1 : 0 });
    if (run > end) {
      pen.box(at(end), y(3) + h * 0.3, at(run) - at(end), h * 0.4, { fill: pen.tone("bad") });
      pen.box(at(end), y(2), at(run) - at(end), y(3) + h * 0.7 - y(2), { fill: pen.tone("bad", 0.16) });
      pen.text("dangling", (at(end) + at(run)) / 2, y(2) + h / 2, { size: clamp((at(run) - at(end)) / 6.5, 11, 24), tone: "bad", align: "center", alpha: part(run - end, 0.03, 0.12) });
    }
  },
};
