// What the Lifetimes drawings share. Two ways of drawing a stretch of code:
//   a listing with bands beside it: a wide band is how long a value lives, a
//   thin rail is how long a reference has to stay valid, and it has to fit in,
//   a map of the paths a program can take, where a thick path is a stretch
//   from which the reference may still be used.
import { clamp, mix } from "./kit.js";

// The code, drawn here so that the bands line up with its lines. `beside` is
// the room the bands need; code and bands are centred in the area together.
export function listing(pen, { x, y, w, h }, lines, { cap = 19, high = 2.4, beside = 0, left = false } = {}) {
  const long = Math.max(...lines.map((l) => l.length));
  const unit = pen.measure("0".repeat(20), 20, "mono", 500) / 400;
  const size = Math.min((w - beside) / (long * unit), h / lines.length / 1.42, cap * pen.big);
  const row = Math.min(h / lines.length, size * high);
  if (!left) x += Math.max(0, (w - beside - long * unit * size) / 2);
  y += Math.max(0, (h - row * lines.length) / 2);
  const at = (n) => y + (n - 0.5) * row;
  const right = x + long * unit * size;
  return {
    size, row, at, x, right, y, h: row * lines.length,
    mark: (n, tone = "fg", alpha = 1) => pen.box(x - 4, at(n) - row / 2, right - x + 8, row, { fill: pen.tone(tone, tone === "bad" ? 0.26 : 0.12), alpha }),
    line: (n, str, o = {}) => pen.text(str, x, at(n), { size, weight: 500, ...o }),
    col: (str) => x + str.length * unit * size,
  };
}

// How long a value lives.
export function band(pen, x, y1, y2, w, { of = "stack", name = "", size = 14, alpha = 1, grow = 1, up = 0, down = 0 } = {}) {
  pen.box(x - w / 2, y1, w, (y2 - y1) * grow, { fill: pen.tone(`${of}-fill`), alpha });
  // Stripes: it goes on before or after what the drawing shows.
  for (let n = 0; n < 3; n++) {
    const o = { fill: pen.tone(`${of}-fill`) };
    pen.box(x - w / 2, y1 - 6 - n * 7, w, 3, { ...o, alpha: alpha * up * (0.75 - n * 0.22) });
    pen.box(x - w / 2, y2 + 3 + n * 7, w, 3, { ...o, alpha: alpha * down * (0.75 - n * 0.22) });
  }
  if (name) pen.text(name, x, y1 - size * 0.95, { size, tone: of, align: "center", alpha });
}

// How long a reference has to stay valid. Past `limit` the value is gone; hot
// turns that part from an open question into a mistake.
export function rail(pen, x, y1, y2, { limit = Infinity, wide = 6, tone = "on-fill", alpha = 1, hot = 1 } = {}) {
  if (alpha <= 0.004 || y2 - y1 < 0.5) return;
  const inside = Math.min(y2, Math.max(y1, limit));
  pen.box(x - wide / 2, y1, wide, inside - y1, { fill: pen.tone(tone), alpha });
  pen.dot(x, y1, wide * 1.15, { tone, alpha });
  if (y2 > limit) {
    const red = pen.tone("dim", 1, "bad", hot);
    pen.box(x - wide * 0.8, inside, wide * 1.6, y2 - inside, { fill: red, alpha });
    pen.box(x - wide * 1.9, y2 - wide / 2, wide * 3.8, wide, { fill: red, alpha });
  } else pen.box(x - wide * 1.5, y2 - wide / 2, wide * 3, wide, { fill: pen.tone(tone), alpha });
}

// One line of code as a stop on the map.
export function stop(pen, c, str, { size, bad = 0, good = 0, alpha = 1, was = "", p = 1, w = 0, bare = false } = {}) {
  const wide = w || pen.measure(str, size, "mono", 600) + size * 1.5;
  const high = size * 2.1;
  pen.with(alpha, () => {
    pen.box(c.x - wide / 2, c.y - high / 2, wide, high, { fill: pen.tone("well") });
    if (!bare) {
      pen.box(c.x - wide / 2, c.y - high / 2, wide, high, { stroke: pen.tone("dim") });
      pen.box(c.x - wide / 2, c.y - high / 2, wide, high, { fill: pen.tone("fg", 0.12), stroke: pen.tone("fg"), wide: 3, alpha: good });
      pen.box(c.x - wide / 2, c.y - high / 2, wide, high, { fill: pen.tone("bad", 0.26), stroke: pen.tone("bad"), wide: 4, alpha: bad });
    }
    if (was) pen.text(was, c.x, c.y, { size, align: "center", alpha: 1 - p });
    pen.text(str, c.x, c.y, { size, align: "center", alpha: was ? p : 1, tone: bare ? "dim" : "fg" });
  });
}

// A path through some points. lit thickens it from its end backwards, the way
// the compiler finds out where a reference is still needed.
export function path(pen, pts, { lit = 0, tone = "fg", alpha = 1, wide = 8, dash } = {}) {
  if (alpha <= 0.004) return;
  const { ctx } = pen;
  const far = pts.slice(1).map((p, i) => Math.hypot(p.x - pts[i].x, p.y - pts[i].y));
  const total = far.reduce((a, b) => a + b, 0);
  const a = pts.at(-2);
  const b = pts.at(-1);
  const angle = Math.atan2(b.y - a.y, b.x - a.x);
  const trace = (list, colour, thick, lines) => {
    ctx.strokeStyle = colour; ctx.lineWidth = thick; ctx.lineJoin = "round";
    ctx.setLineDash(lines ?? []);
    ctx.beginPath(); list.forEach((p) => ctx.lineTo(p.x, p.y)); ctx.stroke(); ctx.setLineDash([]);
  };
  const head = (colour, long) => {
    ctx.save(); ctx.fillStyle = colour; ctx.translate(b.x, b.y); ctx.rotate(angle);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-long, -long * 0.55); ctx.lineTo(-long, long * 0.55); ctx.closePath(); ctx.fill(); ctx.restore();
  };
  const back = (d) => ({ x: b.x - Math.cos(angle) * d, y: b.y - Math.sin(angle) * d });
  ctx.save();
  ctx.globalAlpha *= alpha;
  trace([...pts.slice(0, -1), back(7)], pen.tone("dim"), 2);
  head(pen.tone("dim"), 10);
  if (lit > 0.004) {
    const long = wide * 2.1;
    const list = [back(long * 0.8)];
    let left = total * lit;
    for (let i = pts.length - 1; i > 0 && left > 0; i--) {
      const d = far[i - 1];
      const q = clamp(left / d);
      list.push({ x: mix(pts[i].x, pts[i - 1].x, q), y: mix(pts[i].y, pts[i - 1].y, q) });
      left -= d;
    }
    ctx.globalAlpha *= clamp(lit * 5);
    trace(list, pen.tone(tone), wide, dash);
    head(pen.tone(tone), long);
  }
  ctx.restore();
}
