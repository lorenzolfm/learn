// The same two lines, value and pointer, under each of the three ways out.
import { mix, clamp, part } from "./kit.js";

export default {
  label: "Three ways to keep a pointer from outliving its value",
  steps: [
    { say: "Trust the programmer, and the value ends wherever they wrote <code>free</code>. When that’s too early, the pointer <b class=\"tint-bad\">dangles</b>." },
    { say: "With a garbage collector the value lives for as long as something points at it. The price is the program stopping now and then to find out.", takes: 1.4 },
    { say: "Rust compares the two lines before there’s a program at all. A pointer that would outlive its value doesn’t compile, so none of this ever runs.", takes: 1.4 },
  ],
  draw(pen, s) {
    const { W, H } = pen;
    const narrow = W < 620;
    const size = clamp(H * 0.08, 18, 40);
    const left = narrow ? 2 : size * 5.4;
    const w = W - left - 6;
    const at = (t) => left + t * w;
    const pitch = (H - 34) / 3;
    const h = clamp(pitch * (narrow ? 0.4 : 0.44), 16, 70);
    const y = (i) => i * pitch + (narrow ? size * 1.25 : (pitch - h) / 2);
    const name = (str, i, of) => pen.text(str, narrow ? left : left - 24, narrow ? y(i) - size * 0.58 : y(i) + h / 2, { size: narrow ? size * 0.9 : size, face: "read", weight: 500, tone: of, align: narrow ? "left" : "right" });
    const gc = s.on(1) ;
    const rust = s.on(2);
    const own = 1 - rust;
    const a = 0.12;
    const last = 0.82;
    const end = mix(mix(0.46, 0.93, gc), 0.46, rust);
    const line = (t0, t1, i, of, thin = 0, solid = own) => {
      const yy = y(i) + h * thin;
      pen.box(at(t0), yy, at(t1) - at(t0), h * (1 - 2 * thin), { fill: pen.tone(of === "fg" ? "fg" : `${of}-fill`, solid), stroke: pen.tone(of), wide: 2, dash: solid < 0.5 ? [7, 6] : undefined });
    };
    name("Program", 0, "code");
    name("Value", 1, "heap");
    name("Pointer", 2, "fg");
    // The program itself, with the collector's pauses cut out of it.
    line(0, 0.985, 0, "code", 0.12);
    for (const t of [0.3, 0.58, 0.88]) {
      const p = part(gc, 0.3, 1) * (1 - rust);
      const ww = 0.05 * w * p;
      if (ww < 1) continue;
      pen.box(at(t) - ww / 2, y(0) - 2, ww, h + 4, { fill: pen.tone("well") });
      pen.text("pause", at(t), y(0) + h + 14, { size: 14, tone: "dim", align: "center", weight: 500, alpha: p });
    }
    line(a, end, 1, "heap");
    line(0.16, Math.min(last, end), 2, "fg", 0.28);
    if (end < last) {
      const wrong = clamp(1 - gc + rust);
      pen.with(wrong, () => {
        pen.box(at(end), y(2) + h * 0.28, at(last) - at(end), h * 0.44, { fill: pen.tone("bad", mix(0.25, 1, own)), stroke: pen.tone("bad"), wide: 2 });
        pen.box(at(end), y(1), at(last) - at(end), y(2) + h * 0.72 - y(1), { fill: pen.tone("bad", 0.14) });
        const word = { size: Math.min(clamp(w * 0.03, 14, 26), (at(last) - at(end) - 8) / pen.measure("doesn’t compile", 1)), tone: "bad", align: "center" };
        const x = (at(end) + at(last)) / 2;
        pen.text("dangling", x, y(1) + h / 2, { ...word, alpha: 1 - part(rust, 0, 0.5) });
        pen.text("doesn’t compile", x, y(1) + h / 2, { ...word, alpha: part(rust, 0.5, 1) });
      });
    }
    pen.text(gc > 0.5 && rust < 0.5 ? "collected" : "freed", at(end), y(1) + h + 14, { size: 14, tone: "dim", weight: 500, align: "right", alpha: own });
  },
};
