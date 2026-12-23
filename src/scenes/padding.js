// The fields of a struct, where they land, and the padding between them.
import { clamp, mix } from "./kit.js";

const F = { paid: ["bool", 1], total: ["u64", 8], id: ["u32", 4], items: ["u16", 2] };
const names = Object.keys(F);
const up = (n, a) => Math.ceil(n / a) * a;
// Where each field goes. "rust" is what rustc 1.100 does with these fields.
const plan = (order, how) => {
  const line = how === "rust" ? ["total", "id", "items", "paid"] : order;
  const at = {};
  let end = 0;
  for (const f of line) { const a = how === "packed" ? 1 : F[f][1]; at[f] = up(end, a); end = at[f] + F[f][1]; }
  const align = how === "packed" ? 1 : 8;
  return { at, size: up(end, align), align };
};
const tight = plan(names, "packed");
const inC = plan(names, "c");
const inRust = plan(names, "rust");
const kinds = ["rust", "c", "packed"];
const settle = (s, now) => {
  const { at, size } = plan(s.order, kinds[s.how]);
  const to = { size };
  names.forEach((f) => {
    to[`row_${f}`] = s.order.indexOf(f);
    for (let k = 0; k < F[f][1]; k++) { const n = at[f] + k; to[`x_${f}${k}`] = n % 8; to[`y_${f}${k}`] = Math.floor(n / 8); }
  });
  Object.assign(s.wish, to);
  if (now) Object.assign(s.values, to);
};
const start = { order: [...names], how: 0, wish: {}, values: {} };
settle(start, true);
const how = (n, label) => ({ label, pressed: (s) => (s.how ?? 0) === n, run: (s) => { s.how = n; settle(s); } });

