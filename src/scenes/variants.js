// An enum: a tag, and after it the bytes of whichever variant it holds.
import { clamp, mix, part, ease } from "./kit.js";

// The bytes rustc 1.100 writes for each of them on x86-64.
const kinds = [
  { name: "Event::Quit", tag: 0, rows: [null, null] },
  { name: "Event::Key('R')", tag: 1, rows: [["char", "52 00 00 00"], null] },
  { name: "Event::Click { x: 300, y: 40 }", tag: 2, rows: [["x", "2c 01 00 00"], ["y", "28 00 00 00"]] },
];
const show = (n, label) => ({ label, pressed: (s) => s.wish.kind === n, run: (s) => { s.wish.kind = n; } });
export default {
  label: "The bytes of an enum: a tag and the fields of the current variant",
  values: { kind: 2 },
  enter(s, i) { if (i < 4) { s.wish.kind = s.values.kind = 2; s.freshen(); } },
  steps: [
    { say: "A <code>Click</code> has two <code>i32</code>s, so it needs eight bytes. The four before them are the <b>tag</b>, and a 2 there means “this is a <code>Click</code>”." },
    { say: "A <code>Key</code> has a tag of 1 and a single <code>char</code>. The last four bytes aren’t used, but they’re still part of the value." },
    { say: "<code>Quit</code> has nothing to store besides the tag. It takes twelve bytes anyway, because the variable has to have room for any of the three." },
    { say: "Now add a variant with 1000 bytes inside. Every <code>Event</code> grows with it, even a <code>Quit</code>. With the big part in a <code>Box</code>, an <code>Event</code> takes 16.", takes: 1.6 },
    { say: "Assign a different variant and the same twelve bytes get a new meaning.",
      play: [show(0, "Quit"), show(1, "Key"), show(2, "Click")] },
  ],
  draw(pen, s) {
    const { W, H } = pen;
    const strip = W < 520 ? 12 : 22;
    const left = strip + (W < 520 ? 20 : clamp(W * 0.09, 40, 110));
    const free = s.t > 3.5;
    const kind = free ? s.value("kind") : 2 - s.on(1) - s.on(2);
    const big = s.during(3, 4);
    const w = Math.min(W - left - 4, 720 * pen.big);
    const x = W < 700 ? left : Math.max(left, (W - w) / 2);
    const head = clamp(Math.min(H * 0.05, w / 22), 13, 28);
    const row = clamp((H - head * 3) / 3.6, 26, 104 * pen.big);
    const key = clamp(w * 0.2, 66, 150);
    const u = (w - key) / 4;
    const y0 = Math.max(head * 2, (H - row * 3) / 2 + head * 0.5);
    pen.strip(1, 0, strip, H, ["stack"], { fans: [{ of: "stack", x: x - 8, y: y0, h: row * 3, alpha: 1 - big }] });
    const size = clamp(Math.min(row * 0.4, u * 0.34), 13, 34);
    pen.with(1 - clamp(big * 2), () => {
      const bytes = (y, text, own, alpha = 1) => {
        const b = text.split(" ");
        for (let i = 0; i < 4; i++) pen.cell(x + key + i * u, y, u + (i < 3 ? 2 : 0), row + 1, { own, text: b[i], size, alpha, dash: own < 0.5, ghost: 0.6 });
      };
      const name = (y, text, alpha = 1, tone = "stack") => pen.text(text, x, y + row / 2, { size: clamp(head, 13, 24), tone, alpha });
      // The hollow room is always there; a variant covers what it uses.
      const near = (n) => ease(1 - clamp(Math.abs(kind - n) * 1.6));
      for (const r of [1, 2]) {
        const used = Math.max(...kinds.map((k, n) => (k.rows[r - 1] ? near(n) : 0)));
        bytes(y0 + r * row, used > 0.1 ? "   " : "?? ?? ?? ??", 0);
      }
      name(y0, "tag");
      bytes(y0, `0${Math.round(kind)} 00 00 00`, 1);
      kinds.forEach((k, n) => {
        const p = near(n);
        pen.text(k.name, x, y0 - head * 1.1, { size: head, alpha: p });
        k.rows.forEach((r, i) => {
          if (r) { bytes(y0 + (i + 1) * row, r[1], 1, p); name(y0 + (i + 1) * row, r[0], p); } else name(y0 + (i + 1) * row, "unused", p, "dim");
        });
      });
      for (const r of [1, 2]) pen.box(x + key, y0 + r * row - 1, u * 4, 3, { fill: pen.tone("well") });
    });
    // The same story to scale: how long an Event is.
    pen.with(part(big, 0.45, 1), () => {
      const bar = clamp(H * 0.085, 22, 60);
      const text = clamp(Math.min(H * 0.04, w / 24), 13, 24);
      const grow = part(s.t, 2.4, 3);
      const X = (n) => (n / 1004) * w;
      const pitch = (H - text * 2) / 3;
      const line = (i, title, total, used, alpha = 1) => {
        const y = text * 1.2 + i * pitch + pitch * 0.2;
        pen.with(alpha, () => {
          pen.text(title, x, y - text * 0.2, { size: text });
          pen.text(`${total} bytes`, x + w, y - text * 0.2, { size: text, align: "right", tone: "dim" });
          pen.box(x, y + text, Math.max(3, X(total) * ease(grow)), bar, { fill: pen.tone("stack-fill", 0.12), stroke: pen.tone("stack", 0.8), dash: used < total ? [5, 5] : undefined });
          pen.box(x, y + text, Math.max(3, X(used)), bar, { fill: pen.tone("stack-fill") });
        });
      };
      const wide = W > 560;
      line(0, wide ? "Quit, in an enum with Paste([u8; 1000])" : "Quit, next to a Paste", 1004, 4);
      line(1, wide ? "Paste([u8; 1000])" : "Paste([u8; 1000])", 1004, 1004 * ease(grow));
      line(2, wide ? "any of them, with Paste(Box<[u8; 1000]>)" : "any, with a boxed Paste", 16, 16);
    });
  },
};
