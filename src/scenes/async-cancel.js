// Dropping a future drops what it had collected so far.
import { mix, clamp, ease } from "./kit.js";

export default {
  code: false,
  label: "A cancelled read losing the bytes it had already taken from the socket",
  steps: [
    { say: "Somebody is sending us <code>hello</code> twice. <code>read_exact</code> is a future that wants five bytes, and only three have arrived." },
    { say: "It takes the three from the socket and puts them in <code>word</code>. It needs two more, so it’s <code>Pending</code>." },
    { say: "50 ms go by and <code>timeout</code> gives up on it, which means dropping the future. Where are the three bytes?", ask: { options: ["Back in the socket", "Gone"], right: 1 } },
    { say: "<b class=\"tint-bad\">Gone</b>. They had already left the socket, and the <code>word</code> they were in is thrown away on each turn of the loop." },
    { say: "The loop tries again with a new future and a new <code>word</code>. The rest arrives, and it gets its five bytes: <code>lohel</code>. No error anywhere.", takes: 1.4 },
    { say: "If we keep the same future and only give up on <em>waiting</em>, the three bytes are still there when the rest arrives.", takes: 1.6 },
  ],
  draw(pen, s) {
    const { W, H } = pen;
    const u = Math.min(W / 10.6, H / 6.2, 74 * pen.big);
    const x0 = (W - u * 10) / 2;
    const size = u * 0.5;
    const ty = clamp(u * 0.36, 13, 22);
    const ys = (H - u * 5.4) / 2 + ty * 1.6;
    const y1 = ys + u * 2.5;
    pen.text("socket", x0, ys - ty, { size: ty, tone: "flow" });
    pen.text(s.t > 3.5 && s.t < 4.5 ? "a new word" : s.t >= 4.5 ? "the same word" : "word, being filled by read_exact", x0, y1 - ty, { size: ty, tone: "heap" });
    for (let i = 0; i < 10; i++) pen.cell(x0 + i * u, ys, u + 1, u, { of: "flow", own: 0, dash: true, alpha: 0.6 });
    const gone = s.on(3) * (1 - s.on(4, 0, 0.15));
    for (let i = 0; i < 5; i++) pen.cell(x0 + i * u, y1, u + 1, u, { of: "heap", own: 0, dash: gone > 0.5, alpha: mix(1, 0.5, gone) });
    const move = (ch, from, to, p, alpha = 1) => {
      const e = ease(clamp(p));
      pen.cell(mix(from.x, to.x, e), mix(from.y, to.y, e), u + 1, u, { of: e > 0.5 ? "heap" : "flow", text: ch, size, alpha });
    };
    const sock = (i) => ({ x: x0 + i * u, y: ys });
    const buf = (i) => ({ x: x0 + i * u, y: y1 });
    const lost = s.on(3);
    const again = s.on(5, 0, 0.2);
    [..."hel"].forEach((c, i) => move(c, sock(i), buf(i), s.on(1) * 1.4 - i * 0.2, Math.max(1 - lost, again)));
    pen.box(x0 - 5, y1 - 5, u * 5 + 11, u + 10, { stroke: pen.tone("bad"), wide: 4, alpha: Math.max(s.during(3, 4), s.on(4, 0.8, 1) * (1 - again)) });
    // the rest: lo hello
    const rest = [..."lohello"];
    rest.forEach((c, i) => {
      const come = s.on(4, 0.05 + i * 0.03, 0.3 + i * 0.03);
      const wrong = i < 5 ? s.on(4, 0.45 + i * 0.06, 0.7 + i * 0.06) * (1 - again) : 0;
      const right = i < 2 ? s.on(5, 0.4 + i * 0.1, 0.8 + i * 0.1) : 0;
      if (right > 0) move(c, sock(i), buf(3 + i), right, come);
      else move(c, sock(i), buf(i), wrong, come);
    });
    const out = s.t > 4.5 ? "hello" : "lohel";
    const p = s.t > 4.5 ? s.on(5, 0.85, 1) : s.on(4, 0.85, 1);
    pen.text(`got "${out}"`, x0, y1 + u + ty * 1.4, { size: ty * 1.2, tone: s.t > 4.5 ? "fg" : "bad", alpha: p });
  },
};