export default {
  label: "The fields of a struct laid out in memory, with the padding between them",
  values: start.values,
  enter(s, i) { if (i < 4) { s.order = [...names]; s.how = 0; settle(s, true); s.freshen(); } },
  steps: [
    { say: "Fifteen bytes of fields, one right after the other. The problem is that <code>total</code> starts at byte 1, which isn’t a multiple of 8, and the two after it are <b class=\"tint-bad\">misaligned</b> too." },
    { say: "So <code>repr(C)</code> skips bytes until each field lands on a multiple of its alignment. The skipped bytes are <b>padding</b>.", takes: 1.5 },
    { say: "The fields end at byte 22, but the struct ends at 24. In an array another <code>Order</code> comes right after this one, and its <code>total</code> has to be aligned too." },
    { say: "By default Rust can put the fields in any order it likes. Here it goes from the largest to the smallest, and one byte of padding is enough.", takes: 1.5 },
    { say: "Your turn. Tap a field to declare it last, and switch between the representations.",
      play: [
        ...names.map((f) => ({ label: f, run: (s) => { s.order = [...s.order.filter((x) => x !== f), f]; settle(s); } })),
        how(0, "repr(Rust)"), how(1, "repr(C)"), how(2, "packed"),
      ] },
  ],
  draw(pen, s) {
    const { W, H } = pen;
    const strip = W < 520 ? 12 : 22;
    const left = strip + (W < 520 ? 34 : clamp(W * 0.05, 34, 64));
    const side = W > 640 && W > H * 1.2;
    const free = s.t > 3.0001;
    const a = s.on(1);
    const next = s.during(2, 3);
    const c = s.on(3);
    const room = W - left - 6;
    const listW = side ? Math.min(room * 0.3, 330 * pen.big) : room;
    const gap = side ? clamp(W * 0.07, 50, 120) : 0;
    const u = Math.min((room - (side ? listW + gap : 0)) / 8, side ? H / 5.8 : 80);
    const small = clamp(u * 0.28, 11, 20);
    const font = side ? clamp(listW / 13, 14, 26) : clamp(H / 26, 12, 20);
    const lh = font * 1.6;
    const listH = lh * (side ? 6 : 2.6);
    const rowH = Math.min(side ? u : u * 1.45, (H - (side ? 0 : listH + small * 2) - small * 5) / 5);
    const x0 = left + (side ? listW + gap : 0);
    const block = rowH * 5 + small * 5;
    const y0 = (side ? Math.max(0, (H - block) / 2) : listH + small) + small * 2.2;
    // Where byte k of field f is, before and after.
    const cell = (n) => ({ x: n % 8, y: Math.floor(n / 8) });
    const spot = (f, k) => {
      if (free) return { x: s.value(`x_${f}${k}`), y: s.value(`y_${f}${k}`) };
      const one = cell(tight.at[f] + k);
      const two = cell(inC.at[f] + k);
      const three = cell(inRust.at[f] + k);
      return { x: mix(mix(one.x, two.x, a), three.x, c), y: mix(mix(one.y, two.y, a), three.y, c) };
    };
    const size = free ? s.value("size") : mix(mix(15, 24, a), 16, c);
    const px = (p) => ({ x: x0 + p.x * u, y: y0 + p.y * rowH });
    const rows = Math.ceil(size / 8 - 0.001);
    pen.strip(1, 0, strip, H, ["stack"], { fans: side ? [] : [{ of: "stack", x: x0 - 26, y: y0, h: rowH * Math.max(1, size / 8) }] });

    // The declaration.
    const say = free ? ["", "#[repr(C)]", "#[repr(C, packed)]"][s.how ?? 0] : c > 0.5 ? "" : a > 0.5 ? "#[repr(C)]" : "";
    const lx = left;
    const ly = side ? y0 + lh * 0.2 : lh * 0.5;
    if (side) {
      if (say) pen.text(say, lx, ly, { size: font, tone: "dim" });
      pen.text("struct Order {", lx, ly + lh, { size: font });
      names.forEach((f, i) => {
        const r = free ? s.value(`row_${f}`) : i;
        pen.text(`${f}: ${F[f][0]},`, lx + font * 1.3, ly + lh * (2 + r), { size: font, tone: "stack" });
      });
      pen.text("}", lx, ly + lh * 6, { size: font });
    } else {
      const head = `${say ? `${say} ` : ""}struct Order {`;
      pen.text(head, lx, ly, { size: Math.min(font, room / (head.length * 0.61)) });
      names.forEach((f, i) => {
        const r = free ? s.value(`row_${f}`) : i;
        pen.text(f, lx + (r + 0.5) * (room / 4), ly + lh * 1.05, { size: font, tone: "stack", align: "center" });
      });
    }

    // The bytes. First the room, which shows wherever no field covers it.
    for (let x = 0; x < 8; x++) pen.text(`+${x}`, x0 + (x + 0.5) * u, y0 - small, { size: small, tone: "dim", align: "center", weight: 500 });
    for (let n = 0; n < Math.round(size); n++) {
      const q = px(cell(n));
      pen.cell(q.x, q.y, u + 1, rowH + 1, { own: 0, dash: true, text: "pad", size: Math.min(small, u * 0.32), ghost: 0.8 });
    }
    for (let y = 0; y < rows; y++) pen.text(String(y * 8), x0 - small * 0.6, y0 + (y + 0.5) * rowH, { size: small, tone: "dim", align: "right", weight: 500 });
    const label = clamp(Math.min(rowH * 0.42, u * 0.36), 11, 26);
    // The small one goes last, so that nothing slides over it.
    for (const f of [...names].reverse()) {
      const n = F[f][1];
      const red = free ? (s.how === 2 && plan(s.order, "packed").at[f] % n ? 1 : 0) : (tight.at[f] % n ? 1 - clamp(a * 3) : 0);
      const bytes = Array.from({ length: n }, (_, k) => px(spot(f, k)));
      bytes.forEach((q, k) => {
        pen.box(q.x + (k ? 0 : 1.5), q.y + 1.5, u + (k === n - 1 ? -1.5 : k ? 0.5 : -1), rowH - 2, { fill: pen.tone("stack-fill") });
        if (k) for (const y of [q.y + 1.5, q.y + rowH * 0.86]) pen.box(q.x, y, 1.5, rowH * 0.14, { fill: pen.tone("on-fill", 0.4) });
        pen.box(q.x + (k ? 0 : 1.5), q.y + rowH - 6, u + (k === n - 1 ? -1.5 : 0.5), 5, { fill: pen.tone("bad"), alpha: red });
      });
      // The name goes on the longest run of bytes that share a row.
      const line = Math.round((bytes[Math.floor(n / 2)].y - y0) / rowH);
      const run = bytes.filter((q) => Math.abs((q.y - y0) / rowH - line) < 0.5);
      const mid = run.reduce((sum, q) => sum + q.x + u / 2, 0) / Math.max(1, run.length);
      const tall = run.reduce((sum, q) => sum + q.y, 0) / Math.max(1, run.length);
      if (run.length) pen.text(f, mid, tall + rowH / 2, { size: n === 1 ? Math.min(label, u / 2.9) : label, tone: "on-fill", align: "center" });
    }
    // The next element of an array. The text below makes room for it first.
    const ghost = clamp(next * 2 - 1);
    pen.with(ghost * 0.55, () => {
      for (const [n, wide, fill] of [[24, 1, 0.45], [25, 7, 0], [32, 8, 0.45]]) {
        const q = px(cell(n));
        pen.box(q.x, q.y, u * wide + 1, rowH + 1, { fill: pen.tone("stack-fill", fill), stroke: pen.tone("stack", 0.7), dash: [5, 5], wide: 1.5 });
      }
      pen.text("paid", x0 + u / 2, y0 + 3.5 * rowH, { size: Math.min(label, u / 2.9), align: "center" });
      pen.text("total", x0 + u * 4, y0 + 4.5 * rowH, { size: label, align: "center" });
    });
    pen.text("the next Order", x0 + u * 4.5, y0 + 3.5 * rowH, { size: small * 1.1, tone: "fg", align: "center", alpha: ghost });
    const whole = free ? plan(s.order, kinds[s.how]).size : c > 0.5 ? 16 : a > 0.5 ? 24 : 15;
    const foot = y0 + rowH * mix(Math.max(2, size / 8), 5, clamp(next * 2)) + small * 1.7;
    pen.text(`${whole} bytes`, x0, foot, { size: small * 1.5 });
    pen.text(`${whole - 15} of padding`, x0 + u * 8, foot, { size: small * 1.5, tone: "dim", align: "right" });
  },
};
