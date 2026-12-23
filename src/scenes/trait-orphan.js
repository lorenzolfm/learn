// The orphan rule as a picture: an impl joins a trait to a type, and at least
// one of the two ends has to be in your crate.
import { clamp, ease, mix } from "./kit.js";

const traits = ["Display", "Price"];
const types = ["Vec<u8>", "Coffee", "Hex"];
const LAST = 6;

export default {
  label: "Which impls the orphan rule lets you write",
  code: false,
  values: { trait: 0, type: 2 },
  enter(s, i) { if (i < LAST) { s.wish.trait = s.values.trait = 0; s.wish.type = s.values.type = 2; s.freshen(); } },
  steps: [
    { say: "An <code>impl</code> joins a trait to a type. Some traits and types are yours, and some come from other crates, like the standard library." },
    { say: "<code>Price</code> is your trait, so you can implement it for any type, even for a <code>Vec&lt;u8&gt;</code> that isn’t yours." },
    { say: "<code>Coffee</code> is your type, so you can implement anybody’s trait for it." },
    { say: "Now <code>Display</code> for <code>Vec&lt;u8&gt;</code>. Neither of them is yours. The standard library doesn’t have this impl, so should you be able to add it?", ask: { options: ["Yes, it’s missing", "No"], right: 1 } },
    { say: "No, because another crate could have the same idea. Neither of you would know about the other until somebody uses both, and then there are <b class=\"tint-bad\">two</b>." },
    { say: "The way out is a type of your own, with the <code>Vec&lt;u8&gt;</code> inside. Now one of the ends is in your crate." },
    { say: "Your turn. The impl is allowed when the line touches your crate.",
      play: [
        { name: (s) => `trait: ${traits[s.wish.trait]}`, label: "trait", run: (s) => { s.wish.trait = 1 - s.wish.trait; } },
        { name: (s) => `type: ${types[s.wish.type]}`, label: "type", run: (s) => { s.wish.type = (s.wish.type + 1) % 3; } },
      ] },
  ],
  draw(pen, s) {
    const { W, H } = pen;
    const w = Math.min(W - 6, 940 * pen.big);
    const x = (W - w) / 2;
    const size = clamp(Math.min(w / 26, H * 0.04), 13, 28);
    const card = clamp(H * 0.125, 44, 100);
    const pad = clamp(w * 0.04, 12, 40);
    const title = size * 2;
    const gap = clamp(H * 0.06, 14, 50);
    const top = { y: 0, h: title + card + pad };
    const low = { h: title + card * 2 + pad * 1.8 };
    const said = size * 2.6;
    top.y = Math.max(1, (H - top.h - gap - low.h - said) / 2);
    low.y = top.y + top.h + gap;
    const cw = Math.min(w * 0.31, 260 * pen.big);
    const left = x + pad;
    const right = x + w - pad - cw;
    const trait = [{ x: left, y: top.y + title }, { x: left, y: low.y + title + (card + pad * 0.8) / 2 }];
    const type = [{ x: right, y: top.y + title }, { x: right, y: low.y + title }, { x: right, y: low.y + title + card + pad * 0.8 }];

    const band = (b, name, mine) => {
      pen.box(x, b.y, w, b.h, { fill: mine ? pen.tone("fg", 0.09) : undefined, stroke: pen.tone(mine ? "fg" : "dim"), wide: mine ? 3 : 2 });
      pen.text(name, x + pad, b.y + title * 0.55, { size, tone: mine ? "fg" : "dim" });
    };
    band(top, "std", false);
    band(low, "your crate", true);

    const hex = s.on(5, 0, 0.5);
    const put = (at, kind, text, tone, alpha = 1) => {
      pen.box(at.x, at.y, cw, card, { fill: pen.tone("well"), stroke: pen.tone(tone), alpha });
      pen.text(kind, at.x + cw / 2, at.y + card * 0.28, { size: Math.min(size * 0.8, card * 0.28), tone: "dim", align: "center", weight: 500, alpha });
      pen.text(text, at.x + cw / 2, at.y + card * 0.64, { size: Math.min(size, cw / (text.length * 0.74)), tone: "fg", align: "center", alpha });
    };
    put(trait[0], "trait", "Display", "dim"); put(trait[1], "trait", "Price", "fg");
    put(type[0], "struct", "Vec<u8>", "dim"); put(type[1], "struct", "Coffee", "fg"); put(type[2], "struct", "Hex(Vec<u8>)", "fg", hex);

    // An impl: a line from the trait to the type it is for.
    const join = (a, b, { grow = 1, alpha = 1, tone = "code", other, p = 0, dy = 0 } = {}) =>
      pen.arrow({ x: a.x + cw, y: a.y + card / 2 + dy }, { x: b.x - 4, y: b.y + card / 2 + dy }, { grow, alpha, tone, other, p, wide: 4 });
    const past = (i) => 1 - s.on(i + 1, 0, 0.5);
    join(trait[1], type[0], { grow: s.on(1), alpha: past(1) });
    join(trait[0], type[1], { grow: s.on(2), alpha: past(2) });
    const clash = s.on(4);
    const away = 1 - s.on(5, 0, 0.4);
    const d = card * 0.24 * clash;
    join(trait[0], type[0], { grow: s.on(3), alpha: away, tone: "code", other: "bad", p: clash, dy: -d });
    join(trait[0], type[0], { grow: clash, alpha: away * clash, tone: "bad", dy: d });
    const middle = (left + cw + right) / 2;
    const label = Math.min(size * 0.9, (right - left - cw) / 5.5);
    pen.text("yours", middle, trait[0].y + card / 2 - d - label * 1.05, { size: label, tone: "bad", align: "center", alpha: clash * away });
    pen.text("theirs", middle, trait[0].y + card / 2 + d + label * 1.1, { size: label, tone: "bad", align: "center", alpha: clash * away });
    join(trait[0], type[2], { grow: s.on(5, 0.4, 1), alpha: 1 - s.on(LAST, 0, 0.2) });

    const free = s.on(LAST, 0.2, 0.7);
    const a = ease(clamp(s.value("trait")));
    const v = s.value("type");
    const from = { x: left, y: mix(trait[0].y, trait[1].y, a) };
    const lowT = Math.min(1, Math.floor(v));
    const to = { x: right, y: mix(type[lowT].y, type[lowT + 1].y, ease(v - lowT)) };
    const bad = (1 - clamp(a * 2)) * (1 - clamp(v * 2));
    join(from, to, { alpha: free, other: "bad", p: bad });

    // The impl in words, and what the compiler says about it.
    const cap = (text, ok, alpha) => {
      const long = `${text}: ${ok}`;
      const fit = Math.min(size, w / (long.length * 0.62));
      pen.text(long, W / 2, low.y + low.h + said * 0.58, { size: fit, tone: ok === "E0117" ? "bad" : "fg", align: "center", alpha });
    };
    cap("impl Price for Vec<u8>", "ok", s.during(1) * 2 - 1);
    cap("impl Display for Coffee", "ok", s.during(2) * 2 - 1);
    cap("impl Display for Vec<u8>", "?", s.during(3) * 2 - 1);
    cap("impl Display for Vec<u8>", "E0117", s.during(4) * 2 - 1);
    cap("impl Display for Hex", "ok", s.during(5) * 2 - 1);
    const it = Math.round(a);
    const iy = clamp(Math.round(v), 0, 2);
    cap(`impl ${traits[it]} for ${types[iy]}`, it === 0 && iy === 0 ? "E0117" : "ok", free);
  },
};
