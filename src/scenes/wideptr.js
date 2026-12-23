// A thin pointer, a slice and a trait object: what the second word is for.
import { clamp, mix, part, ease } from "./kit.js";

const shapes = [
  { name: "Circle", fields: [["r", "1.0"]], size: 8 },
  { name: "Rect", fields: [["w", "3.0"], ["h", "2.0"]], size: 16 },
];
const be = (n) => ({ label: shapes[n].name, pressed: (s) => s.wish.kind === n, run: (s) => { s.wish.kind = n; } });
export default {
  label: "A pointer, a slice and a trait object in memory",
  values: { kind: 0 },
  enter(s, i) { if (i < 4) { s.wish.kind = s.values.kind = 0; s.freshen(); } },
  steps: [
    { say: "A <code>&amp;i32</code> is a single address. The type says that there are four bytes behind it, so there’s nothing else to store." },
    { say: "A <code>&amp;[i32]</code> could have any number of elements behind it. So next to the address of the first one it carries the <b>length</b>." },
    { say: "A <code>Box&lt;dyn Shape&gt;</code> could have any <code>Shape</code> behind it. Its second word is the address of a <b>vtable</b>, a small table in <b class=\"tint-static\">static data</b> that describes the type.", takes: 1.4 },
    { say: "To call <code>s.area()</code> the program reads the address of the function from the vtable and jumps there.", takes: 1.4 },
    { say: "Swap the value and the pointer still takes 16 bytes. The size, the alignment and the code come from the other vtable.",
      play: [be(0), be(1)] },
  ],
  draw(pen, s) {
    const { W, H } = pen;
    const dyn = s.on(2);
    const slice = s.on(1);
    const call = s.on(3, 0, 0.9);
    const kind = s.t > 3 ? s.value("kind") : 0;
    const side = W > H * 1.15 && W > 460;
    const strip = W < 520 ? 12 : 22;
    const left = strip + (W < 520 ? 20 : clamp(W * 0.05, 34, 64));
    const room = W - left - 6;
    const row = side ? clamp(H / 11, 18, 62 * pen.big) : clamp(H / 13, 17, 46);
    const head = pen.head(row);
    const font = clamp(row * 0.46, 12, 26);
    // On a phone the arrows run down a lane on the right.
    const lane = side ? 0 : clamp(room * 0.13, 34, 70);
    const sx = left;
    const sw = side ? Math.min(room * 0.36, 430 * pen.big) : room - lane;
    const rx = side ? sx + sw + clamp(room * 0.13, 60, 170) : left;
    const rw = side ? Math.min(W - rx - 6, 560 * pen.big) : room - lane;
    const heads = side ? head : head * 0.95;
    const heapH = heads + row * (side ? 2 : 1);
    const gapY = side ? row * 0.7 : row * 0.42;
    const tableH = heads + row * 4;
    const stackH = head + row * (side ? 2 : 1);
    const all = heapH + gapY + tableH + gapY + row + heads;
    const y0 = side ? Math.max(0, (H - all) / 2) : 0;
    const sy = side ? y0 + (heapH + gapY + tableH - stackH) / 2 * 0.6 : 0;
    const hy = side ? y0 : stackH + gapY;
    const ty = hy + heapH + gapY;
    const cy = ty + tableH + gapY;
    pen.strip(1, 0, strip, H, { stack: 1, heap: 1, static: dyn, code: dyn }, { fans: side ? [{ of: "stack", x: sx - 8, y: sy, h: head + row * (1 + slice) }] : [] });

    // The pointer.
    const title = ["one: &i32", "some: &[i32]", "s: Box<dyn Shape>"];
    const now = [1 - slice, slice * (1 - dyn), dyn];
    title.forEach((t, i) => pen.text(t, sx, sy + head * 0.45, { size: Math.min(font, 24, (sw * 0.62) / (17 * 0.61)), tone: "stack", alpha: part(now[i], 0.5, 1) }));
    const w0 = sy + head;
    const w1 = w0 + row;
    // Side by side on a phone, so that each arrow leaves its own word.
    const half = side ? sw : sw / 2;
    pen.cell(sx, w0, half + (side ? 0 : 2), row + 1, { key: "address", size: font });
    pen.cell(side ? sx : sx + half, side ? w1 : w0, half, row + 1, { key: dyn > 0.5 ? "vtable" : "length", text: dyn > 0.5 ? "" : "3", size: font, alpha: slice });
    pen.text(`${slice > 0.5 ? 16 : 8} bytes`, sx + sw, sy + head * 0.45, { size: font * 0.9, tone: "dim", align: "right", weight: 500 });

    // The heap: five numbers, or a shape.
    const tag = (t, y, tone, alpha) => { const end = !side && tone === "heap"; pen.text(t, end ? rx + rw : rx, y + heads * 0.45, { size: clamp(font * 0.95, 12, 22), tone, alpha, align: end ? "right" : "left" }); };
    const hr = hy + heads;
    pen.with(1 - clamp(dyn * 2), () => {
      tag(side ? "the elements of v" : "elements of v", hy, "heap", 1);
      const u = rw / 5;
      [10, 20, 30, 40, 50].forEach((n, i) => {
        const lit = i === 1 ? 1 : i === 2 || i === 3 ? slice : 0;
        pen.cell(rx + i * u, hr, u + (i < 4 ? 2 : 0), row + 1, { of: "heap", own: 1, text: String(n), size: font, alpha: mix(0.35, 1, lit) });
      });
    });
    const arrive = part(dyn, 0.4, 1);
    shapes.forEach((shape, n) => {
      const p = arrive * ease(1 - clamp(Math.abs(kind - n) * 2));
      if (p <= 0) return;
      pen.with(p, () => {
        tag(`${shape.name}, ${shape.size} bytes`, hy, "heap", 1);
        shape.fields.forEach(([k, v], i) => {
          const u = side ? rw : rw / 2;
          pen.cell(rx + (side ? 0 : i * u), hr + (side ? i * row : 0), u + (i || side ? 0 : 2), row + 1, { of: "heap", key: k, text: v, size: font });
        });
        // The vtable and the function it leads to.
        tag(`vtable: ${shape.name} as Shape`, ty, "static", 1);
        [["size", String(shape.size)], ["align", "8"], ["drop", ""], ["area", ""]].forEach(([k, v], i) => {
          pen.cell(rx, ty + heads + i * row, rw, row + 1, { of: "static", key: k, text: v || (k === "drop" ? "nothing to do" : ""), size: font });
        });
        tag("machine code", cy, "code", 1);
        pen.cell(rx, cy + heads, rw, row, { of: "code", text: `${shape.name}::area`, size: font });
      });
    });

    // Where the pointers lead. The first arrow is always there.
    const u = rw / 5;
    const wide = clamp(W / 330, 2, 3);
    const areaY = ty + heads + 3.5 * row;
    const codeY = cy + heads + row / 2;
    if (side) {
      const from = sx + sw - 18;
      const y = hr + row / 2;
      // To the numbers it comes in from below, to the shape from the left.
      pen.arrow({ x: from, y: w0 + row / 2 }, { x: rx + u * 1.5, y: hr + row + 6 }, { alpha: 1 - clamp(dyn * 3), wide, bend: "x" });
      pen.arrow({ x: from, y: w0 + row / 2 }, { x: rx - 5, y }, { grow: part(dyn, 0.4, 0.8), wide });
      pen.arrow({ x: from, y: w1 + row / 2 }, { x: rx - 5, y: ty + heads + row * 0.5 }, { grow: part(dyn, 0.6, 1), wide });
      const r = rx + rw;
      pen.arrow({ x: r - 16, y: areaY }, { x: r - rw * 0.2, y: cy + heads - 5 }, { grow: dyn * part(call, 0.35, 0.8), wide, bend: "y" });
    } else {
      const from = sx + sw - 14;
      const r = rx + rw;
      pen.arrow({ x: sx + half - 14, y: w0 + row / 2 }, { x: mix(rx + u * 1.5, rx + rw * 0.12, dyn), y: hr - 4 }, { wide, bend: "y" });
      pen.arrow({ x: from, y: w0 + row / 2 }, { x: r + 5, y: ty + heads + row * 0.5 }, { grow: part(dyn, 0.6, 1), wide, bend: lane * 1.1 });
      pen.arrow({ x: from, y: areaY }, { x: r + 5, y: codeY }, { grow: dyn * part(call, 0.35, 0.8), wide, bend: lane * 0.9 });
    }
    const ring = (y, p) => pen.box(rx - 4, y - 4, rw + 8, row + 9, { stroke: pen.tone("fg"), wide: 3, alpha: p });
    const on = 1 - s.on(4);
    ring(ty + heads + 3 * row, part(call, 0, 0.3) * on);
    ring(cy + heads, part(call, 0.75, 1) * on);
  },
};
