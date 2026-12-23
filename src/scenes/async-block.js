// Work that never awaits holds the thread, and everybody else waits for it.
import { mix, clamp } from "./kit.js";
import { lanes } from "./lanes.js";

const late = [300, 351, 402, 453];
const good = [51, 102, 153, 204];
export default {
  code: false,
  label: "A slow function holding the only thread of an executor",
  steps: [
    { say: "One task wants to tick every 50 ms. Another one calls <code>hash()</code>, 300 ms of work without a single <code>.await</code>. Both share one thread." },
    { say: "The first tick was due at 50 ms, but the timer going off only puts the task in the queue. Nobody is there to poll it until <code>hash()</code> returns: it ticks at <b class=\"tint-bad\">300 ms</b>.", takes: 2 },
    { say: "With <code>spawn_blocking</code> the work goes to a thread that’s there to be blocked. The executor is free, and the ticks arrive on time.", takes: 1.5 },
  ],
  draw(pen, s) {
    const run = s.on(1);
    const fix = s.on(2);
    const now = s.t < 1 ? mix(40, 480, run) : 480;
    const w = 9;
    const ticks = late.map((t, i) => mix(t, good[i], fix));
    const bars = ticks.map((t) => ({ a: t, b: t + w }));
    const g = lanes(pen, { span: 480, now, marks: [0, 50, 100, 200, 300, 400], max: 72, rows: [
      { name: "tick", bars },
      { name: "hash()", bars: [{ a: 0, b: 300, of: "code", text: "working" }] },
      { name: "executor", tone: "stack", y: 2.4, bars: [{ a: 0, b: 300, of: "code", alpha: 1 - fix, text: "stuck in hash()" }, ...bars] },
      { name: pen.W < 520 ? "blocking" : "blocking pool", tone: "dim", y: 3.4, alpha: fix, bars: [{ a: 0, b: 300, of: "code", text: "hash()" }] },
    ] });
    const due = run * (1 - fix);
    const y = g.y(0);
    pen.box(g.x(50) - 2, y - g.bar / 2, Math.max(6, g.x(50 + w) - g.x(50) + 4), g.bar, { stroke: pen.tone("bad"), wide: 3, dash: [4, 4], alpha: due });
    pen.arrow({ x: g.x(50 + w) + 6, y }, { x: g.x(300) - 5, y }, { tone: "bad", dash: true, grow: due, alpha: clamp(due * 2) });
  },
};
