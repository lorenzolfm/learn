// A future that points into itself can't change address.
import { mix, clamp, ease } from "./kit.js";

export default {
  label: "Moving a future that holds a reference to its own data",
  steps: [
    { at: [1], say: "Before the first <code>poll</code> none of this code has run. The future has no references in it, so it can be moved around like any other value." },
    { at: [2, 3, 4], say: "Once it’s been polled, both <code>text</code> and <code>r</code> are inside the future, since they’re used after the <code>.await</code>. So <code>r</code> points into the very value that holds it.", takes: 1.3 },
    { at: [4], say: "Let’s move it. A move copies the bytes, and an address is just bytes: <code>r</code> <b class=\"tint-bad\">still points at the old place</b>.", takes: 1.6 },
    { at: [4], say: "That’s what <code>Pin</code> rules out. With <code>Box::pin</code>, the future stays put on the <b class=\"tint-heap\">heap</b>, and what you pass around is the pointer to it.", takes: 1.4 },
  ],
  draw(pen, s) {
    const d = pen.desk({ rows: 4.6, tallHeap: 0.5, maxRow: 58, heads: 1 });
    const { W, H } = pen;
    const strip = d.strip.w;
    const left = d.stack.x;
    const area = W - left - 6;
    const small = W < 520;
    const bow = clamp(area * 0.09, 26, 70);
    const w = Math.min(area - bow - 8, 520 * pen.big);
    const x = left;
    const row = clamp((H - 30) / 8.6, 18, 52 * pen.big);
    const head = pen.head(row);
    const poll = s.on(1);
    const move = s.on(2);
    const pin = s.on(3);
    pen.strip(d.strip.x, d.strip.y, strip, d.strip.h, { stack: Math.max(1 - pin, pin), heap: pin });
    const yA = 2;
    const yB = yA + head + row * 3 + row * 0.9;
    // The future, at an address. r's arrow is drawn apart.
    const future = (y, alpha, own, name, of) => pen.frame(x, y, w, row, { name, of, alpha, live: own, rows: [
      { k: "state", v: poll > 0.5 ? "at send()" : "not started" },
      { k: "text", v: poll > 0.5 ? "h i" : "", own: poll },
      { k: "r", v: "", own: poll },
    ] });
    const mid = (y, i) => y + head + (i + 0.5) * row;
    const loop = (y, to, o) => pen.arrow({ x: x + w - 24, y: mid(y, 2) }, { x: x + w + 5, y: mid(to, 1) }, { bend: bow, ...o });
    const plain = 1 - ease(clamp(pin * 2));
    pen.with(plain, () => {
      future(yA, 1, 1 - move, small ? "the future" : "the future, in one place", "stack");
      if (move > 0) {
        const p = clamp(move * 1.25);
        future(mix(yA, yB, p), clamp(move * 5), 1, small ? "moved" : "the future, in another place", "stack");
        loop(mix(yA, yB, p), yA, { tone: "bad", dash: true });
      } else loop(yA, yA, { grow: poll });
      if (move > 0) pen.box(x - 4, yA + head + row - 4, w + 8, row + 9, { stroke: pen.tone("bad"), wide: 3, alpha: move });
    });
    const boxed = ease(clamp(pin * 2 - 1));
    pen.with(boxed, () => {
      const py = yA;
      pen.frame(x, py, w, row, { name: "a", rows: [{ k: "Pin<Box>", v: "moved" }], live: 0 });
      const p2 = py + head + row * 1.25;
      pen.frame(x, p2, w, row, { name: "b", rows: [{ k: "Pin<Box>", v: "" }] });
      const fy = p2 + head + row * 1.55;
      pen.frame(x, fy, w, row, { name: small ? "pinned" : "the future, pinned", of: "heap", rows: [{ k: "state", v: "at send()" }, { k: "text", v: "h i" }, { k: "r", v: "" }] });
      pen.arrow({ x: x + w * 0.72, y: mid(p2, 0) }, { x: x + w * 0.72, y: fy + head - 3 }, { bend: "y" });
      loop(fy, fy, {});
    });
  },
};
