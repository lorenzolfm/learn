// The same source, the same input, two builds that disagree.
import { clamp, mix, part, ease } from "./kit.js";

const debug = [["read x", 5, 5], ["n += 5", "", 10], ["read x", 10, 10], ["n += 10", "", 20]];
const release = [["read x", 5, 5], ["double it", 10, 5], ["n += 10", "", 15]];

export default {
  label: "Two references to the same number, compiled with and without optimizations",
  steps: [
    { at: [9], say: "Both references come from the same raw pointer, so <code>total</code> and <code>x</code> are the same place: <code>n</code>. The borrow checker doesn’t look behind raw pointers." },
    { at: [1, 2, 3, 4], say: "Without optimizations the machine does what the lines say. The first one changes <code>n</code>, so the second one reads a 10.", takes: 2 },
    { at: [1, 2, 3, 4], say: "With optimizations it reads <code>x</code> once. <code>total</code> is a <code>&amp;mut</code>, so nothing else can be pointing at <code>n</code>, and <code>x</code> can’t have changed.", takes: 2 },
    { at: [9], say: "The compiler didn’t make a mistake. We told it that <code>total</code> was exclusive, and <b class=\"tint-bad\">that wasn’t true</b>." },
  ],
  draw(pen, s) {
    const { W, H } = pen;
    const gap = clamp(W * 0.06, 14, 60);
    const w = Math.min((W - gap - 4) / 2, 300 * pen.big);
    const x0 = (W - w * 2 - gap) / 2;
    const row = Math.min((H - 4) / 9.6, 54 * pen.big);
    const used = row * 9.3;
    const y0 = Math.max(2, (H - used) / 2);
    const size = clamp(Math.min(row * 0.42, w / 11.5), 11, 22);
    const lie = s.on(3);
    const lane = (k, name, ops, on) => {
      const x = x0 + k * (w + gap);
      const come = (i) => clamp((on * 1.05 * ops.length) - i);
      pen.text(name, x, y0 + row * 0.4, { size, tone: "dim", weight: 600 });
      // total and x, both leading to n
      const half = (w - 10) / 2;
      const top = y0 + row * 0.9;
      const ny = y0 + row * 2.9;
      pen.cell(x, top, half, row * 0.9, { text: "total", size });
      pen.cell(x + half + 10, top, half, row * 0.9, { text: "x", size });
      pen.arrow({ x: x + half / 2, y: top + row * 0.9 }, { x: x + w * 0.36, y: ny - 3 }, { bend: "y", wide: 2.5, tone: "fg", other: "bad", p: lie });
      pen.arrow({ x: x + half * 1.5 + 10, y: top + row * 0.9 }, { x: x + w * 0.64, y: ny - 3 }, { bend: "y", wide: 2.5, tone: "fg", other: "bad", p: lie });
      let n = 5;
      ops.forEach((op, i) => { if (come(i) > 0.6) n = op[2] === undefined ? n : (op[0].startsWith("n") ? op[2] : n); });
      pen.cell(x, ny, w, row * 1.3, { key: "n", text: String(n), size: size * 1.35 });
      ops.forEach((op, i) => {
        const p = ease(come(i));
        const y = ny + row * 1.75 + i * row * 1.02;
        pen.with(p, () => {
          pen.cell(x, y, w, row * 0.92, { of: "code", key: op[1] === "" ? "" : op[0], text: op[1] === "" ? op[0] : String(op[1]), size, align: "center" });
        });
        if (p < 1) pen.box(x, y, w, row * 0.92, { stroke: pen.tone("code", 0.3), wide: 1, alpha: 1 - p });
      });
      if (k === 1) pen.text("no second read", x + w / 2, ny + row * 1.75 + 3 * row * 1.02 + row * 0.46, { size: size * 0.9, tone: "dim", align: "center", weight: 500, alpha: on > 0.98 ? 1 : 0 });
      pen.box(x - 5, ny - 5, w + 10, row * 1.3 + 10, { stroke: pen.tone("bad"), wide: 4, alpha: lie });
    };
    lane(0, W < 520 ? "debug" : "cargo run", debug, s.on(1));
    lane(1, W < 520 ? "release" : "cargo run --release", release, s.on(2));
  },
};
