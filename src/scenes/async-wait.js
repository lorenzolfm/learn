// Three dishes that mostly wait: in turn, on three threads, and on one.
import { mix } from "./kit.js";
import { lanes } from "./lanes.js";

const jobs = [["rice", 300], ["egg", 100], ["bread", 200]];
const turn = [0, 300, 400];
const W = 14; // how long the thread is really busy at each end
export default {
  label: "Three tasks that spend their time waiting, run in three different ways",
  steps: [
    { say: "Three things to cook. A <b class=\"tint-stack\">blue</b> bar is somebody working, an empty one is just waiting. One after the other, that’s 600 ms." },
    { say: "Give each one its own thread and they wait at the same time. It’s done in 300 ms, with three threads that spend almost all of it asleep.", takes: 1.4 },
    { say: "But look at the blue bars: there’s so little work that a single thread can do all of it. While one dish waits, the thread is free to look after another.", takes: 1.4 },
  ],
  draw(pen, s) {
    const many = s.on(1);
    const one = s.on(2);
    const start = (i) => mix(turn[i], i * W * 1.15 * one, many);
    const end = (i) => start(i) + jobs[i][1];
    const work = (i) => [{ a: start(i), b: start(i) + W }, { a: end(i) - W, b: end(i) }];
    const own = many * (1 - one);
    const rows = jobs.map(([name], i) => ({ name, bars: [{ a: start(i), b: end(i), of: "stack", own: 0 }, ...work(i)] }));
    const threads = jobs.map((_, i) => ({ name: i ? `thread ${i + 1}` : "thread 1", tone: "stack", y: 3.4 + i, alpha: i ? own : 1, bars: i ? work(i) : [...work(0), ...[1, 2].flatMap((n) => work(n).map((b) => ({ ...b, alpha: 1 - own })))] }));
    const g = lanes(pen, { rows: [...rows, ...threads], span: 600, marks: [0, 100, 200, 300, 400, 500, 600] });
    const done = mix(600, 300, many);
    pen.line({ x: g.x(done), y: g.y(-0.5) }, { x: g.x(done), y: g.base }, { tone: "fg", wide: 3 });
    pen.text("done", g.x(done) + (done > 500 ? -8 : 8), g.y(2.7), { size: g.size, align: done > 500 ? "right" : "left" });
  },
};
