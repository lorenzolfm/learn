// A task is a stack of futures. poll walks down it, the wake-up skips it.
import { clamp, mix, part } from "./kit.js";

export default {
  label: "A poll going down through nested futures, and a wake-up going straight to the queue",
  steps: [
    { say: "<code>serve()</code> awaits <code>order()</code>, which awaits a <code>timer</code>. Each future holds the one it’s waiting on, so the whole thing is a single value: a <b>task</b>." },
    { say: "The executor only knows the outermost one. It polls <code>serve()</code>, which polls <code>order()</code>, which polls the <code>timer</code>. The <b class=\"tint-flow\">waker</b> goes down with the call.", takes: 1.6 },
    { say: "Only the <code>timer</code> really knows what we’re waiting for. It keeps the waker and answers <code>Pending</code>, and everybody above returns <code>Pending</code> too.", takes: 1.4 },
    { say: "The time passes, and the timer uses the <b class=\"tint-flow\">waker</b>. That doesn’t run anything. It only puts the task back in the executor’s queue.", takes: 1.4 },
    { say: "The executor polls from the top again, and this time the <code>timer</code> is ready.", takes: 1.6 },
  ],
  draw(pen, s) {
    const { W, H } = pen;
    const k = pen.big;
    const wide = Math.min(W, 900 * k);
    const x0 = (W - wide) / 2;
    const small = W < 520;
    const ew = wide * (small ? 0.32 : 0.3);
    const tx = x0 + wide * (small ? 0.46 : 0.44);
    const tw = wide - (tx - x0) - 4;
    const high = Math.min(H - 8, 440 * k);
    const y0 = (H - high) / 2;
    const size = clamp(wide * 0.028, 12, 22);
    const names = ["serve()", "order()", "timer"];
    const pad = clamp(tw * 0.055, 8, 26);
    const layer = high / 3.6;
    const box = (i) => ({ x: tx + pad * i, y: y0 + layer * i * 0.95, w: tw - pad * 2 * i, h: high - layer * i * 0.95 - pad * i });
    const down = s.t < 3.5 ? s.on(1, 0.1, 1) : s.on(4, 0.1, 0.8);
    const back = s.t < 3.5 ? s.on(2, 0.3, 1) : 0;
    const depth = down * 3 * (1 - back);
    const ready = s.on(4, 0.75, 1);
    names.forEach((name, i) => {
      const b = box(i);
      const lit = clamp(depth - i);
      pen.box(b.x, b.y, b.w, b.h, { fill: pen.tone("well"), stroke: pen.tone("heap"), wide: 2 });
      pen.box(b.x, b.y, b.w, size * 2, { fill: pen.tone("heap-fill", mix(0.25, 1, lit)) });
      pen.text(name, b.x + size * 0.7, b.y + size, { size, tone: "fg", other: "on-fill", p: lit });
    });
    const ey = y0 + layer * 0.1;
    pen.cell(x0, ey, ew, size * 2.6, { text: "executor", size });
    const qy = y0 + high * 0.62;
    pen.text("ready queue", x0, qy - size, { size: size * 0.9, tone: "dim", weight: 500 });
    pen.cell(x0, qy, ew, size * 2.6, { own: 0, dash: true });
    const queued = s.on(3, 0.75, 1) * (1 - s.on(4, 0, 0.15));
    pen.cell(x0, qy, ew, size * 2.6, { of: "heap", text: "serve()", size, alpha: queued });
    const top = box(0);
    pen.arrow({ x: x0 + ew, y: ey + size * 1.3 }, { x: top.x - 4, y: top.y + size }, { grow: part(down, 0, 0.3), alpha: 1 - back });
    const leaf = box(2);
    const ly = leaf.y + size * 3.4;
    const held = s.on(2, 0, 0.3) * (1 - s.on(3, 0, 0.2));
    const wx = leaf.x + leaf.w / 2;
    const chip = (x, y, alpha) => { const w = size * 4.2; pen.cell(x - w / 2, y - size * 0.9, w, size * 1.8, { of: "flow", text: "waker", size: size * 0.9, alpha }); };
    const walk = s.during(1, 2) * down;
    const wy = mix(top.y + size, ly, down);
    if (s.t < 2) chip(mix(top.x + top.w * 0.72, wx, part(down, 0.7, 1)), wy, clamp(walk * 4));
    if (s.t >= 1.99) chip(wx, ly, clamp(held + s.on(2, 0, 0.05) * (1 - s.on(3, 0, 0.2))));
    const ring = s.during(3, 4);
    pen.arrow({ x: leaf.x, y: ly }, { x: x0 + ew + 5, y: qy + size * 1.3 }, { tone: "flow", grow: s.on(3, 0.1, 0.7), alpha: ring });
    const word = back > 0.5 && s.t < 3 ? "Pending" : ready > 0.5 ? "Ready" : "";
    if (word) pen.text(word, x0 + ew / 2, ey + size * 3.7, { size, align: "center", alpha: s.t < 3 ? part(back, 0.5, 1) : ready });
  },
};
