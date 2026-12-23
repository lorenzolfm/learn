// One value, one owner at a time, and what happens at the closing brace.
import { mix, mixAt, clamp } from "./kit.js";

export default {
  label: "A String changing owner and being dropped at the end of a scope",
  steps: [
    { at: [2], say: "A <code>String</code> is made, and <code>s</code> owns it." },
    { at: [3], say: "The inner braces open a new scope." },
    { at: [4], out: "", say: "<code>let t = s</code> hands the value over. It has one owner before and one owner after, and that’s now <code>t</code>.", takes: 1.3 },
    { at: [5], out: "hello", say: "<code>t</code> can use it. <code>s</code> can’t anymore." },
    { at: [6], out: "hello", say: "At the closing brace <code>t</code> goes out of scope, and the value it owns is dropped with it.", takes: 1.4 },
    { at: [7], out: "hello", say: "That’s why this line has to stay commented out: <code>s</code> has nothing to give." },
  ],
  draw(pen, s) {
    const d = pen.desk({ rows: 3, heads: 2, tallHeap: 0.36, maxRow: 62, aside: 44 });
    const { stack: a, heap: b } = d;
    const f = pen.field(b, { rows: 3, cols: 7, max: 66 });
    pen.strip(d.strip.x, d.strip.y, d.strip.w, d.strip.h, ["stack", "heap"], { fans: [
      { of: "stack", x: a.x - 6, y: a.y, h: a.h }, ...(d.side ? [] : [{ of: "heap", x: b.x - 6, y: f.y, h: f.h }]),
    ] });
    const head = pen.head(a.row);
    const open = s.on(1);
    const move = s.on(2);
    const shut = s.on(4, 0.45, 1);
    const drop = s.on(4, 0, 0.6);
    const yS = a.y + head;
    const yT = yS + a.row * 1.9;
    pen.text("main", a.x, a.y + head * 0.45, { size: clamp(a.row * 0.42, 13, 21), tone: "stack" });
    pen.cell(a.x, yS, a.w, a.row, { own: 1 - move, key: "s", text: move > 0.5 ? "moved" : "", ghost: 0.7, dash: true });
    pen.with(open * (1 - 0.7 * shut), () => {
      const pad = Math.min(12, a.row * 0.2);
      pen.box(a.x, yT - pad - a.row * 0.42, a.w, (a.row * 1.42 + pad * 2) * open, { stroke: pen.tone("dim"), wide: 2, dash: [6, 6] });
      pen.text("inner scope", a.x + pad + 2, yT - pad * 0.6 - a.row * 0.12, { size: clamp(a.row * 0.3, 12, 16), tone: "dim", weight: 500, alpha: open });
      pen.cell(a.x + pad, yT, a.w - pad * 2, a.row, { own: move * (1 - shut), key: "t", text: shut > 0.5 ? "gone" : move > 0.5 ? "" : "?", ghost: 0.7, alpha: s.on(1, 0.5, 1), dash: shut > 0.5 });
    });
    [..."hello"].forEach((l, i) => {
      const q = f.at(7 + i);
      const p = clamp(drop * 1.6 - i * 0.12);
      pen.cell(q.x, q.y, f.a + 1, f.a + 1, { of: "heap", own: 1 - p, text: l, size: f.a * 0.5, alpha: mix(1, 0.45, p), dash: p > 0.5 });
    });
    const from = mixAt({ x: a.x + a.w - 24, y: yS + a.row / 2 }, { x: a.x + a.w - 36, y: yT + a.row / 2 }, move);
    const q = f.at(7);
    pen.arrow(from, d.side ? { x: q.x - 3, y: q.y + f.a / 2 } : { x: q.x + f.a * 5 + 4, y: q.y + f.a / 2 }, { bend: d.side ? "x" : clamp(pen.W * 0.14, 44, 110), alpha: 1 - drop });
  },
};
