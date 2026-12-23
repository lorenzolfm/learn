// The compiler takes a promise from one line and uses it on the lines around it.
import { clamp, mix, ease, part } from "./kit.js";

const seen = { 0: 30, 1: 20, 7: 0 };
const pick = (n) => ({ label: `i = ${n}`, pressed: (s) => s.wish.i === n, run: (s) => { s.wish.i = s.values.i = n; s.values.run = 0; s.wish.run = 1; } });

export default {
  label: "How the optimizer turns a promise into deleted code",
  values: { i: 1, run: 0 },
  enter(s, i) { if (i < 4) { s.wish.run = s.values.run = 0; } else { s.wish.i = s.values.i = 7; s.values.run = 0; s.wish.run = 1; } s.freshen(); },
  steps: [
    { at: [3, 5, 6, 7, 9, 10, 11, 12, 13], say: "The function as we wrote it: remember if the item exists, read the price, and only then look at what we remembered." },
    { at: [6], say: "<code>get_unchecked</code> has a condition: <code>i</code> is less than 3. By writing <code>unsafe</code> we promised it’s true." },
    { at: [3], say: "The compiler believes us, and takes it as a fact for every line around the read, not just for that one. If <code>i</code> is always less than 3, then <code>exists</code> is always <code>true</code>.", takes: 1.6 },
    { at: [11, 12, 13], say: "And if <code>exists</code> is always <code>true</code>, nobody can reach the <code>else</code>. The compiler deletes it, along with the comparison.", takes: 1.6 },
    { at: [9, 10], say: "What’s left is correct for every <code>i</code> we promised. For the others, the line that would have caught the mistake <b class=\"tint-bad\">isn’t there anymore</b>.",
      play: [0, 1, 7].map(pick) },
  ],
  draw(pen, s) {
    const { W, H } = pen;
    const w = Math.min(W - 6, 620 * pen.big);
    const x = (W - w) / 2;
    const row = Math.min((H - 8) / 7.4, 62 * pen.big);
    const gap = row * 0.62;
    const used = row * 4 + gap * 3 + row * 1.1;
    const y0 = Math.max(4, (H - used) / 2);
    const y = (i) => y0 + i * (row + gap);
    const size = clamp(Math.min(row * 0.36, w / 27), 11, 23);
    const fact = s.on(1);
    const back = s.on(2, 0, 0.45);
    const sure = s.on(2, 0.4, 0.7);
    const cut = s.on(3, 0.2, 0.8);
    const free = s.on(4, 0.4, 1);
    const run = ease(s.value("run")) * free;
    const i = Math.round(s.value("i"));
    const wrong = i > 2;
    const half = (w - 14) / 2;
    const one = w * 0.6;

    // Two blocks in a column on the left, the fact they depend on at their right.
    const block = (bx, by, bw, text, { gone = 0, hot = 0 } = {}) => {
      pen.cell(bx, by, bw, row, { of: "code", own: 1 - gone, text, size, dash: true, ghost: 0.6, alpha: mix(1, 0.55, gone) });
      if (hot > 0) pen.box(bx - 5, by - 5, bw + 10, row + 10, { stroke: pen.tone("fg"), wide: 3, alpha: hot });
    };
    const mid = x + one / 2;
    const lx = x + half / 2;
    const rx = x + half + 14 + half / 2;
    const down = (a, b, alpha, dash) => pen.arrow(a, b, { bend: "y", wide: 2.5, alpha, dash });
    down({ x: mid, y: y(0) + row }, { x: mid, y: y(1) - 3 }, 1 - 0.65 * cut);
    down({ x: mid, y: y(1) + row }, { x: mid, y: y(2) - 3 }, 1 - cut);
    down({ x: mid - one * 0.18, y: y(2) + row }, { x: lx, y: y(3) - 3 }, 1 - cut);
    down({ x: mid + one * 0.18, y: y(2) + row }, { x: rx, y: y(3) - 3 }, 1 - cut, cut > 0.3);
    down({ x: lx, y: y(1) + row }, { x: lx, y: y(3) - 3 }, cut);

    block(x, y(0), one, sure > 0.5 ? "exists = true" : "exists = i < 3", { gone: cut });
    block(x, y(1), one, "read prices[i]", { hot: s.during(1, 2) });
    pen.with(1 - cut, () => block(x, y(2), one, sure > 0.5 ? "if true" : "if exists"));
    block(x, y(3), half, "print the price");
    block(x + half + 14, y(3), half, "print “no item”", { gone: cut });

    // The promise, and where it travels to.
    const tw = w - one - 26;
    const tx = x + one + 26;
    const tag = (ty, alpha) => pen.with(alpha, () => {
      pen.box(tx, ty + row * 0.1, tw, row * 0.8, { fill: pen.tone("fg") });
      pen.text("i < 3", tx + tw / 2, ty + row / 2, { size, align: "center", tone: "well" });
      pen.line({ x: x + one, y: ty + row / 2 }, { x: tx, y: ty + row / 2 }, { tone: "fg", wide: 3 });
    });
    const keep = 1 - s.on(4, 0, 0.4);
    tag(y(1), fact * keep);
    if (back > 0) { tag(mix(y(1), y(0), back), back * keep * (1 - cut)); tag(mix(y(1), y(2), back), back * keep * (1 - cut)); }

    // Running what is left.
    const tone = wrong ? "bad" : "fg";
    if (free > 0) pen.with(free, () => {
      const p1 = part(run, 0, 0.35);
      const p2 = part(run, 0.45, 0.8);
      pen.box(x - 5, mix(y(1), y(3), p2) - 5, mix(one, half, p2) + 10, row + 10, { stroke: pen.tone(tone), wide: 4, alpha: p1 });
      const c = Math.min(tw / 4.4, row * 0.72);
      const cx = tx + (tw - c * 4.2) / 2;
      pen.cell(cx + c * 3.2, y(1) + (row - c) / 2, c + 1, c + 1, { own: 0, text: "?", size: Math.min(size, c * 0.46), alpha: wrong ? 1 : 0.35, dash: true });
      if (wrong) pen.box(cx + c * 3.2 - 3, y(1) + (row - c) / 2 - 3, c + 7, c + 7, { stroke: pen.tone("bad"), wide: 3, alpha: p1 });
      [30, 20, 10].forEach((v, k) => {
        pen.cell(cx + k * c, y(1) + (row - c) / 2, c + 1, c + 1, { text: String(v), size: Math.min(size, c * 0.46) });
      });
      if (!wrong) pen.box(cx + i * c - 3, y(1) + (row - c) / 2 - 3, c + 7, c + 7, { stroke: pen.tone("fg"), wide: 3, alpha: p1 });
      if (wrong) pen.text("reads past the end", tx + tw / 2, y(1) + row + size * 0.6, { size: Math.min(size * 0.85, tw / 11), tone: "bad", align: "center", alpha: p1 });
      pen.text(`item ${i}: ${seen[i]}`, x, y(3) + row + row * 0.62, { size: size * 1.25, tone, alpha: part(run, 0.8, 1) });
    });
  },
};
