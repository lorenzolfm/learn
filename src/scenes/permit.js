// A pointer is an address plus the memory it was given permission to touch.
import { clamp, mix, ease, part } from "./kit.js";

const A = 5; // where a lives, in cells of four bytes
const B = 1; // and b, sixteen bytes before it
const hex = (n) => `…${(0x59c + (n - B) * 4).toString(16)}`;
const step = (s, d) => { s.wish.at = clamp(s.wish.at + d, B, 6); };

export default {
  label: "Two pointers with the same address and different permissions",
  values: { at: B },
  enter(s, i) { if (i < 5) { s.wish.at = B; } s.freshen(); },
  steps: [
    { at: [2, 3], say: "Two numbers in the frame of <code>main</code>, a few bytes apart." },
    { at: [5], say: "<code>q</code> comes from <code>b</code>. It gets the address of <code>b</code>, and permission to touch the four bytes of <code>b</code>." },
    { at: [6], say: "<code>p</code> starts out from <code>a</code>, so it gets the address of <code>a</code> and permission to touch <code>a</code>." },
    { at: [7], say: "Then <code>with_addr</code> replaces the address. Now <code>p == q</code> is true, but the permission is <b>still the one from</b> <code>a</code>.", takes: 1.6 },
    { at: [10, 11, 12], say: "The compiler knows that <code>p</code> can’t touch <code>b</code>, so it doesn’t read <code>b</code> again after the write. It answers with the 2 it wrote itself." },
    { at: [7], say: "Move <code>p</code> around. Any address is fine to hold. Only one of them is fine to use.",
      play: [
        { label: "−4 bytes", off: (s) => s.wish.at <= B, run: (s) => step(s, -1) },
        { label: "+4 bytes", off: (s) => s.wish.at >= 6, run: (s) => step(s, 1) },
      ] },
  ],
  draw(pen, s) {
    const { W, H } = pen;
    const strip = W < 520 ? 12 : 22;
    const left = strip + (W < 520 ? 18 : clamp(W * 0.07, 30, 70));
    const w = Math.min(W - left - 6, 640 * pen.big);
    const x0 = left + Math.max(0, (W - left - 6 - w) / 2);
    const u = w / 7;
    const row = Math.min(H / 7.6, 62 * pen.big, u * 1.5);
    const used = row * 6.6;
    const y0 = Math.max(0, (H - used) / 2);
    const size = clamp(Math.min(row * 0.38, w / 25), 11, 22);
    const head = row * 0.72;
    const my = y0 + head + row * 3.1;
    pen.strip(1, 0, strip, H, ["stack"], { fans: [{ of: "stack", x: x0 - 8, y: my, h: row }] });

    const qOn = s.on(1);
    const pOn = s.on(2);
    const spot = mix(mix(A, B, s.on(3, 0.15, 0.9)), s.value("at"), part(s.t, 4, 4.4));
    const near = Math.round(spot);
    const home = Math.abs(spot - A) < 0.5;
    const lost = pOn * (1 - clamp(1 - Math.abs(spot - A) * 2));
    const write = s.on(4, 0, 0.4) * (1 - s.on(5, 0, 0.3));
    const half = (w - 14) / 2;

    // The pointers: what they hold and where they came from.
    const card = (x, name, addr, from, on) => {
      pen.cell(x, y0 + head, half, row, { own: on, key: name, text: on > 0.5 ? addr : "?", size });
      pen.text(on > 0.5 ? `from ${from}` : "", x, y0 + head * 0.45, { size: size * 0.95, tone: "dim", weight: 500, alpha: on });
    };
    card(x0, "q", hex(B), "b", qOn);
    card(x0 + half + 14, "p", hex(near), "a", pOn);

    // Memory.
    for (let i = 0; i < 7; i++) {
      const v = i === B ? (s.t > 3.5 && s.t < 4.3 ? "?" : "0") : i === A ? "1" : "";
      pen.cell(x0 + i * u, my, u + 1, row, { own: v ? 1 : 0, text: v, size: size * 1.2, alpha: v ? 1 : 0.35 });
    }
    const from = (x) => ({ x, y: y0 + head + row });
    const tip = (i, d) => ({ x: x0 + (i + 0.5) * u + d, y: my - 4 });
    pen.arrow(from(x0 + half / 2), tip(B, -u * 0.2), { bend: "y", grow: qOn });
    pen.arrow(from(x0 + half + 14 + half * 0.5), tip(spot, spot < 3 ? u * 0.2 : 0), { bend: "y", grow: pOn, other: "bad", p: write, dash: lost > 0.5 });

    // Permissions hang below the memory they cover.
    const label = (i, n, who, on) => {
      const cx = x0 + (i + 0.5) * u;
      const ly = my + row + 10 + size * 1.1;
      pen.box(x0 + i * u + 1, my + row + 6, u - 1, 5, { fill: pen.tone("fg"), alpha: on });
      pen.text(n, cx, ly, { size, tone: "stack", align: "center", alpha: 1 - part(on, 0, 0.4) });
      pen.text(`${who} may use ${n}`, cx, ly, { size: size * 0.95, align: "center", alpha: part(on, 0.5, 1) });
    };
    label(B, "b", "q", qOn);
    label(A, "a", "p", pOn);

    // A write that isn't allowed, and what one can read afterwards.
    pen.box(x0 + spot * u - 4, my - 4, u + 9, row + 8, { stroke: pen.tone("bad"), wide: 4, alpha: write });
    const free = part(s.t, 4.6, 5);
    const word = (str, tone, alpha) => pen.text(str, x0 + w / 2, y0 + used - size * 0.8, { size: size * 1.15, tone, align: "center", alpha });
    word("p == q", "fg", s.on(3, 0.8, 1) * (1 - s.on(4, 0, 0.3)));
    word("*p gives 99, *q gives 2", "bad", s.on(4, 0.5, 0.8) * (1 - s.on(5, 0, 0.3)));
    word(home ? "using *p is fine here" : "using *p is undefined here", home ? "fg" : "bad", free);
  },
};
