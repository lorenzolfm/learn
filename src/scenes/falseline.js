// Two counters that nobody shares, in a cache line that everybody does.
import { mix, clamp, part, ease } from "./kit.js";
import { fit, reset, take } from "./interleave.js";

// Where the line is after these writes, and how many trips it made.
const play = (seq, k, pad) => {
  const m = { at: 0, trips: 0, a: 0, b: 0, now: null };
  seq.forEach((who, i) => {
    const p = clamp(k - i);
    if (p <= 0.001) return;
    const away = !pad && Math.round(m.at) !== who;
    const go = away ? ease(part(p, 0, 0.7)) : 1;
    if (away) { m.at = mix(m.at, who, go); if (p > 0.35) m.trips++; }
    if (p > 0.8) m[who ? "b" : "a"]++;
    m.now = who;
  });
  return m;
};
const script = [0, 1, 0, 1];
export default {
  label: "Two counters in one cache line, travelling between two cores",
  values: { k: 0, pad: 0 },
  enter(s, i) { if (i < 5 || !s.seq) { reset(s); s.wish.pad = s.values.pad = 0; s.freshen(); } },
  steps: [
    { say: "Counters <code>A</code> and <code>B</code> are neighbours in memory. The CPU doesn’t move single variables around, it moves 64 bytes at a time: a <b>cache line</b>. Both counters are in this one." },
    { say: "To write to <code>A</code>, core 1 needs the line in its cache, and nobody else can have a copy. It’s already there, so that’s fast.", takes: 1.2 },
    { say: "Core 2 only cares about <code>B</code>. Does it have to wait for core 1?", ask: { options: ["No, they’re different variables", "Yes, it’s the same line"], right: 1 } },
    { say: "The whole line has to travel to core 2, and then back for the next write to <code>A</code>. The program shares nothing, but the hardware does: <b class=\"tint-bad\">false sharing</b>.", takes: 3.4 },
    { say: "Give each counter a line of its own, and each core keeps its line. Nothing travels.", takes: 1.6 },
    { say: "Your turn: write from both cores and count the trips.",
      play: [
        { label: "Core 1 adds to A", off: (s) => !s.seq || s.seq.length > 40, run: (s) => take(s, 0) },
        { label: "Core 2 adds to B", off: (s) => !s.seq || s.seq.length > 40, run: (s) => take(s, 1) },
        { label: "One line each", pressed: (s) => !!s.wish.pad, run: (s) => { reset(s); s.wish.pad = s.wish.pad ? 0 : 1; } },
        { label: "Start over", run: (s) => reset(s) },
      ] },
  ],
  draw(pen, s) {
    const { W, H } = pen;
    const { t } = s;
    const free = t >= 4.999;
    let k, pad;
    if (free) { k = s.value("k"); pad = ease(s.value("pad")); }
    else { k = t <= 1 ? part(t, 0.1, 1) : t <= 2 ? 1 : t <= 3 ? 1 + 3 * part(t, 2, 3) : 4 * (1 - part(t, 3, 3.3)); pad = s.on(4, 0.4, 1) * (1 - s.on(5, 0, 0.8)); }
    const m = play(free ? s.seq ?? [] : script, k, free ? s.wish.pad : t > 3.4);
    const w = Math.min(W - 24, 900 * pen.big);
    const u = w / 8;
    const h = Math.min(u, H * 0.17, 84 * pen.big);
    const x = (W - w) / 2;
    const word = clamp(h * 0.4, 13, 24);
    const block = h + word * 2.2;
    const between = clamp(H * 0.12, 18, 90);
    const y0 = Math.max(4, (H - block * 2 - between - word * 1.8) / 2);
    const ys = [y0 + word * 1.8, y0 + block + between + word * 1.8];
    const size = clamp(Math.min(h * 0.46, u * 0.34), 11, 28);
    ys.forEach((y, who) => {
      pen.text(`core ${who + 1}’s cache`, x, y - word * 1.05, { size: word, tone: "dim" });
      if (m.now === who) pen.text(who ? "writes B" : "writes A", x + w, y - word * 1.05, { size: word, tone: "fg", align: "right" });
      pen.box(x - 7, y - 7, w + 14, h + 14, { stroke: pen.tone("dim", 0.7), wide: 2, dash: [6, 6] });
    });
    // It passes in front of the words on its way, so it has a back.
    const line = (y, a, b, alpha = 1) => {
      pen.box(x, y, w, h, { fill: pen.tone("bg") });
      for (let i = 0; i < 8; i++) {
        const v = i === 0 ? a : i === 1 ? b : null;
        pen.cell(x + i * u, y, u + 1, h, { of: "static", own: v === null ? 0 : 1, text: v === null ? "" : v, size, alpha });
      }
    };
    const y = mix(ys[0], ys[1], m.at);
    // The line, and with padding the second one splitting off with B in front.
    const A = `A ${m.a}`, B = `B ${m.b}`;
    line(mix(y, ys[0], pad), A, pad > 0.02 ? null : B);
    if (pad > 0.02) {
      const by = mix(y, ys[1], pad);
      pen.with(part(pad, 0.4, 1), () => { pen.box(x, by, w, h, { fill: pen.tone("bg") }); for (let i = 1; i < 8; i++) pen.cell(x + i * u, by, u + 1, h, { of: "static", own: 0 }); });
      pen.cell(x + u * (1 - pad), by, u + 1, h, { of: "static", text: B, size });
    }
    if (!pad && m.at > 0.02 && m.at < 0.98) pen.box(x - 5, y - 5, w + 10, h + 10, { stroke: pen.tone("bad"), wide: 4 });
    const foot = ys[1] + h + word * 1.5;
    pen.text("64 bytes", x, foot, { size: word, tone: "static", weight: 500 });
    pen.text(`trips between cores: ${m.trips}`, x + w, foot, { size: word, tone: "dim", other: "bad", p: m.trips ? 1 : 0, align: "right" });
  },
};
