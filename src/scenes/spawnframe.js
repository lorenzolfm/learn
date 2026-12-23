// A thread that borrows from the frame of the thread that started it.
import { mix, clamp, part, ease } from "./kit.js";
import { fit } from "./interleave.js";

export default {
  label: "Two threads, two stacks and one heap",
  steps: [
    { say: "<code>main</code> has a <code>Vec</code>: three fields on its <b class=\"tint-stack\">stack</b>, two elements on the <b class=\"tint-heap\">heap</b>." },
    { say: "<code>thread::spawn</code> starts a second thread, with a stack of its own. If the closure only borrows <code>names</code>, there’s a reference from one stack to the other.", takes: 1.5 },
    { say: "Nothing forces <code>main</code> to stick around until the thread is done. If it returns first, what’s behind that reference?", ask: { options: ["Still names", "A popped frame"], right: 1 } },
    { say: "The frame is popped, the <code>Vec</code> is freed and the thread is still holding the address: a <b class=\"tint-bad\">dangling pointer</b>, with two threads this time.", takes: 1.5 },
    { say: "With <code>move</code>, the three fields go to the new thread’s stack. The elements stay where they are, because the heap belongs to both threads.", takes: 1.8 },
    { say: "With <code>thread::scope</code>, borrowing is fine: <code>main</code> can’t leave the scope while a thread is still running, so its frame is still there.", takes: 1.6 },
  ],
  draw(pen, s) {
    const { W, H } = pen;
    const { t } = s;
    const born = s.on(1, 0, 0.45);
    const gone = s.on(3, 0, 0.5) * (1 - s.on(4, 0, 0.2));
    const moved = s.on(4, 0.35, 0.9) * (1 - s.on(5, 0, 0.4));
    const lent = Math.max(s.on(1, 0.5, 1) * (1 - s.on(4, 0, 0.2)), s.on(5, 0.45, 0.9));
    const held = s.on(5, 0.6, 1);

    const row = Math.min(H / 8.7, 56 * pen.big);
    const gap = clamp(W * 0.13, 40, 210);
    const col = Math.min((W - gap - 8) / 2, 380 * pen.big);
    const x0 = (W - col * 2 - gap) / 2;
    const x1 = x0 + col + gap;
    const y0 = Math.max(0, (H - row * 8.6) / 2);
    const cy = y0 + row * 1.8;
    const size = fit(pen, "names.cap   2", col - 14, clamp(row * 0.42, 11, 24));
    const title = (str, x, state, bad, alpha) => {
      pen.text(str, x, y0 + row * 0.4, { size: fit(pen, "new thread", col, clamp(row * 0.46, 13, 24)), tone: "stack", alpha });
      pen.text(state, x, y0 + row * 1.25, { size: fit(pen, "waiting for thread", col, clamp(row * 0.36, 11, 18)), tone: bad ? "bad" : "dim", weight: 500, alpha });
    };
    title("main", x0, gone > 0.5 ? "returned" : held > 0.5 ? "waiting for thread" : "running", gone > 0.5, 1);
    title("new thread", x1, "running", 0, born);
    const fields = [["len", "2"], ["cap", "2"], ["ptr", ""]];
    const own = (1 - gone) * (1 - (moved > 0.96 ? 1 : 0));
    fields.forEach(([k, v], i) => {
      const y = cy + i * row;
      pen.cell(x0, y, col, row + 1, { own, key: `names.${k}`, text: v, size, dash: true, ghost: 0.6 });
      const there = moved > 0.96;
      pen.cell(x1, y, col, row + 1, { own: there ? 1 : i ? 0 : ease(lent), key: there ? `names.${k}` : i ? "" : lent > 0.3 ? "&names" : "", text: there ? v : "", size, alpha: born * (there || !i ? 1 : 0.35) });
      if (moved > 0.02 && moved <= 0.96) pen.cell(mix(x0, x1, moved), y, col, row + 1, { key: `names.${k}`, text: v, size });
    });
    const hy = cy + row * 4.9;
    const wide = Math.min(col * 1.3, 420 * pen.big);
    const hx = (W - wide) / 2;
    const u = wide / 2;
    const dead = gone > 0.6 ? part(gone, 0.6, 1) : 0;
    ["ana", "bia"].forEach((name, i) => pen.cell(hx + i * (u + 2), hy, u, row * 1.15, { of: "heap", own: 1 - dead, text: `"${name}"`, size: size * 1.1, dash: true, ghost: 0.6 }));
    pen.text(dead > 0.5 ? "heap: freed" : "heap: one, for every thread", W / 2, hy + row * 1.6, { size: fit(pen, "heap: one, for every thread", W - 10, clamp(row * 0.36, 11, 18)), tone: "heap", align: "center", weight: 500 });
    const py = cy + row * 2.5;
    // Both arrows go to where the chunk starts.
    const tip = { x: hx + u * 0.16, y: hy - 3 };
    pen.arrow({ x: x0 + col * 0.86, y: py }, tip, { bend: "y", alpha: (1 - dead) * (1 - part(moved, 0, 0.1)) });
    pen.arrow({ x: x1 + col * 0.86, y: py }, tip, { bend: "y", alpha: moved > 0.96 ? 1 : 0 });
    pen.arrow({ x: x1 + 1, y: cy + row / 2 }, { x: x0 + col + 4, y: cy + row / 2 }, { grow: lent, alpha: lent > 0.01 ? 1 : 0, other: "bad", p: gone, dash: gone > 0.5 });
    pen.box(x0 - 5, cy - 5, col + 10, row * 3 + 11, { stroke: pen.tone("bad"), wide: 4, alpha: gone * lent });
  },
};
