// One thread publishes a value, another one waits for the flag. The writes are
// on their way, and the reader decides which one gets there first.
import { mix, clamp, part, ease } from "./kit.js";
import { fit, thread } from "./interleave.js";

// d and r: 0 not written yet, 1 on its way, 2 arrived. look: 0 no, 1 thread 2 has read.
const set = (s, d, r, look = 0, jump = false) => { Object.assign(s.wish, { d, r, look }); if (jump) Object.assign(s.values, { d, r, look }); };
const over = (s) => s.wish.look && s.wish.r === 2;
export default {
  label: "A value and a flag travelling from one thread to another",
  values: { d: 1, r: 1, look: 0, pair: 0 },
  enter(s, i) { if (i < 5) { set(s, 1, 1, 0, true); s.wish.pair = s.values.pair = 1; s.freshen(); } },
  steps: [
    { say: "Thread 1 writes a value and then raises a flag. Thread 2 waits for the flag and then reads the value. Both variables are <b class=\"tint-static\">static</b>." },
    { say: "Thread 1 is done, and it sees both writes in order. Thread 2 hasn’t heard about either of them yet: they’re <b class=\"tint-flow\">on their way</b>.", takes: 1.4 },
    { say: "Everything is <code>Relaxed</code>. When thread 2 finally sees <code>READY</code>, what can it find in <code>DATA</code>?", ask: { options: ["Always 42", "42 or 0"], right: 1 } },
    { say: "<code>READY</code> can get there first. Thread 2 leaves the loop, reads <code>DATA</code> and finds a <b class=\"tint-bad\">0</b>.", takes: 2 },
    { say: "With <code>Release</code> on the store and <code>Acquire</code> on the load, <code>READY</code> can’t arrive without everything thread 1 wrote before it.", takes: 3 },
    { say: "Your turn: decide what arrives and when thread 2 looks. Can you get a 0 with <code>Release</code> and <code>Acquire</code>?",
      play: [
        { label: "DATA arrives", off: (s) => s.wish.d === 2 || !!over(s), run: (s) => set(s, 2, s.wish.r) },
        { label: "READY arrives", off: (s) => s.wish.r === 2, run: (s) => set(s, s.wish.pair ? 2 : s.wish.d, 2) },
        { label: "Thread 2 looks", off: (s) => !!s.wish.look, run: (s) => { s.wish.look = 1; } },
        { label: "Release + Acquire", pressed: (s) => !!s.wish.pair, run: (s) => { s.wish.pair = s.wish.pair ? 0 : 1; set(s, 1, 1, 0, true); } },
        { label: "Start over", run: (s) => set(s, 1, 1, 0, true) },
      ] },
  ],
  draw(pen, s) {
    const { W, H } = pen;
    const { t } = s;
    const free = t >= 4.999;
    let d, r, look, pair;
    if (free) ({ d, r, look, pair } = s.values);
    else if (t <= 3) {
      d = part(t, 0.1, 0.6); r = part(t, 0.4, 0.9) + part(t, 2, 2.5); look = part(t, 2.55, 2.95); pair = 0;
    } else {
      // Back to both on their way, then together, then back once more for the reader.
      const again = part(t, 3, 3.2);
      const back = part(t, 4.1, 4.6);
      d = 1 + part(t, 3.35, 3.7) * (1 - back);
      r = t < 3.3 ? 2 - again : 1 + part(t, 3.35, 3.7) * (1 - back);
      look = t < 3.3 ? 1 - part(t, 3, 3.08) : part(t, 3.75, 3.95) * (1 - part(t, 4, 4.1));
      pair = part(t, 3.2, 3.35);
    }
    const row = Math.min(H / 9.1, 54 * pen.big);
    const mid = clamp(W * 0.27, 108, 330 * pen.big);
    const col = Math.min((W - mid - 12) / 2, 360 * pen.big);
    const x0 = (W - col * 2 - mid) / 2;
    const x1 = x0 + col + mid;
    const y0 = Math.max(0, (H - row * 9) / 2);
    const seesReady = r > 1.98;
    const seesData = d > 1.98;
    const long = col > 300;
    const strong = pair > 0.5;
    const write = long ? ["DATA.store(42, Relaxed)", `READY.store(true, ${strong ? "Release" : "Relaxed"})`] : ["DATA = 42", "READY = true"];
    const read = long ? [`while !READY.load(${strong ? "Acquire" : "Relaxed"}) {}`, "DATA.load(Relaxed)"] : ["while !READY {}", "read DATA"];
    const size = fit(pen, [...write, ...read], col - (long ? 30 : 13), clamp(row * 0.42, 10, 22));
    const small = clamp(row * 0.34, 11, 18);
    const sees = look > 0.5 && seesReady ? 1 : 0;
    thread(pen, { x: x0, y: y0, w: col, row, name: "thread 1", size, ops: [{ text: write[0], done: d > 0.05 ? 1 : 0, now: t < 0.4 ? clamp(d * 8) : 0 }, { text: write[1], done: r > 0.05 ? 1 : 0, now: t < 0.95 ? clamp(r * 8) : 0 }] });
    thread(pen, { x: x1, y: y0, w: col, row, name: "thread 2", size, ops: [{ text: read[0], done: r > 0 ? 1 : 0, now: r > 0.05 && !sees ? 1 : 0 }, { text: read[1], done: sees, now: sees }] });
    if (!long) {
      const mode = (word, x) => pen.text(word, x + size * 0.6, y0 + row * 3.35, { size: small, tone: strong ? "flow" : "dim" });
      mode(strong ? "Release" : "Relaxed", x0); mode(strong ? "Acquire" : "Relaxed", x1);
    }
    const vy = y0 + row * 4.9;
    const ch = row * 1.05;
    const cs = fit(pen, "READY  false", col - 16, clamp(ch * 0.44, 10, 24));
    const heading = fit(pen, "thread 1 sees", col, small);
    pen.text("thread 1 sees", x0, vy - row * 0.42, { size: heading, tone: "dim", weight: 500 });
    pen.text("thread 2 sees", x1, vy - row * 0.42, { size: heading, tone: "dim", weight: 500 });
    const cell = (x, i, on) => pen.cell(x, vy + i * ch, col, ch + 1, { of: "static", key: i ? "READY" : "DATA", text: i ? (on ? "true" : "false") : on ? "42" : "0", size: cs });
    cell(x0, 0, d > 0.02); cell(x0, 1, r > 0.02);
    cell(x1, 0, seesData); cell(x1, 1, seesReady);

    // The two writes on their way.
    const fs = fit(pen, "READY true", (mid - 20) * 0.84, clamp(ch * 0.4, 10, 22));
    const fw = pen.measure("READY true", fs) + fs * 1.1;
    const fh = ch * 0.74;
    const at = (p, i) => {
      const from = x0 + col - fw / 2, half = x0 + col + mid / 2, to = x1 + fw / 2;
      const q = p <= 1 ? mix(from, half, ease(p)) : mix(half, to, ease(p - 1));
      return { x: q, y: vy + (i + 0.5) * ch };
    };
    const D = at(d, 0), R = at(r, 1);
    const tied = pair * (Math.abs(d - r) < 0.02 && d < 1.98 ? 1 : 0);
    if (tied) pen.box(D.x - fw / 2 - 4, D.y - fh / 2 - 4, fw + 8, ch + fh + 8, { stroke: pen.tone("flow"), wide: 3, alpha: tied });
    const parcel = (str, q, p) => {
      if (p <= 0.02 || p >= 1.98) return;
      pen.box(q.x - fw / 2, q.y - fh / 2, fw, fh, { fill: pen.tone("flow-fill"), stroke: pen.tone("well"), wide: 2 });
      pen.text(str, q.x, q.y, { size: fs, tone: "on-fill", align: "center" });
    };
    parcel("DATA 42", D, d); parcel("READY true", R, r);

    const wrong = sees && !seesData;
    const seen = ease(look);
    const by = vy + ch * 2 + row * 0.75;
    const line = !seesReady ? "READY is false: keep waiting" : wrong ? "DATA is 0: the flag came first" : "DATA is 42";
    if (wrong) pen.box(x1 - 5, vy - 5, col + 10, ch + 11, { stroke: pen.tone("bad"), wide: 4, alpha: seen });
    pen.text(line, x1 + col, by, { size: fit(pen, "DATA is 0: the flag came first", W - 8, clamp(row * 0.46, 13, 26)), tone: wrong ? "bad" : "fg", align: "right", alpha: seen });
  },
};
