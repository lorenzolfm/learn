// .await is "and then". Two fetches in turn, joined, and spawned.
import { mix } from "./kit.js";
import { lanes } from "./lanes.js";

export default {
  code: false,
  label: "Two requests awaited in turn, joined, and spawned as tasks",
  steps: [
    { say: "Two requests of 100 ms, one <code>.await</code> after the other. The second one doesn’t exist until the first one is done: 201 ms." },
    { say: "<code>join!</code> polls both inside the same task. They wait at the same time, and it takes 101 ms.", takes: 1.2 },
    { say: "<code>spawn</code> makes each one a task of its own, so the runtime can also run them on different threads. For something that only waits, it takes the same time." },
  ],
  draw(pen, s) {
    const join = s.on(1);
    const split = s.on(2);
    const w = 7;
    const at = mix(100, w * 1.2 * (1 - split), join);
    const work = (from) => [{ a: from, b: from + w }, { a: from + 100 - w, b: from + 100 }];
    lanes(pen, { span: 210, marks: [0, 50, 100, 150, 200], max: 72, rows: [
      { name: "first", bars: [{ a: 0, b: 100, own: 0 }, ...work(0)] },
      { name: "second", bars: [{ a: at, b: at + 100, own: 0 }, ...work(at)] },
      { name: "thread 1", tone: "stack", y: 2.4, bars: [...work(0), ...work(at).map((b) => ({ ...b, alpha: 1 - split }))] },
      { name: "thread 2", tone: "stack", y: 3.4, alpha: split, bars: work(at) },
    ] });
  },
};
