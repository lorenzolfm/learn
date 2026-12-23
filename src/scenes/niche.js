// The 256 patterns of a byte, and the ones an Option can borrow.
import { clamp, part, ease } from "./kit.js";

// Which pattern each None got when I printed them, the innermost one first.
const nones = [2, 255, 254, 253, 3];
const type = (n) => "Option<".repeat(n) + "bool" + ">".repeat(n);
export default {
  label: "The 256 patterns of one byte, and which of them a type uses",
  values: { deep: 1 },
  enter(s, i) { if (i < 4) { s.wish.deep = s.values.deep = 1; s.freshen(); } },
  steps: [
    { say: "One byte can hold 256 different patterns. A <code>bool</code> only uses two of them: 0 is <code>false</code> and 1 is <code>true</code>. The other 254 are never a <code>bool</code>." },
    { say: "So <code>Option&lt;bool&gt;</code> doesn’t need a tag. The compiler takes one of the patterns that no <code>bool</code> uses and makes it mean <code>None</code>." },
    { say: "A <code>u8</code> uses all the 256. Where does an <code>Option&lt;u8&gt;</code> keep its <code>None</code>?", ask: { options: ["In pattern 255", "In a second byte"], right: 1 } },
    { say: "There’s no pattern left, since 255 is a perfectly good <code>u8</code>. So this one needs a second byte just for the tag, and the size doubles." },
    { say: "Back to the <code>bool</code>. Wrap it again and each <code>None</code> takes one more unused pattern. It’s still one byte.",
      play: [
        { label: "Wrap it in an Option", off: (s) => s.wish.deep >= nones.length, run: (s) => { s.wish.deep += 1; } },
        { label: "Unwrap it", off: (s) => s.wish.deep <= 0, run: (s) => { s.wish.deep -= 1; } },
      ] },
  ],
  draw(pen, s) {
    const { W, H } = pen;
    const strip = W < 520 ? 12 : 22;
    const left = strip + (W < 520 ? 20 : clamp(W * 0.06, 34, 80));
    const side = W > H * 1.15;
    const room = W - left - 4;
    const free = s.t > 3.0001;
    const full = s.during(2, 4);
    const second = clamp(s.during(3, 4) * 2 - 1);
    const deep = free ? s.value("deep") * part(s.t, 3, 3.6) : s.on(1) * (1 - s.on(2));
    const text = clamp(Math.min(W / 34, H / 24), 13, 26);
    const top = text * 2.2;
    const grid = side ? Math.min(H - top - 4, room * 0.56) : Math.min(room, H - top - text * 13.4);
    const a = grid / 16;
    const legend = side ? { x: 0, y: top, w: 0 } : { x: left, y: top + grid + text * 1.2, w: room };
    const textW = side ? text * 17 : 0;
    const x0 = side ? left + Math.max(0, (room - grid - textW - text * 2.5) / 2) : left;
    if (side) legend.x = x0 + grid + text * 2.5;
    pen.strip(1, 0, strip, H, ["stack"], {});
    const n = Math.round(deep);
    const isByte = full > 0.5;
    const title = isByte ? (second > 0.5 ? "Option<u8>" : "u8") : type(free ? s.wish.deep : n);
    pen.text(title, x0, text * 0.7, { size: Math.min(text * 1.15, (W - x0 - 4) / (title.length * 0.61)) });
    const size = clamp(a * 0.4, 9, 20);
    for (let i = 0; i < 256; i++) {
      const x = x0 + (i % 16) * a;
      const y = top + Math.floor(i / 16) * a;
      const layer = nones.indexOf(i);
      const mine = i < 2 ? 1 : layer >= 0 ? clamp(deep - layer) : 0;
      const wave = clamp(full * 2.2 - (i / 256) * 1.2);
      const own = Math.max(ease(mine), wave);
      pen.box(x, y, a + 1, a + 1, { stroke: pen.tone("stack", 0.3), wide: 1 });
      if (own > 0) pen.box(x + 0.5, y + 0.5, a, a, { fill: pen.tone("stack-fill"), stroke: pen.tone("well"), wide: 1, alpha: own });
      if (a >= 19 && (mine > 0.5 || i === 255) && wave < 0.5 && own > 0.3) pen.text(String(i), x + a / 2, y + a / 2, { size, tone: "on-fill", align: "center" });
      if (a >= 19 && wave > 0.5) pen.text(String(i), x + a / 2, y + a / 2, { size: Math.min(size, a * 0.36), tone: "on-fill", align: "center", alpha: 0.75 * wave });
    }
    // What the patterns mean.
    const cell = text * 1.75;
    const line = (i, pattern, meaning, alpha) => {
      const x = legend.x;
      const y = legend.y + i * cell * (side ? 1.35 : 1);
      pen.cell(x, y, cell * 2, cell, { text: pattern, size: text * 0.85, alpha });
      pen.text(meaning, x + cell * 2.3, y + cell / 2, { size: text, alpha });
    };
    const bools = 1 - clamp(full * 2);
    line(0, "0", "false", bools);
    line(1, "1", "true", bools);
    const count = free ? s.wish.deep : 1;
    nones.forEach((p, i) => {
      const inner = count - 1 - i;
      line(i + 2, String(p), inner > 0 ? `${"Some(".repeat(inner)}None${")".repeat(inner)}` : "None", bools * ease(clamp(deep - i)));
    });
    const bytes = part(full, 0.5, 1);
    line(0, "0–255", "every one is a u8", bytes);
    pen.with(second, () => {
      const y = legend.y + cell * (side ? 3 : 2.2);
      pen.text("the second byte:", legend.x, y, { size: text, tone: "dim" });
      const at = (i, pattern, meaning) => {
        const x = side ? legend.x : legend.x + i * (legend.w / 2);
        const q = y + cell * 0.75 + (side ? i * cell * 1.35 : 0);
        pen.cell(x, q, cell * 2, cell, { text: pattern, size: text * 0.85 });
        pen.text(meaning, x + cell * 2.3, q + cell / 2, { size: text });
      };
      at(0, "0", "None");
      at(1, "1", "Some");
    });
  },
};
