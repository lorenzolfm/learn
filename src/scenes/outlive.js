// A reference that outlives one value and not the other, line by line.
import { clamp, ease, part } from "./kit.js";
import { listing, band, rail } from "./lifetime-parts.js";

const code = [
  "fn main() {",
  "    let a = Box::new(1);",
  "    let mut r = &a;",
  "    println!(\"{r}\");",
  "    drop(a);",
  "    {",
  "        let b = Box::new(2);",
  "        r = &b;",
  "        println!(\"{r}\");",
  "    }",
  "    println!(\"bye\");",
  "}",
];

export default {
  label: "The lifetimes of two values and of a reference to them, next to the code",
  code: false,
  values: { late: 0 },
  enter(s, i) { s.wish.late = i === 4 ? 1 : 0; s.freshen(); },
  steps: [
    { say: "Two values and how long each one lives. <code>a</code> is gone after <code>drop</code>, and <code>b</code> is gone at the closing brace." },
    { say: "<code>r</code> is a variable, and its <b>scope</b> goes from its <code>let</code> to the end of <code>main</code>. The borrow checker doesn’t care about that." },
    { say: "What it cares about is where <code>r</code> has to be valid: from each borrow to the last time it’s used. That’s the reference’s <b>lifetime</b>, and both pieces fit inside the value they point at.", takes: 1.6 },
    { say: "There’s a hole in the middle. Nobody reads <code>r</code> between those lines, and then it gets a new address, so dropping <code>a</code> there is fine." },
    { say: "Now use <code>r</code> on the last line. Its lifetime has to get there too, and <code>b</code> doesn’t live that long: <b class=\"tint-bad\">error</b>.",
      play: [
        { label: "print \"bye\"", pressed: (s) => !s.wish.late, run: (s) => { s.wish.late = 0; } },
        { label: "print r", pressed: (s) => !!s.wish.late, run: (s) => { s.wish.late = 1; } },
      ] },
  ],
  draw(pen, s) {
    const { W, H } = pen;
    const small = W < 520;
    const rails = small ? 126 : clamp(W * 0.3, 200, 400);
    const wide = Math.min(W - 8, 860 * pen.big);
    const l = listing(pen, { x: (W - wide) / 2 + 4, y: 2, w: wide - 8, h: H - 4 }, code, { beside: rails });
    const col = (rails - (small ? 0 : 40)) / 3;
    const w = Math.min(col * 0.72, 52 * pen.big);
    const X = (n) => l.right + (small ? 0 : 40) + col * (n + 0.5);
    const size = clamp(l.size * 1.1, 13, 26);
    const late = ease(clamp(s.value("late")));
    const scope = s.on(1);
    const hole = s.during(3);
    const two = s.on(2);
    l.mark(5, "fg", hole);
    l.mark(11, "bad", late);
    code.forEach((str, i) => {
      if (i !== 10) l.line(i + 1, str);
      else { l.line(11, str, { alpha: 1 - late }); l.line(11, "    println!(\"{r}\");", { alpha: late }); }
    });
    band(pen, X(0), l.at(2), l.at(5), w, { name: "a", size });
    band(pen, X(1), l.at(7), l.at(10), w, { name: "b", size });
    // The scope of r: a variable's room, not a value's life.
    const faint = scope * (1 - 0.55 * two);
    pen.box(X(2) - w / 2, l.at(3), w, (l.at(12) - l.at(3)) * scope, { stroke: pen.tone("stack"), dash: [6, 6], alpha: faint });
    pen.text("r", X(2), l.at(3) - size * 0.95, { size, tone: "stack", align: "center", alpha: faint });
    const thin = clamp(w * 0.14, 4, 8);
    const first = part(two, 0, 0.45);
    const second = part(two, 0.5, 1);
    rail(pen, X(0), l.at(3), l.at(3) + (l.at(4) - l.at(3)) * first, { wide: thin });
    rail(pen, X(1), l.at(8), l.at(8) + (l.at(9) - l.at(8) + (l.at(11) - l.at(9)) * late) * second, { wide: thin, limit: l.at(10) });
    // The same two pieces inside the scope, so the hole can be seen.
    const at = X(2);
    pen.with(two, () => {
      rail(pen, at, l.at(3), l.at(3) + (l.at(4) - l.at(3)) * first, { wide: thin, tone: "fg" });
      rail(pen, at, l.at(8), l.at(8) + (l.at(9) - l.at(8) + (l.at(11) - l.at(9)) * late) * second, { wide: thin, tone: "fg", limit: l.at(10) });
    });
    pen.text("hole", at, l.at(6), { size: clamp(w * 0.31, 11, size), align: "center", alpha: hole });
  },
};
