// Three machines with the same data. A part can break without the whole failing.
import { clamp, mix, ease, part } from "./kit.js";

export default {
  label: "A service made of three machines",
  values: { m0: 0, m1: 0, m2: 0 },   // 1 is a machine that is down
  enter(s, i) { if (i < 5) { for (const m of ["m0", "m1", "m2"]) s.wish[m] = s.values[m] = 0; s.freshen(); } },
  steps: [
    { say: "Three machines hold the same data. A user asks, and any one of them can answer." },
    { say: "One machine dies. That’s a <b>fault</b>: a part of the system stopped doing its job." },
    { say: "The request goes to another machine, and the user still gets an answer. The fault didn’t become a <b>failure</b>, so this system <b>tolerates</b> it.", takes: 1.4 },
    { say: "All three run the same code, and it has a bug: one particular request crashes it. The client retries on each machine. How many go down?", ask: { options: ["One", "All three"], right: 1 } },
    { say: "All of them. Spare machines help when faults are independent. A shared bug isn’t. Now nobody answers, and that’s a <b>failure</b>.", takes: 1.8 },
    { say: "Pull the plugs yourself. The service is up for as long as one machine is.",
      play: [0, 1, 2].map((n) => ({ label: `Machine ${n + 1}`, pressed: (s) => !!s.wish[`m${n}`], run: (s) => { s.wish[`m${n}`] = s.wish[`m${n}`] ? 0 : 1; } })) },
  ],
  draw(pen, s) {
    const { W, H } = pen;
    const small = clamp(Math.min(W / 34, H / 18), 13, 26);
    const free = s.t >= 4.999;
    // The first machine is repaired before the bug arrives.
    const healed = 1 - s.on(3, 0, 0.5);
    const down = [0, 1, 2].map((n) => free ? ease(s.value(`m${n}`)) : Math.max(n === 0 ? s.on(1) * healed : 0, s.on(4, 0.1 + n * 0.25, 0.3 + n * 0.25) * (1 - part(s.t, 4.2, 4.9))));
    const wide = Math.min(W, 960 * pen.big);
    const x0 = (W - wide) / 2;
    const high = Math.min(H / 3 - 12, 150 * pen.big);
    const boxW = Math.min(wide * 0.4, high * 2.4);
    const bx = x0 + wide - boxW - 4;
    const cy = (n) => H / 2 + (n - 1) * (high + 12);
    const r = clamp(small * 1.7, 20, 50);
    const user = { x: x0 + r + 4, y: H / 2 };

    [0, 1, 2].forEach((n) => {
      const y = cy(n) - high / 2;
      const d = down[n];
      pen.box(bx, y, boxW, high, { fill: pen.tone("bg"), stroke: pen.tone("fg", 1, "bad", d), wide: 3 });
      pen.text(`machine ${n + 1}`, bx + boxW / 2, y + high * 0.32, { size: Math.min(small, boxW / 7), align: "center", other: "bad", p: d });
      // The same three pieces of data in each.
      const u = Math.min(high * 0.3, boxW / 5);
      for (let i = 0; i < 3; i++) pen.box(bx + boxW / 2 + (i - 1.5) * u + 2, y + high * 0.55, u - 4, u - 4, { fill: pen.tone("dim", mix(1, 0.2, d)) });
      const k = high * 0.42;
      const c = { x: bx + boxW / 2, y: cy(n) };
      pen.line({ x: c.x - k, y: c.y - k }, { x: c.x + k, y: c.y + k }, { tone: "bad", wide: 6, grow: part(d, 0, 0.6), alpha: 0.85 });
      pen.line({ x: c.x + k, y: c.y - k }, { x: c.x - k, y: c.y + k }, { tone: "bad", wide: 6, grow: part(d, 0.4, 1), alpha: 0.85 });
    });

    const to = (n) => ({ x: bx - 6, y: cy(n) });
    const from = { x: user.x + r + 10, y: user.y };
    let answered = 1;
    if (free) {
      const alive = down.findIndex((d) => d < 0.5);
      answered = alive < 0 ? 0 : 1;
      if (alive >= 0) pen.arrow(from, to(alive), { tone: "flow", alpha: clamp(1 - 2 * down[alive]), wide: 4 });
    } else {
      const again = s.on(2, 0.1, 0.8);
      const bug = s.on(4);
      const back = s.on(5, 0.6, 1);
      answered = Math.max(1 - s.on(1, 0.5, 1), part(again, 0.9, 1)) * (1 - part(bug, 0.05, 0.3));
      answered = Math.max(answered, back);
      pen.arrow(from, to(0), { tone: "flow", grow: back, wide: 4 });
      pen.arrow(from, to(0), { tone: "flow", other: "bad", p: s.on(1), alpha: 1 - s.on(2, 0, 0.3), wide: 4 });
      pen.arrow(from, to(1), { tone: "flow", grow: again, alpha: 1 - part(bug, 0, 0.1), wide: 4 });
      [0, 1, 2].forEach((n) => pen.arrow(from, to(n), { tone: "bad", grow: s.on(4, n * 0.25, 0.2 + n * 0.25), alpha: 1 - s.on(5, 0, 0.5), dash: true, wide: 4 }));
    }
    pen.dot(user.x, user.y, r, { tone: "bad", alpha: 1 });
    pen.dot(user.x, user.y, r, { tone: "flow-fill", alpha: answered });
    pen.text("user", user.x, user.y - r - small, { size: small, align: "center" });
    pen.text("answered", user.x - r, user.y + r + small, { size: small, tone: "flow", alpha: part(answered, 0.5, 1) });
    pen.text("no answer", user.x - r, user.y + r + small, { size: small, tone: "bad", alpha: part(1 - answered, 0.5, 1) });
  },
};
