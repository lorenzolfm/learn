// One page needs many answers, and waits for the slowest of them.
import { clamp, mix, part, ease } from "./kit.js";

const share = (n) => Math.round(100 * (1 - 0.99 ** n));  // of 100 pages, how many meet a slow call
const quick = [0.2, 0.26, 0.17, 0.3, 0.22, 0.19, 0.27, 0.23];
const LATE = 5;
// Red squares land all over the grid: 61 and 100 share no factor.
const order = Array.from({ length: 100 }, (_, i) => (i * 61 + 23) % 100);

export default {
  label: "A page that waits for many calls",
  values: { n: 100, share: share(100) },
  enter(s, i) { if (i < 5) { s.wish.n = s.values.n = 100; s.wish.share = s.values.share = share(100); s.freshen(); } },
  steps: [
    { say: "To build a page, a server asks another one for data. 99 times out of 100 the answer is quick." },
    { say: "Most pages need more than one answer. These eight calls run at the same time, and the page is ready when the <b>last</b> one is back.", takes: 1.4 },
    { say: "So it takes just one slow call. Seven quick answers don’t help: the page waits for the slow one.", takes: 1.4 },
    { say: "Say a page makes 100 calls, and each has a 1 in 100 chance of being slow. How many pages are slow?", ask: { options: ["About 1 in 100", "About 1 in 3", "About 2 in 3"], right: 2 } },
    { say: "About 63 in 100. Each square is a page. To be quick it has to be lucky 100 times in a row, and 0.99<sup>100</sup> is only 0.37.", takes: 1.8 },
    { say: "Every call is as reliable as before. What changes is how many of them a page depends on.",
      play: [1, 10, 50, 100].map((n) => ({ label: n === 1 ? "1 call" : `${n} calls`, pressed: (s) => s.wish.n === n, run: (s) => { s.wish.n = s.values.n = n; s.wish.share = share(n); } })) },
  ],
  draw(pen, s) {
    const { W, H } = pen;
    const small = clamp(Math.min(W / 40, H / 20), 12, 22);
    const grid = s.on(4, 0.2, 0.45);
    pen.with(1 - s.on(4, 0, 0.25), () => {
      const left = small * 4.4;
      const wide = W - left - 6;
      const row = Math.min((H - small * 2.6) / 8, 60 * pen.big);
      const y0 = Math.max(small * 2, (H - row * 8) / 2);
      const many = s.on(1);
      const slow = s.on(2);
      const ends = quick.map((q, i) => (i === LATE ? mix(q, 0.95, slow) : q));
      quick.forEach((_, i) => {
        const seen = i === 0 ? 1 : part(many, i * 0.05, i * 0.05 + 0.2);
        const y = mix(y0 + row * 3.5, y0 + row * i, many);
        const run = i === 0 ? 1 : part(many, 0.3, 1);
        pen.text(`call ${i + 1}`, 0, y + row / 2, { size: small, tone: "dim", weight: 500, alpha: seen });
        pen.box(left, y + row * 0.16, wide * ends[i] * run, row * 0.68, { fill: pen.tone("flow-fill", 1, "bad", i === LATE ? slow : 0), alpha: seen });
      });
      const end = left + wide * mix(quick[0], Math.max(...ends), part(many, 0.5, 1));
      const from = mix(y0 + row * 3.5, y0, many);
      const to = mix(y0 + row * 4.5, y0 + row * 8, many);
      pen.line({ x: end, y: from - 4 }, { x: end, y: to }, { tone: "fg", wide: 3 });
      const word = "page ready";
      const half = pen.measure(word, small) / 2;
      pen.text(word, clamp(end, half, W - half), from - small, { size: small, align: "center" });
    });
    pen.with(grid, () => {
      const side = W > H * 1.35;
      const u = Math.min(side ? H / 10 : (H - small * 5) / 10, side ? (W * 0.6) / 10 : W / 10);
      const x0 = side ? W * 0.5 - u * 9 + u * 2 : (W - u * 10) / 2;
      const y0 = side ? (H - u * 10) / 2 : small * 5;
      const count = s.value("share") * s.on(4, 0.4, 1);
      order.forEach((n, i) => {
        const hit = ease(clamp(count - i));
        pen.box(x0 + (n % 10) * u + 2, y0 + Math.floor(n / 10) * u + 2, u - 4, u - 4, { fill: pen.tone("flow-fill", 1, "bad", hit) });
      });
      const big = small * 2.4;
      const tx = side ? x0 + u * 10 + small * 2 : x0;
      const ty = side ? H / 2 - big * 0.5 : big * 0.55;
      pen.text(`${Math.round(count)} in 100`, tx, ty, { size: big, face: "read", weight: 500, tone: "bad" });
      const n = s.value("n");
      pen.text(`pages slow, ${n} ${n === 1 ? "call" : "calls"} each`, tx, ty + big * 0.95, { size: small, tone: "dim", weight: 500 });
    });
  },
};
