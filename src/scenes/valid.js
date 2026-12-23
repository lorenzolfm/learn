// The 256 values of a byte, and which of them each type accepts.
import { clamp, ease, part } from "./kit.js";

const types = [
  { name: "u8", ok: () => 1, none: -1, note: "every value is a number" },
  { name: "bool", ok: (n) => n < 2, none: -1, note: "0 is false, 1 is true" },
  { name: "Option<bool>", ok: (n) => n < 3, none: 2, note: "2 is None" },
  { name: "NonZero<u8>", ok: (n) => n > 0, none: -1, note: "everything but 0" },
  { name: "Option<NonZero<u8>>", ok: () => 1, none: 0, note: "0 is None" },
];
const at = [0, 1, 2, 2, 2];
const set = (s, k) => { s.wish.a = s.values.a = s.wish.b = k; s.values.p = 0; s.wish.p = 1; };

export default {
  code: false,
  label: "Which of the 256 values of a byte are valid for a type",
  values: { a: 0, b: 0, p: 1, last: 0 },
  enter(s, i) { s.values.last = s.wish.last = at[i]; s.values.b = s.wish.b = at[i]; s.freshen(); },
  steps: [
    { say: "One byte can hold 256 different values. In a <code>u8</code> all of them mean something." },
    { say: "A <code>bool</code> is also one byte, but only 0 and 1 are <b>valid</b>. The other 254 must never happen." },
    { say: "The compiler doesn’t let them go to waste. An <code>Option&lt;bool&gt;</code> is still one byte, because <code>None</code> is stored as a 2." },
    { say: "So if we force a 2 into a <code>bool</code> and wrap it in <code>Some</code>, the byte we wrote is the one that means <code class=\"tint-bad\">None</code>." },
    { say: "Other types leave other values out, and <code>Option</code> takes advantage of those too.",
      play: types.map((t, k) => ({ label: t.name.replace(/</g, "&lt;"), pressed: (s) => s.wish.b === k, run: (s) => { s.values.last = s.wish.last = s.wish.b; s.wish.b = s.values.b = k; s.values.p = 0; s.wish.p = 1; } })) },
  ],
  draw(pen, s) {
    const { W, H } = pen;
    const side = W > H * 1.25;
    const foot = side ? 0 : clamp(H * 0.17, 58, 110);
    const a = Math.floor(Math.min((side ? W * 0.6 : W - 2) / 16, (H - 4 - foot) / 16, 38 * pen.big));
    const g = a * 16;
    const tw = side ? clamp(W * 0.32, 180, 380 * pen.big) : 0;
    const x0 = side ? (W - g - tw - 40) / 2 : (W - g) / 2;
    const y0 = (H - g - foot) / 2;
    const own = (k, n) => (types[k].ok(n) ? 1 : 0);
    const free = s.t > 3.999;
    const p = ease(s.value("p"));
    const now = Math.round(s.value("b"));
    const was = Math.round(s.value("last"));
    const size = clamp(a * 0.5, 9, 18);
    for (let n = 0; n < 256; n++) {
      const x = x0 + (n % 16) * a;
      const y = y0 + Math.floor(n / 16) * a;
      const wave = (q) => ease(clamp(q * 2 - (n / 256)));
      let v;
      if (free) v = own(was, n) + (own(now, n) - own(was, n)) * wave(p);
      else v = own(0, n) + (own(1, n) - own(0, n)) * wave(part(s.t, 0, 1)) + (own(2, n) - own(1, n)) * s.on(2);
      const none = free ? types[now].none === n : n === 2 && s.t > 1.5;
      pen.with(0.65 + 0.35 * v, () => pen.box(x + 1, y + 1, a - 2, a - 2, { fill: pen.tone("stack-fill", v), stroke: pen.tone("stack", v > 0.5 ? 1 : 0.6), wide: 1 }));
      const few = free ? n < 3 && (now === 1 || now === 2 || n === types[now].none) : n < 3 && s.t > 0.5;
      if (few && v > 0.5) pen.text(String(n), x + a / 2, y + a / 2, { size, align: "center", tone: "on-fill" });
      if (none) pen.box(x - 1, y - 1, a + 2, a + 2, { stroke: pen.tone("fg"), wide: 3, alpha: free ? 1 : s.on(2) * (1 - s.on(3)) });
    }
    const bad = s.during(3, 4);
    pen.box(x0 + 2 * a - 4, y0 - 4, a + 8, a + 8, { stroke: pen.tone("bad"), wide: 4, alpha: bad });
    // What the picture shows, in two lines.
    const k = free ? now : clamp(Math.round(s.t), 0, 2);
    const force = !free && s.t > 2.5;
    const big = clamp(Math.min((side ? tw : W) / 12.5, 30 * pen.big), 15, 34);
    const tx = side ? x0 + g + 40 : x0;
    const ty = side ? H / 2 - big * 0.9 : y0 + g + foot * 0.36;
    const title = force ? "bool = 2" : types[k].name;
    pen.text(title, tx, ty, { size: Math.min(big, (side ? tw : W) / (title.length * 0.62)), tone: force ? "bad" : "stack" });
    pen.text(force ? "Some(b) is None" : types[k].note, tx, ty + big * 1.35, { size: big * 0.68, tone: "fg", weight: 500 });
  },
};
