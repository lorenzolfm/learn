// One generic function, and the machine code the compiler writes for every
// type it is called with.
import { clamp, ease, mixAt, part } from "./kit.js";

const kinds = [
  { name: "Coffee", bytes: 7, code: ["mov rax, [rdi]", "add rax, rax", "ret"] },
  { name: "Cheese", bytes: 11, code: ["mov rax, [rdi]", "add rax, rax", "lea rax, [rax+2*rax]", "ret"] },
  { name: "Water", bytes: 3, code: ["xor eax, eax", "ret"] },
];
const LAST = 5;

export default {
  label: "A generic function and the copies the compiler makes of it",
  values: { Coffee: 1, Cheese: 1, Water: 1 },
  enter(s, i) { if (i < LAST) { for (const k of kinds) s.wish[k.name] = 1; s.freshen(); } },
  off: (s) => (s.shown === LAST ? kinds.flatMap((k, i) => (s.wish[k.name] ? [] : [6 + i])) : []),
  steps: [
    { at: [1, 2, 3], say: "We wrote one <code>two_of</code>. As long as <code>T</code> isn’t a real type, there’s no <b class=\"tint-code\">machine code</b> for it: how many bytes should it read, and which <code>price</code> should it call?" },
    { at: [6], say: "Here it’s called with a <code>Coffee</code>, so the compiler writes a copy where <code>T</code> is <code>Coffee</code>. That one can be turned into instructions.", takes: 1.4 },
    { at: [7], say: "A <code>Cheese</code> gets its own copy, with the multiplication by 3 inside. There’s no call to <code>price</code> in either of them: it’s already part of the function.", takes: 1.4 },
    { at: [8], say: "<code>Water</code> is always free, and the compiler knows which <code>price</code> it’s going to call. What’s left of <code>two_of</code> for it?", ask: { options: ["Read, double, return", "Just return 0"], right: 1 } },
    { at: [8], say: "Two instructions: put a zero in <code>rax</code> and return. Nobody reads the <code>Water</code>, and nobody doubles anything.", takes: 1.4 },
    { at: [6, 7, 8], say: "Three types, three functions. Remove a call, and that copy is never made.",
      play: kinds.map((k) => ({ label: k.name, pressed: (s) => !!s.wish[k.name], run: (s) => { s.wish[k.name] = s.wish[k.name] ? 0 : 1; } })) },
  ],
  draw(pen, s) {
    const { W, H } = pen;
    const strip = W < 520 ? 12 : 22;
    const x = strip + (W < 520 ? 20 : clamp(W * 0.07, 34, 80));
    const w = Math.min(W - x - 4, 560 * pen.big);
    const line = clamp((H - 34) / 17.9, 12, 30 * pen.big);
    const size = Math.min(line * 0.66, w / 25);
    const pad = size * 0.9;
    const gap = Math.max(5, line * 0.3);
    const top = Math.max(1, (H - 17.9 * line - 34) / 2);
    const recipe = { x, y: top, w, h: line * 2.5 };
    const born = [s.on(1), s.on(2), s.on(4)];

    // Where every copy lands. A copy that is not there takes no room.
    let y = recipe.y + recipe.h + line * 1.1;
    const first = y;
    const spots = kinds.map((k, i) => {
      const here = ease(s.value(k.name));
      const h = (k.code.length + 1.5) * line;
      const spot = { x, y, w, h, here };
      y += (h + gap) * here * (born[i] > 0 ? 1 : 0);
      return spot;
    });
    const some = Math.max(...born);
    pen.strip(1, 0, strip, H, { code: some }, { fans: [{ of: "code", x: x - 6, y: first, h: Math.max(4, y - first - gap), alpha: some }] });

    pen.box(recipe.x, recipe.y, recipe.w, recipe.h, { stroke: pen.tone("code"), dash: [6, 5] });
    pen.text("two_of<T>", x + pad, recipe.y + line * 0.8, { size, tone: "code" });
    pen.text("item.price() * 2", x + pad, recipe.y + line * 1.75, { size, tone: "code", weight: 500 });
    const now = s.t < 0.5 ? "?" : s.t < 1.5 ? "Coffee" : s.t < 2.5 ? "Cheese" : s.t < 4.5 ? "Water" : "";
    pen.text(now ? `T = ${now}` : "", x + w - pad, recipe.y + line * 0.8, { size, tone: "fg", align: "right" });

    kinds.forEach((k, i) => {
      const p = born[i];
      const spot = spots[i];
      if (p <= 0.001 || spot.here <= 0.004) return;
      const q = mixAt(recipe, spot, p);
      const own = part(p, 0.75, 1);
      pen.with(spot.here, () => pen.within(q.x, q.y, q.w, q.h * spot.here, () => {
        pen.box(q.x, q.y, q.w, q.h, { fill: pen.tone("well") });
        pen.box(q.x, q.y, q.w, q.h, { fill: pen.tone("code-fill", own), stroke: pen.tone("code") });
        const ink = { size, tone: "code", other: "on-fill", p: own };
        pen.text(`two_of::<${k.name}>`, q.x + pad, q.y + line * 0.8, ink);
        pen.text(`${k.bytes} bytes`, q.x + q.w - pad, q.y + line * 0.8, { ...ink, align: "right", alpha: own });
        k.code.forEach((op, n) => pen.text(op, q.x + pad * 2.4, q.y + line * (1.75 + n), { ...ink, weight: 500, alpha: own }));
      }));
    });
    const sum = kinds.reduce((n, k, i) => n + (born[i] > 0.75 && s.value(k.name) > 0.5 ? k.bytes : 0), 0);
    pen.text(sum ? `${sum} bytes of two_of in the binary` : "no two_of in the binary", x, Math.min(y + line * 0.5, H - size * 0.7), { size, tone: "dim", weight: 500, alpha: s.on(LAST) });
  },
};
