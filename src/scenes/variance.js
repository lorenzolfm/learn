// Why a lifetime can't be shortened behind a &mut.
import { clamp, ease, mix, mixAt, part } from "./kit.js";
import { listing, band, rail } from "./lifetime-parts.js";

const code = [
  "fn main() {",
  "    let mut winner = \"nobody\";",
  "    let name = String::from(\"ana\");",
  "    crown(&mut winner, &name);",
  "    drop(name);",
  "    println!(\"{winner}\");",
  "}",
];

export default {
  label: "What would go wrong if a lifetime could be shortened behind a mutable reference",
  code: false,
  values: { shared: 0 },
  enter(s, i) { s.wish.shared = i === 7 ? 1 : 0; s.freshen(); },
  steps: [
    { say: "<code>winner</code> points at <b class=\"tint-static\">static data</b>, which is always there. <code>main</code> reads it on the last line, so whatever is in there has to be valid <b>until then</b>: that’s the thin line." },
    { say: "<code>name</code> is a <code>String</code> on the <b class=\"tint-heap\">heap</b>, and it’s gone one line too early." },
    { say: "<code>crown</code> wants one <code>'a</code> for both. The only way to get one is to let it see <code>winner</code> with a <b>shorter</b> lifetime, one that ends before the <code>drop</code>. Let’s pretend that’s allowed.", takes: 1.3 },
    { say: "Now <code>crown</code> stores <code>name</code> in <code>winner</code>. From where it stands that’s correct: both lines are the same. What does <code>main</code> think of <code>winner</code> now?", takes: 1.6, ask: { options: ["Valid until the drop", "Valid until the last line"], right: 1 } },
    { say: "The same as before the call. Only <code>crown</code> was using the shorter lifetime, and nobody told <code>main</code> that what’s in <code>winner</code> <b class=\"tint-bad\">doesn’t last that long</b>." },
    { say: "So <code>name</code> is dropped, <code>main</code> reads <code>winner</code>, and we have a <b class=\"tint-bad\">dangling pointer</b> without a single line of <code>unsafe</code>.", takes: 1.4 },
    { say: "That’s why Rust doesn’t shorten anything behind a <code>&mut</code>. <code>'a</code> has to be the long one, for <code>name</code> too, and <code>name</code> can’t do it: <b class=\"tint-bad\">error</b>.", takes: 1.4 },
    { say: "<code>cheer</code> gets a <code>&winner</code> and only reads it. Nobody can store anything in there, so <code>main</code> can’t be surprised and the lifetime can be shortened.",
      play: [
        { label: "crown, &mut", pressed: (s) => !s.wish.shared, run: (s) => { s.wish.shared = 0; } },
        { label: "cheer, &", pressed: (s) => !!s.wish.shared, run: (s) => { s.wish.shared = 1; } },
      ] },
  ],
  draw(pen, s) {
    const { W, H } = pen;
    const small = W < 520;
    const side = W > H * 1.45 && W > 640;
    const shared = ease(clamp(s.value("shared")));
    const real = s.on(6);                       // back to what Rust really does
    const view = s.on(2);
    const wrote = s.on(3) * (1 - real);
    const long = s.on(4) * (1 - real);
    const gone = s.on(5, 0, 0.5) * (1 - real);
    const read = s.on(5, 0.5, 1) * (1 - real);

    // The code and, next to it, the same variable as main and as crown see it.
    const rails = small ? 114 : clamp(W * (side ? 0.23 : 0.38), 200, 400);
    const block = side ? W * 0.57 : Math.min(W, 760 * pen.big);
    const tall = side ? Math.min(H, 560 * pen.big) : H * 0.6;
    const x = side ? 4 : (W - block) / 2 + 4;
    const size = clamp((block - rails) / 24, 11, 19 * Math.min(pen.big, 1.3));
    const up = size * 2.9 + 24;
    const l = listing(pen, { x, y: (side ? (H - tall) / 2 : 0) + up, w: block - 8, h: tall - up - 14 }, code, { beside: rails });
    const col = (rails - (small ? 0 : 24)) / 3;
    const w = Math.min(col * 0.7, 64 * pen.big);
    const X = (n) => l.right + (small ? 2 : 24) + col * (n + 0.5);
    l.mark(4, "fg", s.during(2, 4));
    const refused = real * (1 - shared);
    l.mark(5, "bad", refused);
    l.mark(6, "bad", read);
    code.forEach((str, i) => {
      if (i !== 3) l.line(i + 1, str);
      else { l.line(4, str, { alpha: 1 - shared }); l.line(4, "    cheer(&winner, &name);", { alpha: shared }); }
    });
    const thin = clamp(w * 0.14, 4, 9);
    const born = s.on(1);
    const top = l.at(1) - l.row * 0.3;
    const call = l.at(4) - l.row * 0.45;
    const head = l.y - up;
    // What winner holds: static data, and after the write, name's bytes.
    const holds = (n, from, alpha) => {
      band(pen, X(n), from, mix(l.at(7), l.at(4), wrote), w, { of: "static", up: n ? 0 : 1, down: 1 - part(wrote, 0, 0.2), alpha });
      band(pen, X(n), l.at(4), l.at(5), w, { of: "heap", alpha: alpha * part(wrote, 0.1, 0.5) });
    };
    holds(0, top, 1);
    holds(1, call, view);
    band(pen, X(2), l.at(3), l.at(5), w, { of: "heap", name: "name", size, alpha: born });
    const label = { size, align: "center", tone: "stack" };
    pen.text("winner", mix(X(0), (X(0) + X(1)) / 2, view), head + size * 0.6, label);
    pen.text("main", X(0), head + size * 1.9, { ...label, tone: "fg", alpha: view });
    pen.text("crown", X(1), head + size * 1.9, { ...label, tone: "fg", alpha: view * (1 - shared) });
    pen.text("cheer", X(1), head + size * 1.9, { ...label, tone: "fg", alpha: shared });
    // main's lifetime for it never changes. What it holds does.
    rail(pen, X(0), l.at(2), l.at(6), { wide: thin, limit: wrote > 0 ? Math.max(l.at(5), mix(l.at(7), l.at(4), wrote)) : Infinity, hot: long });
    // crown's is short while we pretend, and as long as main's for real.
    const reach = mix(l.at(4) + l.row * 0.55, l.at(6), refused);
    const cy = l.at(4) - l.row * 0.05;
    const seen = { wide: thin, alpha: clamp(view * 4) };
    rail(pen, X(1), cy, cy + (reach - cy) * view, seen);
    rail(pen, X(2), cy, cy + (reach - cy) * view, { ...seen, limit: l.at(5) });

    // The memory.
    const m = side ? { x: W * 0.62, y: H * 0.5 - 160 * pen.big, w: W * 0.38 - 4, h: 320 * pen.big } : { x, y: H * 0.64, w: block - 8, h: H * 0.36 - 2 };
    if (m.y < 0) { m.y = 0; m.h = H; }
    const slot = side ? clamp(m.w * 0.34, 90, 190) : m.w * 0.27;
    const a = Math.min((m.w - slot - clamp(m.w * 0.12, 30, 90)) / 6, m.h * 0.27, 62 * pen.big);
    const tx = m.x + m.w - a * 6 - 1;
    const word = clamp(a * 0.42, 12, 20);
    const y1 = m.y + word * 1.7;
    const y2 = m.y + m.h - a - word * 0.4;
    const mid = (y1 + y2 + a) / 2;
    pen.text("static data", tx, y1 - word * 0.95, { size: word, tone: "static" });
    [..."nobody"].forEach((c, i) => pen.cell(tx + i * a, y1, a + 1, a + 1, { of: "static", text: c, size: a * 0.5 }));
    pen.with(born, () => {
      pen.text(gone > 0.5 ? "heap, given back" : "heap", tx, y2 - word * 1.25, { size: word, tone: "heap" });
      [..."ana"].forEach((c, i) => pen.cell(tx + i * a, y2, a + 1, a + 1, { of: "heap", own: 1 - gone, text: c, size: a * 0.5, dash: true, ghost: 0.7 }));
    });
    const high = Math.min(a * 1.1, 60 * pen.big);
    pen.text("winner", m.x, mid - high / 2 - word * 0.95, { size: word, tone: "stack" });
    pen.cell(m.x, mid - high / 2, slot, high, { of: "stack", key: slot > 110 ? "ptr" : "", size: clamp(high * 0.36, 11, 20) });
    const to = mixAt({ x: tx - 4, y: y1 + a / 2 }, { x: tx - 4, y: y2 + a / 2 }, part(wrote, 0.3, 1));
    pen.arrow({ x: m.x + slot - 14, y: mid }, to, { other: "bad", p: gone, dash: gone > 0.5 });
    pen.box(tx - 5, y2 - 5, a * 3 + 11, a + 11, { stroke: pen.tone("bad"), wide: 4, alpha: read });
  },
};
