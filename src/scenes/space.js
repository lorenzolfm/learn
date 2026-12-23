// The address space a program is given, filled region by region.
import { mix, clamp, part } from "./kit.js";

export default {
  label: "The address space of a program, from machine code at the low addresses to the stack at the high ones",
  steps: [
    { say: "The operating system hands the program a private range of addresses. Nothing is in it yet." },
    { say: "At the very bottom goes the <b class=\"tint-code\">machine code</b>: the instructions that control what the program does." },
    { say: "Next to it, the <b class=\"tint-static\">static data</b>. It’s there for as long as the program runs." },
    { say: "The <b class=\"tint-stack\">stack</b> starts at the other end, at the high addresses, and grows down." },
    { say: "The <b class=\"tint-heap\">heap</b> starts above the static data and grows up." },
    { say: "So the two of them grow towards each other, into the free space in the middle." },
  ],
  draw(pen, s) {
    const { W, H } = pen;
    const w = Math.min(W * 0.46, 380);
    const x = W < 620 ? 2 : W / 2 - w * 0.86;
    const y = 2;
    const h = H - 4;
    const size = Math.min(clamp(H * 0.085, 18, 46), (W - x - w - (W < 620 ? 18 : 40)) / pen.measure("Machine code", 1, "read", 500));
    const small = clamp(H * 0.034, 13, 18);
    const code = h * 0.15 * s.on(1);
    const data = h * 0.1 * s.on(2);
    const more = s.on(5);
    const stack = h * mix(0.24 * s.on(3), 0.34, more);
    const heap = h * mix(0.18 * s.on(4), 0.27, more);
    pen.box(x, y, w, h, { stroke: pen.tone("dim"), fill: pen.tone("bg"), wide: 2 });
    pen.within(x + 2, y + 2, w - 4, h - 4, () => {
      const base = y + h;
      const pad = w * 0.06;
      pen.box(x, base - code, w, code, { fill: pen.tone("code-fill") });
      pen.within(x, base - code, w, code, () => {
        const row = (h * 0.15) / 7;
        for (let i = 0; i < 6; i++) for (let j = 0, at = pad; j < 3; j++) {
          const wide = w * [0.13, 0.2, 0.09, 0.26, 0.16, 0.11, 0.3][(i * 3 + j * 5) % 7];
          pen.box(x + at, base - h * 0.15 + row * (i + 0.8), wide, row * 0.42, { fill: pen.tone("on-fill", 0.7) });
          at += wide + w * 0.04;
        }
      });
      pen.box(x, base - code - data, w, data, { fill: pen.tone("static-fill") });
      pen.within(x, base - code - data, w, data, () => {
        [..."HELLO"].forEach((l, i) => pen.text(l, x + pad + (i + 0.4) * w * 0.11, base - code - h * 0.05, { size: Math.min(w * 0.1, h * 0.05), tone: "on-fill", align: "center" }));
      });
      const floor = base - code - data;
      pen.within(x, floor - heap, w, heap, () => {
        pen.box(x, floor - heap, w, heap, { fill: pen.tone("heap-fill", 0.28) });
        const row = h * 0.045;
        const parts = [[0, 0.3], [0.36, 0.2], [0.62, 0.38], [0, 0.18], [0.24, 0.5], [0.8, 0.2], [0, 0.55], [0.6, 0.22], [0.12, 0.3], [0.5, 0.42], [0, 0.4], [0.7, 0.3]];
        parts.forEach(([a, b], i) => pen.box(x + 3 + a * (w - 6), floor - row * (Math.floor(i / 2.4) + 1) + 2, b * (w - 6), row - 4, { fill: pen.tone("heap-fill") }));
      });
      pen.within(x, y, w, stack, () => {
        const frame = h * 0.12;
        for (let i = 0; i < 3; i++) {
          pen.box(x, y + i * frame, w, frame - 3, { fill: pen.tone("stack-fill") });
          for (let j = 0; j < 3; j++) pen.box(x + pad, y + i * frame + frame * (0.2 + j * 0.22), w * [0.5, 0.34, 0.42][(i + j) % 3], frame * 0.09, { fill: pen.tone("on-fill", 0.7) });
        }
      });
    });
    const lx = x + w + (W < 620 ? 16 : 34);
    const name = (str, of, at, p) => pen.text(str, lx + (1 - p) * 20, at, { size, face: "read", weight: 500, tone: of, alpha: p });
    pen.text("high addresses", lx, y + small * 0.7, { size: small, tone: "dim", weight: 500, alpha: 1 });
    pen.text("low addresses", lx, y + h - small * 0.7, { size: small, tone: "dim", weight: 500, alpha: 1 });
    name("Machine code", "code", y + h - h * 0.095, part(s.on(1), 0.3, 1));
    name("Static data", "static", y + h - h * 0.2, part(s.on(2), 0.3, 1));
    name("Stack", "stack", y + h * 0.13, part(s.on(3), 0.3, 1));
    name("Heap", "heap", y + h - h * 0.34, part(s.on(4), 0.3, 1));
    const free = Math.max(1 - s.on(1), more);
    pen.text("free space", x + w / 2, mix(y + h / 2, y + stack + (h - stack - code - data - heap) / 2, s.on(3)), { size: small * 1.15, tone: "dim", align: "center", weight: 500, alpha: mix(0.55, 1, free) });
    const grow = (from, to, of, p) => pen.arrow({ x: lx + size * 0.35, y: from }, { x: lx + size * 0.35, y: to }, { tone: of, grow: p, alpha: p, wide: 4, bend: "y" });
    grow(y + h * 0.2, y + h * 0.36, "stack", part(s.on(3), 0.5, 1));
    grow(y + h - h * 0.4, y + h - h * 0.55, "heap", part(s.on(4), 0.5, 1));
  },
};
