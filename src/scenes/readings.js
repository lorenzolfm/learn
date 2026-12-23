// The same four bytes, read as four different types.
import { clamp } from "./kit.js";

const rust = [82, 117, 115, 116];
const load = (s, bytes) => { s.wish.which = bytes; };
const sets = { rust, flip: [82, 117, 115, 244], zero: [0, 0, 0, 0], crab: [128, 249, 1, 0] };
const view = (bytes) => new DataView(new Uint8Array(bytes).buffer);
const asText = (bytes) => {
  try { return `"${new TextDecoder("utf-8", { fatal: true }).decode(new Uint8Array(bytes)).replaceAll("\0", "\\0")}"`; } catch { return null; }
};
const asChar = (n) => (n > 0x10ffff || (n >= 0xd800 && n < 0xe000) ? null : n === 0 ? "'\\0'" : `'${String.fromCodePoint(n)}'`);
// The shortest decimal that reads back as the same f32, the way Rust prints it.
const asFloat = (f) => {
  if (f === 0) return "0";
  let n = 0;
  while (n < 9 && Math.fround(+f.toExponential(n)) !== f) n++;
  return f.toExponential(n).replace("e+", "e");
};
const pick = { rust: 0, flip: 1, zero: 2, crab: 3 };
const now = (s) => Object.keys(pick)[s.wish.which];

export default {
  label: "The same four bytes read as text, as a number, as a float and as a char",
  values: { which: 0 },
  enter(s, i) { if (i < 5) { s.wish.which = s.values.which = 0; s.freshen(); } },
  steps: [
    { say: "Four bytes, somewhere in memory. Nothing about them says what they are." },
    { say: "If the type is <code>str</code>, each of these bytes is a letter." },
    { say: "If it’s a <code>u32</code>, they’re one number. On x86-64 the first byte counts the least, and each of the next ones counts 256 times more than the one before it." },
    { say: "If it’s an <code>f32</code>, the same bits are split into a sign, an exponent and a fraction, and the number is huge." },
    { say: "And no <code>char</code> has that number. For that type these four bytes are simply <b class=\"tint-bad\">not a value</b>." },
    { say: "Change the bytes and every type gives its own answer.",
      play: [["rust", "82 117 115 116"], ["flip", "Flip the top bit"], ["zero", "All zeros"], ["crab", "128 249 1 0"]]
        .map(([k, label]) => ({ label, pressed: (s) => now(s) === k, run: (s) => load(s, pick[k]) })) },
  ],
  draw(pen, s) {
    const { W, H } = pen;
    const bytes = sets[now(s)];
    const strip = W < 520 ? 12 : 22;
    const x0 = strip + (W < 520 ? 20 : clamp(W * 0.09, 40, 110));
    const w = Math.min(W - x0 - 4, 720 * pen.big);
    const x = W < 700 ? x0 : Math.max(x0, (W - w) / 2);
    const row = clamp(H / 8, 28, 74 * pen.big);
    const u = w / 4;
    const small = clamp(row * 0.3, 11, 19);
    const total = row * 7.3;
    const y = Math.max(small * 1.5, (H - total) / 2 + small);
    pen.strip(1, 0, strip, H, ["stack"], { fans: [{ of: "stack", x: x - 8, y, h: row * 1.3 }] });
    bytes.forEach((b, i) => {
      pen.text(`byte ${i}`, x + u * (i + 0.5), y - small * 0.9, { size: small, tone: "dim", align: "center", weight: 500 });
      pen.cell(x + u * i, y, u + (i < 3 ? 2 : 0), row * 1.3, { text: String(b), size: clamp(row * 0.55, 18, 40) });
    });
    // How much each byte counts for in a u32.
    const weigh = s.during(2, 3);
    const spell = s.during(1, 2);
    ["× 1", "× 256", "× 256²", "× 256³"].forEach((t, i) => {
      const at = { size: clamp(row * 0.36, 11, u / 5), tone: "fg", align: "center" };
      pen.text(t, x + u * (i + 0.5), y + row * 1.3 + row * 0.42, { ...at, alpha: weigh });
      pen.text("Rust"[i], x + u * (i + 0.5), y + row * 1.3 + row * 0.42, { ...at, alpha: spell });
    });
    const v = view(bytes);
    const n = v.getUint32(0, true);
    const rows = [["str", asText(bytes), "not UTF-8"], ["u32", String(n), ""], ["f32", asFloat(v.getFloat32(0, true)), ""], ["char", asChar(n), "not a char"]];
    const top = y + row * 2.25;
    const big = clamp(Math.min(row * 0.5, w / 15), 15, 36);
    rows.forEach(([k, value, wrong], i) => {
      const p = s.on(i + 1);
      const c = top + i * row * 1.15 + row / 2;
      pen.line({ x, y: c - row * 0.575 }, { x: x + w, y: c - row * 0.575 }, { tone: "line", wide: 1.5, alpha: p });
      pen.text(k, x + 2, c, { size: big * 0.85, tone: "dim", alpha: p });
      pen.text(value ?? wrong, x + w - 2, c, { size: big, tone: value == null ? "bad" : "fg", align: "right", alpha: p });
    });
  },
};
