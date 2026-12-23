// A hundred requests, one bar each: what an average hides and a percentile shows.
import { clamp, mix, part, ease } from "./kit.js";

const N = 100;
// Sorted times in ms: most are quick, a few are very slow.
const times = Array.from({ length: N }, (_, i) => Math.round(30 + 40 * (-Math.log(1 - (i + 0.5) / N)) ** 1.5));
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
const at = (p) => times[p - 1];           // with 100 requests, pN is the Nth fastest
const avg = mean(times);
const under = times.filter((t) => t < avg).length;
const SLOW = 5;
const worse = times.map((t, i) => (i >= N - SLOW ? t * 2 : t));
const top = times[N - 1];
// Arrival order: 37 and 100 share no factor, so this visits every place once.
const arrived = times.map((_, i) => (i * 37 + 11) % N);

export default {
  label: "The response times of a hundred requests",
  values: { worse: 0 },
  enter(s, i) { if (i < 5) { s.wish.worse = s.values.worse = 0; s.freshen(); } },
  steps: [
    { say: "A hundred requests to the same server, in the order they arrived. The taller the bar, the longer somebody waited." },
    { say: `The average is ${Math.round(avg)} ms. But ${under} of the 100 were faster than that. A few slow ones pull it up, so it isn’t what a typical user sees.` },
    { say: "Line them up from the fastest to the slowest instead.", takes: 1.6 },
    { say: `The one in the middle is the <b>median</b>, or <b>p50</b>: half of the requests took ${at(50)} ms or less. That’s the typical wait.` },
    { say: `Go further right for the unlucky ones. <b>p95</b> is ${at(95)} ms and <b>p99</b> is ${at(99)} ms: 1 request in 100 is slower still.`, takes: 1.4 },
    { say: "Make the five slowest take twice as long. The median doesn’t notice. The average moves a little. p99 doubles.",
      play: [{ label: "", name: (s) => (s.wish.worse ? "Put them back" : "Slow the worst five"), pressed: (s) => !!s.wish.worse, run: (s) => { s.wish.worse = s.wish.worse ? 0 : 1; } }] },
  ],
  draw(pen, s) {
    const { W, H } = pen;
    const small = clamp(Math.min(W / 44, H / 22), 12, 22);
    const base = H - small * 2;
    const high = base - small * 2.2;
    const u = W / N;
    const bad = ease(s.value("worse"));
    const scale = high / mix(top, top * 2, s.on(5, 0, 0.6));
    const sorted = s.on(2);
    const rise = s.on(4);
    const now = times.map((t, i) => mix(t, worse[i], bad));
    times.forEach((_, i) => {
      const p = ease(clamp(sorted * 1.6 - (arrived[i] / N) * 0.6));
      const x = mix(arrived[i], i, p) * u;
      const h = now[i] * scale;
      const hot = i >= N - SLOW ? rise : 0;
      pen.box(x + u * 0.12, base - h, u * 0.76, h, { fill: pen.tone("flow-fill", 1, "bad", hot) });
    });
    pen.line({ x: 0, y: base }, { x: W, y: base });
    const m = mean(now);
    const my = base - m * scale;
    const seen = s.on(1) * mix(1, 0.75, s.on(3));
    pen.line({ x: 0, y: my }, { x: W, y: my }, { grow: s.on(1), tone: "fg", alpha: seen, dash: [7, 6] });
    const word = `average ${Math.round(m)} ms`;
    pen.box(0, my - small * 1.6, pen.measure(word, small) + 6, small * 1.4, { fill: pen.tone("well"), alpha: part(s.on(1), 0.4, 1) });
    pen.text(word, 2, my - small * 0.9, { size: small, alpha: seen * part(s.on(1), 0.4, 1) });
    const mark = (p, on, lift) => {
      const x = (p - 0.5) * u;
      const y = base - lift * high;
      pen.line({ x, y: base }, { x, y }, { grow: on, tone: "fg", wide: 2 });
      pen.text(`p${p} ${Math.round(now[p - 1])} ms`, x - 8, y + small * 0.5, { size: small, align: "right", alpha: part(on, 0.5, 1) });
    };
    mark(50, s.on(3), 0.62);
    mark(95, s.on(4, 0, 0.55), 0.8);
    mark(99, s.on(4, 0.45, 1), 1);
    pen.text(sorted > 0.5 ? "fastest" : "first", 0, base + small, { size: small * 0.9, tone: "dim", weight: 500, alpha: Math.abs(sorted - 0.5) * 2 });
  },
};
