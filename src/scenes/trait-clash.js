// What a program could do if one type had two impls of Ord: one crate sorts a
// list, another one searches it in a different order, and misses.
import { clamp, ease, mix, part } from "./kit.js";

// In the order one crate leaves them: by name. from is where they started.
const items = [
  { name: "cake", cents: 900, from: 1 },
  { name: "coffee", cents: 400, from: 3 },
  { name: "juice", cents: 500, from: 2 },
  { name: "tea", cents: 300, from: 0 },
  { name: "water", cents: 100, from: 4 },
];
const LAST = 4;
// The moments of a binary search by price over that list.
const search = (want) => {
  const looks = [];
  let lo = 0, hi = items.length;
  while (lo < hi) {
    const at = (lo + hi) >> 1;
    const { cents } = items[at];
    looks.push({ at, lo, hi, sign: want === cents ? "=" : want < cents ? "<" : ">" });
    if (want === cents) return { looks, found: true };
    if (want < cents) hi = at; else lo = at + 1;
  }
  return { looks, found: false };
};
const pick = (n) => ({ label: String(items[n].cents), pressed: (s) => s.wish.want === n, run: (s) => { s.wish.want = s.values.want = n; s.values.go = 0; s.wish.go = 4; } });

export default {
  label: "Two orders for the same type in one program",
  code: false,
  values: { want: 3, go: 4 },
  enter(s, i) { if (i < LAST) { s.wish.want = s.values.want = 3; s.wish.go = s.values.go = 4; s.freshen(); } },
  steps: [
    { say: "Let’s pretend Rust allows this: two crates give the same <code>Item</code> an order. One compares names, the other compares prices. They’ve never heard of each other, and each one works." },
    { say: "Your program uses both. First, <code>by_name</code> sorts the menu. It uses the only order it knows about.", takes: 1.6 },
    { say: "Then <code>by_price</code> looks for the item that costs 300, with a binary search. It starts in the middle: 300 is less than 500. Will it find the tea?", ask: { options: ["Yes, it’s in there", "No"], right: 1 } },
    { say: "No. It goes left, because that’s where cheaper items would be if they were in its order. The tea is in the half that it threw away.", takes: 2.6 },
    { say: "Neither crate has a bug, and only two of the five items can be found. Look for each price:", play: [0, 1, 2, 3, 4].map(pick) },
  ],
  draw(pen, s) {
    const { W, H } = pen;
    const narrow = W < 520;
    const w = Math.min(W - 12, 900 * pen.big);
    const x = (W - w) / 2;
    const u = w / 5;
    const size = clamp(Math.min(u * 0.19, H * 0.04), 11, 26);
    const cardH = clamp(H * 0.26, 78, 180);
    const cellH = clamp(H * 0.2, 56, 130);
    const gap = clamp(H * 0.09, 20, 80);
    const under = size * 7;
    const top = Math.max(2, (H - cardH - gap - cellH - under) / 2);
    const listY = top + cardH + gap;

    // The two crates, and the one that is at work.
    const free = s.t >= LAST - 0.001;
    const work = [s.t < 0.5 ? 1 : 1 - s.on(2, 0, 0.3), s.t < 0.5 ? 1 : mix(1 - s.on(1, 0, 0.3), 1, s.on(2, 0, 0.3))];
    const cw = (w - (narrow ? 14 : 40)) / 2;
    [["by_name", "a.name.cmp(b.name)", "compares names"], ["by_price", "a.cents.cmp(&b.cents)", "compares cents"]].forEach(([name, code, less], n) => {
      const cx = x + n * (w - cw);
      pen.with(mix(0.35, 1, work[n]), () => {
        pen.box(cx, top, cw, cardH, { stroke: pen.tone("fg"), wide: 2 + work[n] * (s.t > 0.5 ? 1.5 : 0) });
        pen.text(`crate ${name}`, cx + size * 0.8, top + cardH * 0.2, { size: Math.min(size * 1.05, cw / 10.5), tone: "fg" });
        pen.text("impl Ord for Item", cx + size * 0.8, top + cardH * 0.43, { size: Math.min(size, cw / 11.5), tone: "dim", weight: 500 });
        const fits = pen.measure(code, size) < cw - size * 3;
        pen.cell(cx + size * 0.8, top + cardH * 0.58, cw - size * 1.6, cardH * 0.32, { of: "code", text: fits ? code : less, size: Math.min(size, cw / 11) });
      });
    });

    const want = items[Math.round(s.value("want"))];
    const { looks, found } = search(want.cents);
    // go counts looks: 1 is the first one, looks.length + 1 is the verdict.
    const go = free ? Math.min(s.value("go"), looks.length + 1) : s.on(2, 0.3, 1) + 3 * part(s.t, 2.05, 3);
    const sorted = s.on(1);
    const n = clamp(Math.floor(go + 0.02) - 1, -1, looks.length - 1);
    const look = looks[n];
    const over = go >= looks.length + 0.98;
    const verdict = part(go, looks.length + 0.4, looks.length + 1);

    items.forEach((item, i) => {
      const p = clamp(sorted * 1.3 - i * 0.06);
      const e = ease(p);
      const cx = x + mix(item.from, i, e) * u;
      const lift = item.from === i ? 0 : Math.sin(Math.PI * e) * cellH * (item.from > i ? -0.34 : 0.34);
      let live = 1;
      looks.forEach((l, k) => { if (i < l.lo || i >= l.hi) live = Math.min(live, 1 - part(go, k + 0.5, k + 1)); });
      if (!found) live = Math.min(live, 1 - part(go, looks.length + 0.2, looks.length + 0.8));
      pen.cell(cx + 2, listY + lift, u - 4, cellH, { of: "heap", own: mix(0.12, 1, live), ghost: 0.75 });
      const ink = { tone: "heap", other: "on-fill", p: part(live, 0.2, 0.7), align: "center" };
      pen.text(item.name, cx + u / 2, listY + lift + cellH * 0.34, { ...ink, size });
      pen.text(String(item.cents), cx + u / 2, listY + lift + cellH * 0.68, { ...ink, size: size * 1.1, weight: 500 });
    });

    const line = listY + cellH;
    if (look) {
      const before = looks[Math.max(0, n - 1)];
      const slide = n > 0 ? ease(part(go, n + 0.98 - 0.5, n + 0.98)) : 1;
      const px = x + (mix(before.at, look.at, slide) + 0.5) * u;
      const seen = part(go, 0.4, 1) * (over && !found ? 1 - verdict : 1);
      pen.arrow({ x: px, y: line + size * 2.6 }, { x: px, y: line + 6 }, { bend: "y", alpha: seen });
      const { cents } = items[look.at];
      const next = look.sign === "=" ? "found it" : look.sign === "<" ? "go left" : "go right";
      const told = `${want.cents} ${look.sign} ${cents}, ${next}`;
      const half = pen.measure(told, size * 1.15) / 2;
      pen.text(told, clamp(px, x + half, x + w - half), line + size * 3.7, { size: size * 1.15, tone: "fg", align: "center", alpha: seen * (over && !found ? 0 : 1) });
    }
    if (!found) {
      const i = items.indexOf(want);
      const bx = x + i * u;
      pen.box(bx - 3, listY - 5, u + 6, cellH + 10, { stroke: pen.tone("bad"), wide: 4, alpha: verdict });
      pen.text(`${want.cents} is not in the list`, x + w / 2, line + size * 3.7, { size: size * 1.25, tone: "bad", align: "center", alpha: over ? verdict : 0 });
    }
  },
};
