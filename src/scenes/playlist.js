// An invariant is kept by a module: private fields keep the outside out, and
// every function inside has to respect it, unsafe or not.
import { clamp, mix, ease, part } from "./kit.js";

const MOST = 6;
const set = (s, n, now) => { s.wish.n = n; s.wish.now = now; };
const add = { label: "add", off: (s) => s.wish.n >= MOST, run: (s) => set(s, s.wish.n + 1, s.wish.now) };
const skip = { label: "skip", off: (s) => s.wish.n < 1, run: (s) => set(s, s.wish.n, (s.wish.now + 1) % s.wish.n) };
const start = { 0: [2, 0], 1: [3, 1], 2: [2, 1], 3: [2, 1], 4: [1, 1], 5: [3, 2] };

export default {
  code: false,
  label: "A module keeping a position inside a list, and a function that breaks it",
  values: { n: 2, now: 0, fixed: 0 },
  enter(s, i) { set(s, ...start[i]); s.wish.fixed = 0; s.freshen(); },
  steps: [
    { say: "A <code>Playlist</code> has its songs and the position of the one that’s playing. <code>playing</code> reads that position <b>without checking it</b>, so the condition at the top of the module has to be true every time." },
    { say: "These functions keep it true. Press them in whatever order you like, <code>now</code> always lands on a song.", play: [{ ...add }, { ...skip }] },
    { say: "Code outside can’t break it either. The fields are private, so <code>p.now = 9</code> doesn’t compile." },
    { say: "Now somebody adds <code>remove_last</code> to the module. It removes the last song and it’s all safe code. The last song is the one that’s playing. What happens?", ask: { options: ["It doesn’t compile", "now points at nothing"], right: 1 } },
    { say: "It compiles, and <code>now</code> is left pointing at a song that was freed. The next <code>playing</code> reads it, and that’s <b class=\"tint-bad\">undefined behavior</b>. The <code>unsafe</code> block didn’t change at all." },
    { say: "Try both versions. The fix is one more line of safe code: move <code>now</code> back when its song goes away.",
      play: [{ ...add }, { ...skip },
        { label: "remove_last", off: (s) => s.wish.n < (s.wish.fixed ? 2 : 1), run: (s) => { const n = s.wish.n - 1; set(s, n, s.wish.fixed ? Math.min(s.wish.now, n - 1) : s.wish.now); } },
        { label: "Fix it", name: (s) => (s.wish.fixed ? "Break it again" : "Fix it"), run: (s) => { s.wish.fixed = s.wish.fixed ? 0 : 1; if (s.wish.fixed) { const n = Math.max(1, s.wish.n); set(s, n, Math.min(s.wish.now, n - 1)); } } },
      ] },
  ],
  draw(pen, s) {
    const { W, H } = pen;
    const n = s.value("n");
    const now = s.value("now");
    const w = Math.min(W - 6, 760 * pen.big);
    const x = (W - w) / 2;
    const unit = Math.min(H / 10.4, 58 * pen.big);
    const size = clamp(Math.min(unit * 0.38, w / 27), 11, 23);
    const out = unit * 2.2;                 // the world above the wall
    const inside = unit * 7.9;
    const y0 = Math.max(0, (H - out - inside) / 2);
    const wall = y0 + out;
    const pad = clamp(w * 0.045, 12, 34);
    const broken = ease(clamp(now - (n - 1)));
    const push = s.during(2, 3);
    const more = s.on(3);

    // Outside, and the door that isn't there.
    pen.text("outside", x, y0 + size * 0.8, { size, tone: "dim", weight: 500 });
    pen.with(push, () => {
      const cw = Math.min(w * 0.42, size * 11);
      const cx = x + w - cw - pad;
      pen.box(cx, y0 + 2, cw, unit * 0.9, { fill: pen.tone("well"), stroke: pen.tone("bad"), wide: 3 });
      pen.text("p.now = 9", cx + cw / 2, y0 + 2 + unit * 0.45, { size, align: "center", tone: "bad" });
      pen.arrow({ x: cx + cw / 2, y: y0 + 2 + unit * 0.9 }, { x: cx + cw / 2, y: wall - unit * 0.42 }, { bend: "y", tone: "bad", grow: part(push, 0.3, 0.9) });
      pen.text("private", cx - size * 0.8, y0 + 2 + unit * 0.45, { size, align: "right", tone: "bad", weight: 500 });
    });

    // The module: a wall with its public functions set into it.
    pen.box(x, wall, w, inside, { fill: pen.tone("fg", 0.045), stroke: pen.tone("fg"), wide: 4 });
    const doors = ["add", "skip", "playing", "remove_last"];
    const wide = doors.map((d) => pen.measure(d, size) + size * 1.1);
    const room = (w - pad * 2 - wide.reduce((a, b) => a + b, 0)) / (doors.length - 1);
    const space = Math.min(room, size * 1.6);
    let dx = x + pad;
    const dh = unit * 0.76;
    doors.forEach((d, i) => {
      const last = i === 3;
      const sick = last ? more * (1 - ease(s.value("fixed"))) : 0;
      pen.with(last ? more : 1, () => {
        pen.box(dx, wall - dh / 2 + 2, wide[i], dh, { fill: pen.tone("fg", 1, "bad", sick) });
        pen.text(d, dx + wide[i] / 2, wall + 2, { size, align: "center", tone: "well" });
      });
      dx += wide[i] + space;
    });

    // The condition everybody inside has to keep.
    const iy = wall + unit * 1.05;
    const iw = w - pad * 2;
    pen.box(x + pad, iy, iw, unit * 1.05, { fill: pen.tone("fg", (1 - broken) * 0.14), stroke: pen.tone("fg", 1, "bad", broken), wide: 3, dash: broken > 0.5 ? [8, 7] : undefined });
    pen.text("now < songs.len()", x + pad + size, iy + unit * 0.53, { size, tone: broken > 0.5 ? "bad" : "fg" });
    pen.text(`${Math.round(now)} < ${Math.round(n)}`, x + pad + iw - size, iy + unit * 0.53, { size, align: "right", tone: broken > 0.5 ? "bad" : "fg" });

    // The two fields. The songs are on the heap, the position is not.
    const c = Math.min(iw / MOST, unit * 1.5);
    const sx = x + pad;
    const ny = iy + unit * 1.55;
    const sy = ny + unit * 2;
    const kw = Math.min(iw * 0.42, size * 9);
    pen.cell(sx, ny, kw, unit * 0.95, { key: "now", text: String(Math.round(now)), size });
    const songs = ["Wave", "Luiza", "Tico", "Baião", "Sina", "Odara"];
    const ts = clamp(Math.min(size, c / 4), 9, 20);
    for (let i = 0; i < MOST; i++) {
      const p = clamp(n - i);
      pen.cell(sx + i * c, sy, c + 1, unit, { of: "heap", own: ease(p), text: p > 0.5 ? songs[i] : "", size: ts, alpha: mix(0.4, 1, p), dash: true });
      pen.text(String(i), sx + (i + 0.5) * c, sy + unit + size * 0.9, { size: size * 0.8, align: "center", tone: "dim", weight: 500 });
    }
    pen.arrow({ x: sx + kw * 0.55, y: ny + unit * 0.78 }, { x: sx + (now + 0.5) * c, y: sy - 4 }, { bend: "y", other: "bad", p: broken, dash: broken > 0.5 });
    pen.box(sx + now * c - 4, sy - 4, c + 9, unit + 9, { stroke: pen.tone("bad"), wide: 4, alpha: broken });
    const word = broken > 0.5 ? "the unsafe block reads freed memory" : "the unsafe block reads a song";
    pen.text(word, sx, wall + inside - unit * 0.72, { size, tone: broken > 0.5 ? "bad" : "dim", weight: 500 });
  },
};
