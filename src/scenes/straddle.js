// Values around the point where one cache line ends and the next one begins.
import { clamp, mix, ease, part } from "./kit.js";

const FROM = 56;
const N = 16;
const move = (s, at) => { s.wish.at = clamp(at, FROM, FROM + N - s.wish.size); };
const resize = (n) => ({ label: `u${n * 8}`, pressed: (s) => s.wish.size === n, run: (s) => { s.wish.size = n; move(s, s.wish.at); } });
export default {
  label: "A value sliding across the edge between two cache lines",
  values: { at: 64, size: 4 },
  enter(s, i) { if (i < 4) { s.wish.at = s.values.at = 64; s.wish.size = s.values.size = 4; s.freshen(); } },
  steps: [
    { say: "The CPU moves memory around in <b>cache lines</b> of 64 bytes. Here’s where the first one ends and the second one begins." },
    { say: "A <code>u32</code> at address 60. That’s a multiple of 4, so it’s <b>aligned</b>, and it ends exactly where the line ends." },
    { say: "One byte further it’s <b class=\"tint-bad\">misaligned</b>, and a piece of it is on the other line. The CPU has to fetch both to read a single number." },
    { say: "At the next multiple of 4 it’s whole again. Since 64 is a multiple of 4, an aligned <code>u32</code> can’t end up in two lines." },
    { say: "Slide it around. A misaligned value may still fit in one line. An aligned one always does.",
      play: [
        { label: "← 1 byte", off: (s) => s.wish.at <= FROM, run: (s) => move(s, s.wish.at - 1) },
        { label: "1 byte →", off: (s) => s.wish.at >= FROM + N - s.wish.size, run: (s) => move(s, s.wish.at + 1) },
        resize(2), resize(4), resize(8),
      ] },
  ],
  draw(pen, s) {
    const { W, H } = pen;
    const free = s.t > 3.999;
    const at = free ? s.value("at") : 60 + s.on(2) + 3 * s.on(3);
    const size = free ? s.wish.size : 4;
    const rest = Math.round(at);
    const here = s.on(1);
    const long = W > 640;
    const strip = W < 520 ? 12 : 22;
    const left = strip + (W < 520 ? 20 : clamp(W * 0.05, 34, 64));
    const cols = long ? N : 8;
    const gap = long ? clamp(W * 0.03, 16, 40) : 0;
    const u = Math.min((W - left - gap - 8) / cols, 92);
    const h = clamp(u * 1.25, 30, long ? 110 : H * 0.16);
    const small = clamp(u * 0.3, 11, 20);
    const pitch = h + small * 6;
    const used = (long ? h : h + pitch) + small * 11;
    const wide = u * cols + gap;
    const x0 = left + Math.max(0, (W - left - 8 - wide) / 2);
    const y0 = Math.max(small * 3.2, (H - used) / 2 + small * 3);
    // Where byte n sits. Between two bytes it's on its way from one to the other.
    const spot = (n) => long
      ? { x: x0 + (n - FROM) * u + (n >= 64 ? gap : 0), y: y0 }
      : { x: x0 + ((n - FROM) % 8) * u, y: y0 + (n >= 64 ? pitch : 0) };
    const place = (n) => {
      const a = spot(Math.floor(n));
      const b = spot(Math.min(FROM + N - 1, Math.ceil(n)));
      const p = n - Math.floor(n);
      return { x: mix(a.x, b.x, p), y: mix(a.y, b.y, p) };
    };
    pen.strip(1, 0, strip, H, ["stack"], { fans: [{ of: "stack", x: x0 - 10, y: y0, h: long ? h : h + pitch }] });
    const first = clamp(64 - at, 0, 1);
    const second = clamp(at + size - 64, 0, 1);
    [[FROM, first, "end of the first line"], [64, second, "start of the second line"]].forEach(([n, touched, name]) => {
      const q = spot(n);
      const lit = touched * here;
      pen.text(name, q.x, q.y - small * 2.3, { size: small, tone: "dim", other: "fg", p: lit, weight: 500 });
      pen.box(q.x - 5, q.y - 5, u * 8 + 11, h + 11, { stroke: pen.tone("fg"), wide: 3, alpha: lit });
      for (let i = 0; i < 8; i++) {
        const c = spot(n + i);
        pen.cell(c.x, c.y, u + 1, h, { own: 0 });
        const mark = (n + i) % size === 0;
        pen.text(String(n + i), c.x + u / 2, c.y + h + small * 1.5, { size: small, tone: mark ? "fg" : "dim", align: "center", weight: mark ? 800 : 500, alpha: mix(0.75, 1, mark ? here : 0) });
      }
    });
    const off = Math.abs(rest % size) > 0;
    const near = 1 - clamp(Math.abs(at - rest) * 3);
    pen.with(here, () => {
      for (let k = 0; k < size; k++) {
        const n = clamp(at + k, FROM, FROM + N - 1);
        const c = place(n);
        const over = n > 63 && n < 64 ? n - 63 : 0;
        if (over) {
          // Leaving one line and entering the other: a piece on each side.
          const a = spot(63);
          const b = spot(64);
          pen.box(a.x + over * u, a.y, u * (1 - over) + 1, h, { fill: pen.tone("stack-fill") });
          pen.box(b.x, b.y, u * over + 1, h, { fill: pen.tone("stack-fill") });
          continue;
        }
        pen.box(c.x, c.y, u + 1, h, { fill: pen.tone("stack-fill") });
        if (k) for (const y of [c.y, c.y + h * 0.84]) pen.box(c.x, y, 1.5, h * 0.16, { fill: pen.tone("on-fill", 0.4) });
        if (off) {
          pen.box(c.x, c.y, u + 1, 5, { fill: pen.tone("bad"), alpha: near });
          pen.box(c.x, c.y + h - 5, u + 1, 5, { fill: pen.tone("bad"), alpha: near });
        }
      }
      const c = place(at);
      pen.text(`u${size * 8}`, c.x + u * (size > 1 && at + 1 < 64 || at >= 64 ? Math.min(size, at < 64 ? Math.max(1, 64 - at) : size) / 2 : 0.5), c.y + h / 2, { size: clamp(u * 0.42, 13, 28), tone: "on-fill", align: "center", alpha: near });
      const lines = rest < 64 && rest + size > 64 ? 2 : 1;
      const y = (long ? y0 + h : y0 + pitch + h) + small * 4.6;
      const big = clamp(Math.min(W / 24, H / 16), 14, 28);
      const mid = long ? x0 + wide / 2 : x0;
      const say = { size: big, align: long ? "center" : "left" };
      pen.text(`${rest} is ${off ? "not " : ""}a multiple of ${size}`, mid, y, { ...say, tone: off ? "bad" : "fg" });
      pen.text(`${lines} cache line${lines > 1 ? "s" : ""} to fetch`, mid, y + big * 1.5, { ...say, tone: lines > 1 ? "bad" : "fg" });
    });
  },
};
