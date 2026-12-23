// The whole machine: a queue, a thread that polls, and timers that call back.
import { clamp } from "./kit.js";

const names = ["rice", "egg", "bread"];
const time = [300, 100, 200];
// Where each task is: q0 to q2 in the queue, x being polled, p parked, d done.
const spots = { q0: [0.17, 0.13], q1: [0.5, 0.13], q2: [0.83, 0.13], x: [0.5, 0.42], p0: [0.17, 0.71], p1: [0.5, 0.71], p2: [0.83, 0.71], d0: [0.17, 0.71], d1: [0.5, 0.71], d2: [0.83, 0.71] };
const scenes = [
  ["q0", "q1", "q2"],
  ["x", "q0", "q1"],
  ["p0", "p1", "p2"],
  ["p0", "q0", "p2"],
  ["p0", "x", "p2"],
  ["d0", "d1", "d2"],
  ["p0", "p1", "p2"],
  ["p0", "p1", "p2"],
  null,
];
const place = (s) => {
  const { queue, done } = s.sim;
  names.forEach((_, i) => {
    const q = queue.indexOf(i);
    const [x, y] = spots[q >= 0 ? `q${q}` : `p${i}`];
    Object.assign(s.wish, { [`x${i}`]: x, [`y${i}`]: y, [`d${i}`]: done.includes(i) ? 1 : 0 });
  });
};
const fresh = (s) => { s.sim = { queue: [0, 1, 2], fired: [], done: [], polled: null }; place(s); };
const waiting = (s) => names.map((_, i) => i).filter((i) => !s.sim.queue.includes(i) && !s.sim.done.includes(i) && !s.sim.fired.includes(i)).sort((a, b) => time[a] - time[b]);
export default {
  label: "An executor polling three tasks that wait on timers",
  values: { x0: 0.17, y0: 0.13, d0: 0, x1: 0.5, y1: 0.13, d1: 0, x2: 0.83, y2: 0.13, d2: 0 },
  enter(s, i) { if (i < 8 || !s.sim) { fresh(s); Object.assign(s.values, s.wish); } s.freshen(); },
  steps: [
    { say: "Three tasks are spawned. They all start in the <b>ready queue</b>, because nobody has polled them yet." },
    { say: "The executor is a loop on one thread: take a task from the queue, <code>poll</code> it, repeat. First, the rice." },
    { say: "<code>Pending</code>, all three of them. Each timer keeps the <b class=\"tint-flow\">waker</b> of its task. The queue is empty, so the thread goes to sleep. It isn’t checking on anybody.", takes: 1.3 },
    { say: "100 ms later the egg’s timer goes off and calls <code>wake()</code>. The egg goes back to the queue." },
    { say: "That wakes up the executor, which polls the egg again. <code>Ready</code>." },
    { say: "Same thing for the bread and then for the rice. Seven dishes or seven thousand, it’s the same loop." },
    { say: "Now a bug: a future returns <code>Pending</code> and forgets to keep the waker. The time passes. What happens?", ask: { options: ["It’s polled a bit later", "Nothing, ever"], right: 1 } },
    { say: "<b class=\"tint-bad\">Nothing</b>. The timers are done, but nobody told the executor, so it never polls these tasks again. And there’s no error to tell you." },
    { say: "Your turn to be the machine.",
      play: [
        { label: "Poll the next one", off: (s) => !s.sim?.queue.length, run: (s) => { const i = s.sim.queue.shift(); if (s.sim.fired.includes(i)) s.sim.done.push(i); s.sim.polled = i; place(s); } },
        { label: "Let a timer go off", off: (s) => !s.sim || !waiting(s).length, run: (s) => { const [i] = waiting(s); s.sim.fired.push(i); s.sim.queue.push(i); s.sim.polled = null; place(s); } },
        { label: "Start over", run: fresh },
      ] },
  ],
  draw(pen, s) {
    const { W, H } = pen;
    const wide = Math.min(W, 860 * pen.big);
    const x0 = (W - wide) / 2;
    const size = clamp(wide * 0.027, 12, 23);
    const cw = wide * 0.27;
    const ch = clamp(H * 0.13, 30, 66);
    const X = (u) => x0 + u * wide;
    const Y = (v) => v * H;
    const t = s.t;
    const free = t > 7.5;
    const from = Math.min(7, Math.floor(t));
    const to = Math.min(7, Math.ceil(t));
    const p = to === from ? 1 : s.on(to);
    const label = (str, v) => pen.text(str, x0, Y(v), { size: size * 0.86, tone: "dim", weight: 500 });
    label("ready queue", 0.03);
    for (const q of ["q0", "q1", "q2"]) pen.cell(X(spots[q][0]) - cw / 2, Y(spots[q][1]) - ch / 2, cw, ch, { own: 0, dash: true });
    // the thread
    pen.text("executor", x0, Y(0.42), { size, tone: "stack" });
    pen.box(X(0.5) - cw / 2 - 8, Y(0.42) - ch / 2 - 8, cw + 16, ch + 16, { stroke: pen.tone("stack"), wide: 3 });
    const idle = free ? (s.sim?.queue.length ? 0 : 1) : clamp(1 - Math.min(1, Math.abs(t - 2) * 2)) + s.on(5, 0.8, 1);
    const all = free && s.sim?.done.length === 3;
    pen.text(all || (!free && t > 4.8 && t < 5.5) ? "all done" : "asleep", X(0.5), Y(0.42), { size, tone: "dim", align: "center", alpha: clamp(idle) });
    // the timers
    names.forEach((name, i) => {
      const x = X(spots[`p${i}`][0]);
      const y = Y(0.9);
      const lost = t > 5.6 && t < 7.5 ? 1 : 0;
      const fired = free ? (s.sim?.fired.includes(i) ? 1 : 0) : lost ? s.on(7) : i === 1 ? s.on(3, 0, 0.3) : s.on(5, 0, 0.3);
      const armed = free ? (!s.sim.queue.includes(i) && !fired ? 1 : 0) : lost ? 0 : s.on(2, 0.5, 1) * (1 - fired);
      pen.cell(x - cw / 2, y - ch * 0.42, cw, ch * 0.84, { of: "flow", own: armed, text: W < 520 ? `${time[i]} ms` : `timer, ${time[i]} ms`, size: size * 0.9, dash: true });
      pen.box(x - cw / 2 - 4, y - ch * 0.42 - 4, cw + 8, ch * 0.84 + 8, { stroke: pen.tone("bad"), wide: 3, alpha: lost * s.on(7) });
      // the tasks
      let at;
      let done;
      if (free) { at = [s.value(`x${i}`), s.value(`y${i}`)]; done = s.value(`d${i}`); } else {
        const A = scenes[from][i];
        const B = scenes[to][i];
        at = [0, 1].map((n) => spots[A][n] + (spots[B][n] - spots[A][n]) * p);
        done = (A[0] === "d" ? 1 - p : 0) + (B[0] === "d" ? p : 0);
      }
      pen.cell(X(at[0]) - cw / 2, Y(at[1]) - ch / 2, cw, ch, { of: "heap", own: 1 - done, text: done > 0.5 ? (W < 520 ? "ready" : `${name}, ready`) : name, size, dash: true, ghost: 0.9 });
      const rest = free ? (s.sim.queue.includes(i) || fired ? 0 : 1) : lost ? 0 : armed;
      pen.arrow({ x, y: y - ch * 0.42 }, { x, y: Y(0.71) + ch / 2 + 3 }, { tone: "flow", grow: rest, bend: "y", alpha: rest });
    });
  },
};
