// A greeting becomes numbers, the numbers become switches, and the switches
// turn out to be a sliver of a program's memory.
import { mix, clamp, ease, part } from "./kit.js";

const text = "Hello, there.";
const letters = [...text];
const codes = letters.map((l) => l.charCodeAt(0));
const noise = (n) => { const x = Math.sin(n * 91.7) * 9301; return Math.floor((x - Math.floor(x)) * 256); };

export default {
  label: "How the words Hello, there. are stored in a computer's memory",
  bare: true,
  steps: [
    { say: "You read this as a greeting." },
    { say: "To the computer it’s thirteen numbers. An <b>H</b> is 72. An <b>e</b> is 101." },
    { say: "And every number is eight switches, on or off. 72 is <code>01001000</code>.", takes: 1.3 },
    { say: "Put them in a row and you have a piece of memory: one long line of bytes, each with its own address." },
    { say: "Step back, and that line is everything a program knows. The greeting is a sliver of its <b class=\"tint-static\">static data</b>.", takes: 1.7 },
  ],
  draw(pen, s) {
    const { W, H } = pen;
    const n = letters.length;
    const u = Math.min((W * 0.98) / n, 96, H * 0.15);
    const x0 = (W - u * n) / 2;
    const top = Math.max(u * 0.5, (H - u * 1.9 - Math.min(u * 0.8, (H * 0.6) / 8) * 8.6) / 2);
    const bit = Math.min(u * 0.8, (H - top - u * 2.1) / 8.6);
    const big = Math.min(H * 0.62, (W * 0.97) / pen.measure(text, 1, "read", 500));
    const full = pen.measure(text, big, "read", 500);
    const row = mix(H * 0.44, top, s.on(2, 0, 0.5));   // where the letters stand
    const cells = s.on(1);
    const bits = s.on(2);
    const line = s.on(3);
    const far = s.on(4);
    const midY = H * 0.45;

    // The line of bytes, and the address space it is part of.
    if (line > 0) {
      const colW = Math.min(W * 0.34, 250);
      const colX = W < 620 ? colW / 2 + 4 : W * 0.38;
      const map = pen.map(H * 0.02, H * 0.96);
      const homeY = map.static.y + map.static.h * 0.5;
      const small = (H * 0.96) / 420;
      const len = u * (small / u) ** far;
      const thick = mix(u, colW, ease(far));
      const { ctx } = pen;
      ctx.save();
      ctx.translate(mix(W / 2, colX, far), mix(midY, homeY, far));
      ctx.rotate((-Math.PI / 2) * far);
      const reach = (W + H) / 2;
      pen.with(part(line, 0.45, 1), () => {
        const spans = [["code", map.code], ["static", map.static], ["heap", map.heap], ["stack", map.stack]];
        const all = [(homeY - H * 0.98) / small, (homeY - H * 0.02) / small];
        pen.box(all[0] * len, -thick / 2, (all[1] - all[0]) * len, thick, { stroke: pen.tone("dim", far), wide: 2, fill: pen.tone("well") });
        for (const [of, box] of spans) {
          const a = (homeY - box.y - box.h) / small;
          const b = (homeY - box.y) / small;
          pen.box(a * len, -thick / 2, (b - a) * len, thick, { fill: pen.tone(`${of}-fill`, of === "static" ? mix(0.2, 0.85, far) : 0.9) });
        }
        if (len > 5) {
          const most = Math.ceil(reach / len);
          for (let i = -most; i < most; i++) {
            if (i >= -(n + 1) / 2 && i < (n - 1) / 2) continue;
            const a = (i + 0.5) * len;
            pen.box(a, -thick / 2, len + 1, thick, { stroke: pen.tone("static", 0.5 * (1 - far)), wide: 1 });
            pen.text(noise(i + 60), a + len / 2, 0, { size: u * 0.3, tone: "static", align: "center", alpha: 0.7 * (1 - part(far, 0, 0.3)) });
          }
        }
      });
      pen.with(part(line, 0.7, 1), () => {
        for (let i = 0; i < n; i++) pen.box((i - n / 2) * len, -thick / 2, len + 0.6, thick, { fill: pen.tone(far > 0.5 ? "fg" : "static-fill", 1), stroke: len > 8 ? pen.tone("well") : undefined, wide: 1.5 });
      });
      ctx.restore();
      if (far < 0.4) {
        const near = part(line, 0.8, 1) * (1 - part(far, 0, 0.25));
        letters.forEach((l, i) => {
          pen.text(codes[i], x0 + (i + 0.5) * u, midY, { size: u * 0.34, tone: "on-fill", align: "center", alpha: near });
          pen.text(l, x0 + (i + 0.5) * u, midY - u * 0.92, { size: u * 0.5, face: "read", align: "center", alpha: near });
          if (i % (u < 44 ? 4 : 2) === 0) {
            pen.box(x0 + (i + 0.5) * u - 1, midY + u * 0.58, 2, u * 0.22, { fill: pen.tone("dim"), alpha: near });
            const name = `0x40${(0x10 + i).toString(16)}`;
            const small = clamp(u * 0.28, 11, 17);
            const half = pen.measure(name, small) / 2 + 1;
            pen.text(name, clamp(x0 + (i + 0.5) * u, half, W - half), midY + u * 1.1, { size: small, tone: "dim", align: "center", alpha: near, weight: 500 });
          }
        });
      }
      const names = part(far, 0.75, 1);
      if (names) {
        const size = Math.min(clamp(H * 0.075, 17, 38), (W - colX - colW / 2 - 18) / pen.measure("Machine code", 1, "read", 500));
        const nx = colX + colW / 2 + (W < 620 ? 14 : 30);
        for (const [of, name] of [["stack", "Stack"], ["heap", "Heap"], ["static", "Static data"], ["code", "Machine code"]]) {
          pen.text(name, nx + (1 - names) * 16, map[of].y + map[of].h / 2 - (of === "static" ? size * 0.1 : 0), { size, face: "read", tone: of, weight: 500, alpha: names });
        }
        if (W > 620) {
          pen.text(text, colX - colW / 2 - 60, homeY, { size: size * 0.8, face: "read", align: "right", alpha: names, italic: true, weight: 500 });
          pen.arrow({ x: colX - colW / 2 - 50, y: homeY }, { x: colX - colW / 2 - 4, y: homeY }, { grow: names, alpha: names, wide: 2.4 });
        }
      }
    }

    // The letters, their numbers and their switches.
    const gone = part(line, 0.35, 0.8);
    if (gone < 1) {
      let run = 0;
      letters.forEach((l, i) => {
        const natural = pen.measure(l, big, "read", 500);
        const from = { x: (W - full) / 2 + run + natural / 2, y: H * 0.47 };
        run += natural;
        const p = ease(clamp(s.on(1) * 1.5 - i * 0.035));
        const cx = x0 + (i + 0.5) * u;
        const y = mix(from.y, row, p);
        pen.with(1 - gone, () => {
          pen.box(x0 + i * u, row - u / 2, u + 1.5, u, { stroke: pen.tone("static"), wide: 1.5, alpha: part(cells, 0.5, 1) * 0.8 });
          pen.text(l, mix(from.x, cx, p), y, { size: mix(big, u * 0.6, p), face: "read", align: "center", weight: 500 });
          const drop = part(cells, 0.55 + i * 0.012, 0.85 + i * 0.012);
          pen.text(codes[i], cx, mix(row, row + u * 0.95, ease(drop)), { size: clamp(u * 0.36, 9.5, 30), tone: "static", align: "center", alpha: drop });
        });
        for (let b = 0; b < 8; b++) {
          const q = ease(clamp(bits * 2.2 - b * 0.09 - i * 0.03));
          if (q <= 0) continue;
          const lit = (codes[i] >> (7 - b)) & 1;
          const h = bit * 0.9;
          const w = u * 0.84;
          const home = top + u * 1.5 + b * bit * 1.03;
          const by = mix(mix(top + u * 0.95, home, q), midY - h / 2, ease(line));
          pen.box(cx - w / 2, by, w, h, { fill: lit ? pen.tone("static-fill") : pen.tone("static", 0.14), alpha: q * (1 - part(line, 0.75, 1)) });
        }
      });
    }
  },
};
