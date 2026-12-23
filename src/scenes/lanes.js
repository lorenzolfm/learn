// Lanes of time, shared by the drawings about waiting: a name, then bars.
import { clamp } from "./kit.js";

// rows: [{ name, y?, bars: [{ a, b, of, own, text, tone, alpha }], alpha }], times in ms.
// now hides what hasn't happened yet.
export function lanes(pen, { rows, span, now = span, marks = [], top = 0, high = pen.H, max = 58 }) {
  const size = clamp(pen.W * 0.026, 12, 20 * Math.min(pen.big, 1.2));
  const left = Math.max(...rows.map((r) => pen.measure(r.name, size))) + size * 1.2;
  const right = size * 2;
  const wide = pen.W - left - right;
  const foot = size * 2.2;
  const deep = Math.max(...rows.map((r, i) => (r.y ?? i) + 1));
  const row = Math.min((high - foot) / deep, max * pen.big);
  const y0 = top + Math.max(0, (high - foot - row * deep) / 2);
  const x = (t) => left + (t / span) * wide;
  const bar = row * 0.62;
  const base = y0 + row * deep + 4;
  for (const t of marks) {
    pen.line({ x: x(t), y: y0 }, { x: x(t), y: base }, { tone: "line", wide: 1.5 });
    pen.text(t === marks.at(-1) ? `${t} ms` : String(t), x(t), base + size * 0.8, { size: size * 0.8, tone: "dim", align: "center", weight: 500 });
  }
  rows.forEach((r, i) => {
    const y = y0 + (r.y ?? i) * row + row / 2;
    pen.with(r.alpha ?? 1, () => {
      pen.text(r.name, 0, y, { size, tone: r.tone ?? "fg" });
      for (const b of r.bars) {
        const end = Math.min(b.b, now);
        if (end <= b.a) continue;
        pen.cell(x(b.a), y - bar / 2, Math.max(3, x(end) - x(b.a)), bar, { of: b.of ?? "stack", own: b.own ?? 1, alpha: b.alpha ?? 1, text: end >= b.b ? b.text ?? "" : "", size: Math.min(size * 0.85, bar * 0.6) });
      }
    });
  });
  return { x, y: (i) => y0 + i * row + row / 2, bar, row, size, base, left };
}
