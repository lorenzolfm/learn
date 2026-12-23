// Which methods fit in a vtable, and why the others don't.
import { clamp, ease, mix } from "./kit.js";

const odd = ["costs_more", "price_in", "free"];
const LAST = 4;

export default {
  label: "Methods that fit in a vtable and methods that don’t",
  code: false,
  values: { costs_more: 0, price_in: 0, free: 0 },
  enter(s, i) { if (i < LAST) { for (const k of odd) s.wish[k] = 0; s.freshen(); } },
  steps: [
    { say: "For <code>price(&self)</code> the vtable works: there’s one function per type, so one slot is enough." },
    { say: "<code>costs_more(&self, other: &Self)</code> wants two of the same type. But behind a <code>dyn</code> nobody knows if they are. Coffee’s function would read 200 grams of cheese as 200 cents.", takes: 1.3 },
    { say: "<code>price_in&lt;C&gt;(&self)</code> is a different function for every <code>C</code>, including types that nobody has written yet. One slot can’t hold all of them.", takes: 1.3 },
    { say: "<code>free() -> Self</code> doesn’t take an item. No item means no vtable to look in, so which one should run?", takes: 1.3 },
    { say: "If any of them is in the trait, <code>dyn Price</code> doesn’t exist. <code>where Self: Sized</code> keeps a method out of the table. Put it on them:",
      play: odd.map((k) => ({ label: k, pressed: (s) => !!s.wish[k], run: (s) => { s.wish[k] = s.wish[k] ? 0 : 1; } })) },
  ],
  draw(pen, s) {
    const { W, H } = pen;
    const strip = W < 520 ? 12 : 22;
    const x = strip + (W < 520 ? 20 : clamp(W * 0.06, 34, 90));
    const room = W - x - 4;
    const side = room > 560 && W > H * 1.1;
    const row = clamp(side ? H / 8.4 : (H * 0.52) / 7.8, 18, 48 * pen.big);
    const head = pen.head(row);
    const size = clamp(row * 0.46, 11, 24);
    const w = side ? Math.min(room * 0.42, 540 * pen.big) : room;
    const seen = [s.on(1), s.on(2), s.on(3)];
    const rows = 4 + seen[0] + seen[1] + seen[2];
    const top = side ? Math.max(0, (H - head - 7 * row) / 2) : 0;
    const y = (i) => top + head + i * row;
    pen.strip(1, 0, strip, H, ["static"], { fans: [{ of: "static", x: x - 6, y: y(0), h: row * rows }] });
    pen.text("vtable of Coffee", x, top + head * 0.45, { size: clamp(row * 0.5, 13, 21), tone: "static" });
    [["drop", "none"], ["size", "8"], ["align", "8"], ["price", s.on(1) > 0.5 ? "Coffee::price" : ""]].forEach(([key, text], i) =>
      pen.cell(x, y(i), w, row + 1, { of: "static", key, text, size }));
    odd.forEach((key, i) => {
      const out = ease(clamp(s.value(key)));
      const at = y(4 + i);
      pen.with(seen[i] * (1 - out), () => pen.cell(x, at, w, row + 1, { of: "bad", own: 0, key, text: s.during(i + 1) > 0.02 ? "" : "?", size }));
      pen.with(seen[i] * out, () => pen.cell(x, at, w, row + 1, { of: "dim", own: 0, key, text: "not in the table", size: Math.min(size, w / 19), dash: true }));
    });

    // The other half: why the newest row has nothing to put in its slot.
    const b = side
      ? { x: x + w + clamp(room * 0.1, 50, 150), y: top, h: H - top * 2 }
      : { x, y: y(7) + row * 0.7, h: 0 };
    b.w = side ? Math.min(W - b.x - 6, 700 * pen.big) : room;
    if (!side) b.h = H - b.y - 2;
    const u = clamp(b.h / (side ? 9 : 5.4), 18, 50 * pen.big);
    const word = clamp(Math.min(u * 0.46, b.w / 21), 11, 24);
    const root = (i) => (side ? { x: x + w - size * 1.1, y: y(i + 0.5) } : { x: x + w * 0.5, y: y(i + 0.5) });
    const card = (text, cx, cy, cw, { own = 1, of = "code", ch = u } = {}) => pen.cell(cx, cy, cw, ch, { of, own, text, size: word, dash: true });
    // An arrow from the slot to a card: into its side, or into its top edge.
    const reach = (i, c, grow, more = {}) => pen.arrow(root(i), side ? { x: c.x - 4, y: c.y + u / 2 } : { x: c.x + c.w * 0.5, y: c.y - 4 }, { tone: "bad", grow, bend: side ? "x" : "y", dash: true, ...more });

    // One picture leaves before the next one comes in.
    const show = (i) => (i ? s.on(i, 0.3, 0.6) : 1) * (1 - s.on(i + 1, 0, 0.3));
    pen.with(show(0), () => {
      const c = { x: b.x, y: side ? y(3.5) - u / 2 : b.y, w: side ? b.w * 0.86 : b.w };
      reach(3, c, 1, { tone: "fg", dash: false });
      card("Coffee::price", c.x, c.y, c.w);
    });

    const one = show(1);
    pen.with(one, () => {
      const cy = side ? b.y + b.h / 2 - u * 2.4 : b.y;
      const half = (b.w - u * 0.6) / 2;
      const vy = cy + u * 2.1;
      reach(4, { x: b.x, y: cy, w: b.w }, s.on(1, 0.3, 0.7), { tone: "fg", dash: false });
      card(b.w > 300 ? "Coffee::costs_more" : "costs_more", b.x, cy, b.w);
      [["self", "450 cents", "stack"], ["other", "200 grams", "stack"]].forEach(([k, v, of], n) => {
        const cx = b.x + n * (half + u * 0.6);
        pen.arrow({ x: cx + half / 2, y: cy + u * 0.86 }, { x: cx + half / 2, y: vy - 4 }, { bend: "y", grow: s.on(1, 0.5, 1), tone: n ? "bad" : "fg" });
        pen.text(k, cx + half / 2 + 14, cy + u * 1.5, { size: word, tone: n ? "bad" : "fg" });
        card(v, cx, vy, half, { of });
        pen.text(n ? "read as 200 cents" : "read as 450 cents", cx + half / 2, vy + u * 1.5, { size: Math.min(word, half / 10.5), tone: n ? "bad" : "dim", align: "center", weight: 500, alpha: s.on(1, 0.7, 1) });
      });
      pen.box(b.x + half + u * 0.6 - 4, vy - 4, half + 8, u + 8, { stroke: pen.tone("bad"), wide: 4, alpha: s.on(1, 0.7, 1) });
    });

    pen.with(show(2), () => {
      const list = ["price_in::<u128>", "price_in::<Euros>", "price_in::<Yen>", "price_in::<…>"];
      const step = side ? u * 1.5 : u * 1.24;
      const cw = side ? b.w * 0.86 : b.w * 0.54;
      const cx = side ? b.x : b.x + b.w * 0.46;
      const cy = side ? b.y + b.h / 2 - step * 2 + (step - u) / 2 : b.y;
      list.forEach((text, n) => {
        const c = { x: cx, y: cy + n * step, w: cw };
        const g = s.on(2, 0.25 + n * 0.12, 0.6 + n * 0.12);
        if (side) reach(5, c, g);
        else pen.arrow({ x: x + b.w * 0.44, y: y(5.5) }, { x: c.x - 4, y: c.y + u / 2 }, { tone: "bad", grow: g, dash: true, bend: -b.w * 0.14 });
        pen.with(g, () => card(text, c.x, c.y, c.w, { own: n < 3 ? 1 : 0 }));
      });
    });

    pen.with(show(3), () => {
      const cw = side ? b.w * 0.86 : (b.w - u * 0.5) / 2;
      ["Coffee::free", "Cheese::free"].forEach((text, n) => {
        const c = side ? { x: b.x, y: b.y + b.h / 2 - u * 1.5 + n * u * 2, w: cw } : { x: b.x + n * (cw + u * 0.5), y: b.y + u * 1.1, w: cw };
        reach(6, c, s.on(3, 0.3, 0.9));
        card(text, c.x, c.y, c.w);
      });
    });

    pen.with(s.on(LAST, 0.3, 0.8), () => {
      const fine = ease(clamp(Math.min(...odd.map((k) => s.value(k)))));
      const big = clamp(Math.min(b.w / 9, b.h / 4), 20, 64);
      const cy = side ? b.y + b.h / 2 : b.y + b.h / 2;
      const cx = side ? b.x : b.x + b.w / 2;
      const align = side ? "left" : "center";
      pen.text("dyn Price", cx, cy - big * 0.6, { size: big, tone: "fg", align });
      pen.text("error[E0038]", cx, cy + big * 0.55, { size: big * 0.62, tone: "bad", align, alpha: 1 - fine });
      pen.text("compiles", cx, cy + big * 0.55, { size: big * 0.62, tone: "fg", align, alpha: fine });
    });
  },
};
