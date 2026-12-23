// At the closing brace values are dropped, the last one declared first.
import { clamp, ease } from "./kit.js";

export default {
  label: "Two values dropped at the end of main, in reverse order",
  steps: [
    { at: [10], say: "<code>_a</code> is made first." },
    { at: [11], say: "Then <code>_b</code>." },
    { at: [12], out: "end of main", say: "<code>main</code> has nothing left to do." },
    { at: [13], out: "end of main", say: "Here’s the closing brace. Which one is dropped first?", ask: { options: ["_a", "_b"], right: 1 } },
    { at: [13, 5], out: "end of main\ndropping b", say: "The last one in: <code>_b</code>." },
    { at: [13, 5], out: "end of main\ndropping b\ndropping a", say: "Then <code>_a</code>. Nobody wrote either of these calls. The compiler put them there." },
  ],
  draw(pen, s) {
    const d = pen.solo({ rows: 2, heads: 1, maxRow: 104 });
    const { x, w, row } = d;
    pen.strip(d.strip.x, d.strip.y, d.strip.w, d.strip.h, ["stack"], { fans: [{ of: "stack", x: x - 8, y: d.y, h: d.used }] });
    const head = pen.head(row);
    pen.text("main", x, d.y + head * 0.45, { size: clamp(row * 0.36, 14, 24), tone: "stack" });
    [["_a", 1, s.on(5), "Noisy(\"a\")"], ["_b", s.on(1), s.on(4), "Noisy(\"b\")"]].forEach(([k, born, gone, v], i) => {
      const made = i ? born : 1;
      pen.cell(x, d.y + head + i * row, w, row + 1, { own: ease(made) * (1 - gone), key: k, text: made > 0.5 ? v : "?", size: clamp(row * 0.34, 13, 26), dash: gone > 0.5, ghost: gone > 0.5 ? 0.55 : 0.9 });
      const flash = gone * (1 - gone) * 4;
      pen.box(x - 5, d.y + head + i * row - 5, w + 10, row + 11, { stroke: pen.tone("fg"), wide: 4, alpha: flash });
    });
  },
};
