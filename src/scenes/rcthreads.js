// An Rc's count is a plain number. Two threads cloning at once lose one of the
// clones, and later the value is freed while somebody still has it.
import { mix, clamp, part, ease } from "./kit.js";
import { fit } from "./interleave.js";

export default {
  label: "Two threads cloning the same Rc at the same time",
  steps: [
    { say: "Let’s pretend an <code>Rc</code> could cross threads. Each thread has one, and both point to the same chunk of the <b class=\"tint-heap\">heap</b>, which knows it has 2 owners." },
    { say: "Both threads clone at the same moment. Each one reads a 2, adds one and writes back a 3. Four owners, and the count says <b class=\"tint-bad\">3</b>.", takes: 3 },
    { say: "Now three of the four are dropped, and each drop takes one off the count. What happens to the value?", ask: { options: ["It stays, somebody has it", "It’s freed"], right: 1 } },
    { say: "The count gets to 0, so the chunk is freed. The last <code>Rc</code> doesn’t know: another <b class=\"tint-bad\">dangling pointer</b>.", takes: 3 },
    { say: "An <code>Arc</code> does the same thing with <code>fetch_add</code> and <code>fetch_sub</code>. No clone gets lost, so the count goes to 4 and then back to 1.", takes: 3.4 },
  ],
  draw(pen, s) {
    const { W, H } = pen;
    const { t } = s;
    // The first run with an Rc, then the same one with an Arc.
    const arc = t > 3.12;
    const wipe = 1 - part(t, 3, 3.12) + part(t, 3.12, 3.24);
    const clone = arc ? part(t, 3.24, 3.6) : part(t, 0, 1);
    const drops = 3 * (arc ? part(t, 3.65, 3.98) : part(t, 2.05, 2.9));
    const read = part(clone, 0, 0.35);
    const write = part(clone, 0.6, 0.95);
    const sum = part(clone, 0.4, 0.5);
    let count = write < 1 ? 2 : 3;
    if (arc) count = 2 + (clone > 0.45 ? 1 : 0) + (clone > 0.95 ? 1 : 0);
    // The order they go in: both of thread 1's, then the clone of thread 2.
    const live = [1 - part(drops, 0.2, 0.8), 1 - part(drops, 1.2, 1.8), 1, 1 - part(drops, 2.2, 2.8)];
    count -= Math.floor(drops + 0.2);
    const freed = !arc && drops > 2.85 ? part(drops, 2.85, 3) : 0;

    const row = Math.min(H / 8.4, 58 * pen.big);
    const gap = clamp(W * 0.1, 22, 170);
    const col = Math.min((W - gap - 8) / 2, 400 * pen.big);
    const x0 = (W - col * 2 - gap) / 2;
    const xs = [x0, x0 + col + gap];
    const y0 = Math.max(0, (H - row * 8.3) / 2);
    const u = (col - 8) / 2;
    const name = arc ? "Arc" : "Rc";
    const size = fit(pen, "clone", u - 12, clamp(row * 0.42, 11, 24));
    const hy = y0 + row * 6.3;
    const ch = row * 1.2;
    const wide = Math.min(col * 2 + gap, 560 * pen.big, W - 10);
    const hx = (W - wide) / 2;
    const cs = Math.min(clamp(ch * 0.44, 13, 28), wide / 19);
    pen.with(wipe, () => {
      xs.forEach((x, who) => {
        pen.text(`thread ${who + 1}`, x, y0 + row * (arc ? 1.95 : 0.45), { size: clamp(row * 0.46, 13, 24), tone: "stack" });
        // An Arc needs no copy of the count on the stack.
        const n = sum > 0.5 ? "3" : read > 0.96 ? "2" : "?";
        if (!arc) pen.cell(x, y0 + row, col, row, { own: n === "?" ? 0 : 1, key: "n", text: n, size: size * 1.05 });
        for (const j of [0, 1]) {
          const alive = live[who * 2 + j];
          const here = j ? part(clone, 0.9, 1) : 1;
          pen.cell(x + j * (u + 8), y0 + row * 2.5, u, row * 1.1, { own: alive, text: j ? "clone" : name, size, alpha: here, dash: true, ghost: 0.6 });
          const a = { x: x + j * (u + 8) + u / 2, y: y0 + row * 3.6 };
          const b = { x: hx + wide * 0.5 * (0.14 + 0.24 * (who * 2 + j)), y: hy - (freed ? 8 : 3) };
          const last = who === 1 && j === 0;
          pen.arrow(a, b, { bend: "y", grow: here, alpha: here * alive, other: "bad", p: last ? freed : 0, dash: last && freed > 0.5 });
        }
      });
      const half = wide / 2;
      pen.cell(hx, hy, half - 1, ch, { of: "heap", own: 1 - freed, key: "count", text: String(count), size: cs, dash: true, ghost: 0.7 });
      pen.cell(hx + half + 1, hy, half - 1, ch, { of: "heap", own: 1 - freed, text: "[\"ana\", \"bia\"]", size: Math.min(cs, (half - 14) / 8.8), dash: true, ghost: 0.7 });
      const wrong = arc ? 0 : write * (1 - part(drops, 2.85, 3));
      if (write >= 1 && wrong) pen.box(hx - 5, hy - 5, half + 9, ch + 10, { stroke: pen.tone("bad"), wide: 4, alpha: wrong });
      if (freed) pen.box(hx - 5, hy - 5, wide + 10, ch + 10, { stroke: pen.tone("bad"), wide: 4, alpha: freed });
      const owners = 2 + (clone > 0.95 ? 2 : 0) - Math.floor(drops + 0.2);
      const line = freed > 0.5 ? "freed, with 1 owner left" : `${owners} owner${owners === 1 ? "" : "s"}`;
      pen.text(line, W / 2, hy + ch + row * 0.45, { size: clamp(row * 0.4, 13, 22), tone: "dim", other: "bad", p: freed, align: "center" });
      if (!arc) xs.forEach((x, who) => {
        const c = { x: hx + half - cs * 1.2, y: hy + ch / 2 };
        const n = { x: x + col - size * 1.2, y: y0 + row * 1.5 };
        pen.fly("2", c, n, ease(read), { of: "heap", size: size, arc: 0 });
        pen.fly("3", n, c, ease(write), { size: size, arc: 0 });
      });
      else xs.forEach((x, who) => pen.fly("+1", { x: x + col / 2, y: y0 + row * 1.6 }, { x: hx + half - cs * 1.2, y: hy + ch / 2 }, ease(who ? part(clone, 0.5, 0.95) : part(clone, 0, 0.45)), { size, arc: 0 }));
    });
  },
};
