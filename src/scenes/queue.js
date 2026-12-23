// One worker and a line in front of it: waiting comes from bunching, and
// explodes as the worker runs out of spare time.
import { clamp, mix, part } from "./kit.js";

const WORK = 10;
const even = [0, 14, 28, 42, 56, 70, 84, 98];
const bunched = [0, 3, 7, 12, 58, 61, 64, 98];
const SPAN = 112;
// One worker, random arrivals, jobs of random length (the M/M/1 queue):
// the average response time, counted in jobs, is 1 / (1 - load).
const times = (load) => 1 / (1 - load);
const MOST = 20;

export default {
  label: "Requests waiting for one worker",
  values: { load: 0.9 },
  enter(s, i) { if (i < 5) { s.wish.load = s.values.load = 0.9; s.freshen(); } },
  steps: [
    { say: "One worker, eight requests, 10 ms of work each. They arrive neatly spaced, so nobody waits." },
    { say: "Same requests, same work, but now they arrive in bunches. The worker does one at a time, so the rest <b>queue</b>. The user feels both: the wait and the work.", takes: 2 },
    { say: "Real arrivals are random. Plot the average response time against how busy the worker is: at 50% load, requests already take twice as long as the work itself.", takes: 1.6 },
    { say: "Now push the worker to 90%. How long does a request take, compared with an idle server?", ask: { options: ["About 2 times", "About 4 times", "About 10 times"], right: 2 } },
    { say: "Ten times. The less spare time there is, the longer each bunch takes to clear, and the next one lands on top of it.", takes: 1.8 },
    { say: "Move the load yourself. From 90% to 95% is a small step in throughput, and it doubles the response time.",
      play: [50, 80, 90, 95].map((n) => ({ label: `${n}%`, pressed: (s) => Math.round(s.wish.load * 100) === n, run: (s) => { s.wish.load = n / 100; } })) },
  ],
  draw(pen, s) {
    const { W, H } = pen;
    const small = clamp(Math.min(W / 40, H / 20), 12, 22);
    pen.with(1 - s.on(2, 0, 0.25), () => {
      const row = Math.min((H - small * 3) / 8, 58 * pen.big);
      const y0 = Math.max(small * 1.8, (H - row * 8) / 2);
      const u = (W - 4) / SPAN;
      const p = s.on(1);
      let free = 0;
      even.forEach((_, i) => {
        const came = mix(even[i], bunched[i], p);
        const start = Math.max(came, free);
        free = start + WORK;
        const y = y0 + i * row + row * 0.16;
        const h = row * 0.68;
        pen.line({ x: 0, y: y + h / 2 }, { x: W, y: y + h / 2 }, { tone: "line", wide: 1 });
        if (start - came > 0.05) pen.box(came * u, y, (start - came) * u, h, { fill: pen.tone("bad", 0.25), stroke: pen.tone("bad"), dash: [5, 5] });
        pen.box(start * u, y, WORK * u, h, { fill: pen.tone("flow-fill") });
        if (start - came > 14) pen.text("wait", (came + (start - came) / 2) * u, y + h / 2, { size: Math.min(small, h * 0.6), tone: "bad", align: "center" });
      });
      pen.text("work", (WORK / 2) * u, y0 + row / 2, { size: Math.min(small, row * 0.4, (WORK * u) / 2.8), tone: "on-fill", align: "center" });
      pen.text("time →", W, y0 - small * 0.8, { size: small, tone: "dim", align: "right", weight: 500 });
    });
    pen.with(s.on(2, 0.2, 0.45), () => {
      const left = small * 3;
      const base = H - small * 2.2;
      const w = Math.min(W - left - small * 2, 1000 * pen.big);
      const x0 = left + Math.max(0, (W - left - small * 2 - w) / 2);
      const h = base - small * 2;
      const X = (load) => x0 + load * w;
      const Y = (n) => base - (n / MOST) * h;
      for (const n of [5, 10, 15, 20]) {
        pen.line({ x: x0, y: Y(n) }, { x: x0 + w, y: Y(n) }, { tone: "line", wide: 1 });
        pen.text(`${n}×`, x0 - 8, Y(n), { size: small, tone: "dim", align: "right", weight: 500 });
      }
      pen.line({ x: x0, y: base }, { x: x0 + w, y: base });
      for (const n of [0, 50, 100]) pen.text(`${n}%`, X(n / 100), base + small, { size: small, tone: "dim", align: "center", weight: 500 });
      pen.text("response time", x0 + 6, small * 0.7, { size: small, tone: "dim", weight: 500 });
      pen.text("load", X(0.75), base + small, { size: small, tone: "dim", align: "center", weight: 500 });
      const load = s.t >= 4.999 ? s.value("load") : mix(0.5 * s.on(2, 0.4, 1), 0.9, s.on(4));
      // The curve is known only as far as the dot has been, until it is free.
      const far = Math.max(load, 0.95 * part(s.t, 4.2, 5));
      const { ctx } = pen;
      ctx.save();
      ctx.strokeStyle = pen.tone("fg");
      ctx.lineWidth = 3.5;
      ctx.lineJoin = "round";
      ctx.beginPath();
      for (let i = 0; i <= 160; i++) { const l = (far * i) / 160; ctx.lineTo(X(l), Y(times(l))); }
      ctx.stroke();
      ctx.restore();
      const n = times(load);
      const hot = part(n, 3, 10);
      pen.line({ x: X(load), y: base }, { x: X(load), y: Y(n) }, { tone: "dim", dash: [5, 5] });
      pen.dot(X(load), Y(n), small * 0.55, { tone: "flow-fill", alpha: 1 - hot });
      pen.dot(X(load), Y(n), small * 0.55, { tone: "bad", alpha: hot });
      pen.text(`${n < 9.95 ? n.toFixed(1).replace(".0", "") : Math.round(n)}×`, X(load) - small * 1.1, Y(n) - small * 0.9, { size: small * 1.9, face: "read", weight: 500, align: "right" });
    });
  },
};
