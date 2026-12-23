// A signature ties the result to its arguments, and the caller is held to it.
import { clamp, ease } from "./kit.js";
import { listing, band, rail } from "./lifetime-parts.js";

const both = "fn pick<'a>(name: &'a str, spare: &'a str)";
const one = "fn pick<'a>(name: &'a str, spare: &str)";
const rest = ["    -> &'a str {", "    if name.is_empty() { spare } else { name }", "}"];
const main = [
  "fn main() {",
  "    let name = String::from(\"ana\");",
  "    let spare = String::from(\"guest\");",
  "    let shown = pick(&name, &spare);",
  "    println!(\"{shown}\");",
  "    drop(spare);",
  "    println!(\"{shown}\");",
  "}",
];

export default {
  label: "What the signature of pick means for the code that calls it",
  code: false,
  values: { one: 0 },
  enter(s, i) { s.wish.one = i === 4 ? 1 : 0; s.freshen(); },
  steps: [
    { say: "<code>pick</code> returns one of its two arguments, and only finds out which one while the program runs. On the right, how long each <code>String</code> lives." },
    { say: "The compiler checks <code>main</code> without looking inside <code>pick</code>. It only has the signature, and <code>'a</code> is on both arguments and on the result. So <code>shown</code> has to fit inside <b>both</b> values.", takes: 1.3 },
    { say: "Now we print <code>shown</code> again after dropping <code>spare</code>. The name is “ana”, so <code>shown</code> never pointed at <code>spare</code>. Does it compile?", ask: { options: ["Yes", "No"], right: 1 } },
    { say: "It doesn’t. The signature says the result <b>might</b> come from <code>spare</code>, and <code>spare</code> is gone by then: <b class=\"tint-bad\">error</b>." },
    { say: "Take <code>'a</code> off <code>spare</code> and <code>main</code> is fine, but <code>pick</code> now breaks its own promise. Notice that the two values live exactly as long as before.",
      play: [
        { label: "'a on both", pressed: (s) => !s.wish.one, run: (s) => { s.wish.one = 0; } },
        { label: "'a on name only", pressed: (s) => !!s.wish.one, run: (s) => { s.wish.one = 1; } },
      ] },
  ],
  draw(pen, s) {
    const { W, H } = pen;
    const small = W < 520;
    const wide = Math.min(W - 8, 940 * pen.big);
    const rails = small ? 92 : clamp(wide * 0.28, 170, 340);
    const lines = 12.8;
    const box = { x: (W - wide) / 2 + 4, w: wide - 4 };
    const probe = listing(pen, { ...box, y: 0, h: (H - 4) * (8 / lines) }, main, { beside: rails });
    const top = 2 + (H - 4 - probe.row * lines) / 2;
    const f = listing(pen, { x: probe.x, y: top, w: W - probe.x - 4, h: probe.row * 4 }, [both, ...rest], { cap: probe.size / pen.big, high: 9, left: true });
    const l = listing(pen, { ...box, y: top + probe.row * 4.8, h: probe.row * 8 }, main, { beside: rails });
    const solo = ease(clamp(s.value("one")));
    const sees = s.on(1);
    const late = s.on(2);
    const wrong = s.on(3);
    // The signature
    f.mark(3, "bad", solo);
    const quiet = { tone: "fg", other: "dim", p: sees * 0.999 };
    f.line(1, both, { ...quiet, alpha: 1 - solo });
    f.line(1, one, { ...quiet, alpha: solo });
    f.line(2, rest[0], quiet);
    f.line(3, rest[1]);
    f.line(4, rest[2]);
    const name = (row, before, alpha) => {
      const from = f.col(before);
      pen.box(from, f.at(row) - f.size * 0.72, f.col(`${before}'a`) - from + 2, f.size * 1.44, { fill: pen.tone("fg"), alpha });
      pen.text("'a", from, f.at(row), { size: f.size, tone: "well", alpha });
    };
    name(1, "fn pick<'a>(name: &", sees);
    name(1, "fn pick<'a>(name: &'a str, spare: &", sees * (1 - solo));
    name(2, "    -> &", sees);
    // The caller
    const bad = wrong * (1 - solo);
    l.mark(6, "bad", bad);
    l.mark(7, "fg", late);
    main.forEach((str, i) => l.line(i + 1, str, { alpha: i === 6 ? late : 1 }));
    const col = rails / 2;
    const w = Math.min(col * 0.62, 56 * pen.big);
    const X = (n) => l.right + (small ? 6 : 30) + col * (n + 0.5);
    const size = clamp(l.size, 11, 22);
    band(pen, X(0), l.at(2), l.at(8), w, { name: "name", size });
    band(pen, X(1), l.at(3), l.at(6), w, { name: "spare", size });
    const thin = clamp(w * 0.14, 4, 8);
    const end = l.at(4) + (l.at(5) - l.at(4)) * sees + (l.at(7) - l.at(5)) * wrong;
    rail(pen, X(0), l.at(4), end, { wide: thin, alpha: clamp(sees * 4) });
    rail(pen, X(1), l.at(4), end, { wide: thin, alpha: clamp(sees * 4) * (1 - solo), limit: l.at(6) });
  },
};
