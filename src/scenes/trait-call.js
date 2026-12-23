// A call through &dyn: two words on the stack, a table in static data, and
// the function whose address the table holds.
import { clamp, ease, mix, mixAt } from "./kit.js";

const kinds = [
  { name: "Coffee", code: ["mov rax, [rdi]", "ret"], out: 900 },
  { name: "Cheese", code: ["mov rax, [rdi]", "lea rax, [rax+2*rax]", "ret"], out: 1200 },
];
const LAST = 5;
const pass = (n) => ({ label: `two_of(&${kinds[n].name.toLowerCase()})`, pressed: (s) => s.wish.who === n, run: (s) => { s.wish.who = n; } });

export default {
  label: "Calling a method through a dyn reference",
  values: { who: 0 },
  enter(s, i) { s.wish.who = i < LAST ? 0 : 1; s.freshen(); },
  steps: [
    { at: [6, 7], say: "Two values on the <b class=\"tint-stack\">stack</b>, eight bytes each. Nothing in those bytes says which one is the coffee: only the compiler knows the types." },
    { at: [8], say: "To pass <code>&coffee</code> as a <code>&dyn Price</code>, the compiler writes two addresses: where the value is, and where its type’s <b>vtable</b> is.", takes: 1.4 },
    { at: [8], say: "A vtable is a list in <b class=\"tint-static\">static data</b>, written by the compiler, one per type and trait. It has the size of the type, how to drop it, and the address of every method.", takes: 1.3 },
    { at: [2], say: "So <code>item.price()</code> doesn’t have to know what the item is. It reads the slot of <code>price</code> and calls the address in there, with <code>item.data</code> as <code>self</code>.", takes: 1.3 },
    { at: [9], say: "Now it’s the cheese. What has to change in the machine code of <code>two_of</code>?", ask: { options: ["It needs another copy", "Nothing"], right: 1 } },
    { at: (s) => [2, s.wish.who ? 9 : 8], say: "Nothing. It’s the same function reading the same slot. The two addresses it got are different, and they lead somewhere else.",
      play: [pass(0), pass(1)] },
  ],
  draw(pen, s) {
    const { W, H } = pen;
    const strip = W < 520 ? 12 : 22;
    const x = strip + (W < 520 ? 20 : clamp(W * 0.06, 34, 70));
    const room = W - x - 4;
    // The frames sit one under the other when there is height for it.
    const need = (r, two) => (two ? 13.3 : 10.9) * r + (two ? 4 : 3) * pen.head(r) + 12;
    const tall = need(23, true) <= H;
    let row = 42 * pen.big;
    while (row > 15 && need(row, tall) > H) row -= 0.5;
    const head = pen.head(row);
    const gap = row * 1.15;
    const size = clamp(row * 0.5, 11, 24);
    const small = clamp(row * 0.42, 11, 20);
    const between = clamp(room * 0.06, 14, 60);
    const vw = Math.min((room - between) / 2, 330 * pen.big);
    const fw = tall ? Math.min(room - clamp(W * 0.1, 40, 90), 440 * pen.big) : vw;
    const used = need(row, tall);
    const top = Math.max(0, (H - used) / 2);

    const call = s.on(1, 0, 0.4);
    const point = s.on(1, 0.35, 1);
    const table = s.on(1, 0.2, 0.6);
    const full = s.on(2, 0, 0.6);
    const link = s.on(2, 0.45, 1);
    const run = s.on(3);
    const who = ease(clamp(s.value("who")));

    const main = tall ? { x, y: top } : { x: x + vw + between, y: top };
    const two = tall ? { x, y: top + head + row * 2.4 } : { x, y: top };
    const vy = two.y + head + 2 * row + gap;
    const cy = vy + head + 4 * row + gap;
    const vx = (n) => x + n * (vw + between);
    const line = row * 0.86;

    pen.strip(1, 0, strip, H, { stack: 1, static: table, code: link }, { fans: [
      { of: "stack", x: x - 6, y: top, h: two.y + head + 2 * row - top },
      { of: "static", x: x - 6, y: vy + head, h: 4 * row, alpha: table },
      { of: "code", x: x - 6, y: cy + head, h: 3 * line, alpha: link },
    ] });

    pen.frame(main.x, main.y, fw, row, { name: "main", rows: [{ k: "coffee.cents", v: "450" }, { k: "cheese.grams", v: "200" }] });
    pen.frame(two.x, two.y, fw, row, { name: "two_of", rows: [{ k: "item.data", v: "" }, { k: "item.vtable", v: "" }], grow: call });
    const result = kinds[who > 0.5 ? 1 : 0].out;
    pen.text(fw > 260 ? `returns ${result}` : `→ ${result}`, two.x + fw, two.y + head * 0.45, { size: small, tone: "fg", align: "right", alpha: run * Math.abs(who * 2 - 1) });

    kinds.forEach((k, n) => {
      const a = vx(n);
      const on = n ? who : 1 - who;
      const name = pen.measure(`vtable of ${k.name}`, small) < vw * 0.62 ? `vtable of ${k.name}` : k.name;
      const lit = mix(1, mix(0.45, 1, on), run);
      pen.with(table * lit, () => {
        pen.text(name, a, vy + head * 0.45, { size: small, tone: "static" });
        [["drop", "none"], ["size", "8"], ["align", "8"], ["price", ""]].forEach(([key, text], i) =>
          pen.cell(a, vy + head + i * row, vw, row + 1, { of: "static", own: full, key: full > 0.5 ? key : "", text: full > 0.5 ? text : "", size }));
      });
      pen.with(link * lit, () => {
        pen.text(`${k.name}::price`, a, cy + head * 0.45, { size: small, tone: "code" });
        pen.box(a, cy + head, vw, line * k.code.length + 4, { fill: pen.tone("code-fill") });
        k.code.forEach((op, i) => pen.text(op, a + small * 0.7, cy + head + 2 + line * (i + 0.5), { size: Math.min(small, vw / 14), tone: "on-fill", weight: 500 }));
        pen.arrow({ x: a + vw * 0.88, y: vy + head + 3.5 * row }, { x: a + vw * 0.88, y: cy + head - 3 }, { grow: link, bend: "y" });
      });
      pen.box(a - 4, vy + head + 3 * row - 4, vw + 8, row + 9, { stroke: pen.tone("fg"), wide: 3, alpha: run * on });
      pen.box(a - 4, cy + head - 4, vw + 8, line * k.code.length + 12, { stroke: pen.tone("fg"), wide: 3, alpha: run * on });
    });

    const mid = (f, i) => f.y + head + (i + 0.5) * row;
    const to = mix(mid(main, 0), mid(main, 1), who);
    if (tall) pen.arrow({ x: x + fw - 22, y: mid(two, 0) }, { x: x + fw + 6, y: to }, { bend: clamp(W * 0.07, 32, 74), grow: point });
    else pen.arrow({ x: x + fw - 16, y: mid(two, 0) }, { x: main.x - 3, y: to }, { grow: point });
    const root = { x: x + fw * (tall ? 0.72 : 0.7), y: mid(two, 1) };
    const tip = (n) => ({ x: vx(n) + vw * 0.7, y: vy + head - 3 });
    pen.arrow(root, mixAt(tip(0), tip(1), who), { grow: point, pull: [0.6, 0.7] });
  },
};
