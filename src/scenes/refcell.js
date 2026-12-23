// A RefCell counts its borrows while the program runs.
import { clamp, ease } from "./kit.js";

const set = (s, readers, writer, boom = 0) => { Object.assign(s.wish, { readers, writer, boom }); };
const ask = (s, writer) => {
  const { readers, writer: busy } = s.wish;
  if (busy || (writer && readers)) set(s, readers, busy, 1);
  else set(s, writer ? 0 : readers + 1, writer ? 1 : 0);
};
export default {
  label: "A RefCell keeping count of who is borrowing its value",
  values: { readers: 0, writer: 0, boom: 0 },
  enter(s, i) { set(s, ...[[0, 0], [2, 0], [2, 0], [2, 0, 1], [0, 0]][i]); s.freshen(); },
  steps: [
    { say: "A <code>RefCell</code> is the value plus a counter. Right now nobody is borrowing." },
    { say: "Every <code>borrow()</code> adds a reader to the counter. Two at once is fine." },
    { say: "With two readers still around, somebody calls <code>borrow_mut()</code>. What happens?", ask: { options: ["It waits", "It panics"], right: 1 } },
    { say: "It <b class=\"tint-bad\">panics</b>. The rule is the same as before, but it’s checked while the program runs." },
    { say: "Your turn. Many readers or one writer, and dropping a borrow takes it off the counter.",
      play: [
        { label: "borrow()", off: (s) => !!s.wish.boom || s.wish.readers >= 4, run: (s) => ask(s, 0) },
        { label: "borrow_mut()", off: (s) => !!s.wish.boom, run: (s) => ask(s, 1) },
        { label: "drop one", off: (s) => !!s.wish.boom || !(s.wish.readers + s.wish.writer), run: (s) => set(s, Math.max(0, s.wish.readers - 1), 0) },
        { label: "Start over", run: (s) => set(s, 0, 0) },
      ] },
  ],
  draw(pen, s) {
    const d = pen.solo({ rows: 5, maxRow: 74 });
    const { x, w, row } = d;
    const head = pen.head(row);
    const readers = s.value("readers");
    const writer = ease(clamp(s.value("writer")));
    const boom = ease(clamp(s.value("boom")));
    pen.strip(d.strip.x, d.strip.y, d.strip.w, d.strip.h, ["stack"], { fans: [{ of: "stack", x: x - 8, y: d.y, h: head + row * 2 }] });
    const n = Math.round(readers);
    const state = s.wish.writer ? "1 writer" : n === 0 ? "nobody" : n === 1 ? "1 reader" : `${n} readers`;
    pen.frame(x, d.y, w, row, { name: "names: RefCell", rows: [{ k: "borrows", v: state }, { k: "value", v: "[\"ana\"]" }] });
    const bottom = d.y + head + row * 2;
    const y = bottom + row * 1.5;
    const u = w / 4;
    const size = clamp(Math.min(row * 0.34, u * 0.2), 11, 22);
    for (let i = 0; i < 4; i++) {
      const p = ease(clamp(readers - i));
      const c = x + u * (i + 0.5);
      pen.cell(x + u * i + 4, y, u - 8, row, { text: "reader", size, alpha: p });
      pen.arrow({ x: c, y }, { x: c, y: bottom + 5 }, { grow: p, alpha: p, bend: "y" });
    }
    pen.cell(x + 4, y, w - 8, row, { text: "writer", size: size * 1.2, alpha: writer });
    pen.arrow({ x: x + w / 2, y }, { x: x + w / 2, y: bottom + 5 }, { grow: writer, alpha: writer, bend: "y" });
    pen.box(x - 5, d.y + head - 5, w + 10, row + 11, { stroke: pen.tone("bad"), wide: 4, alpha: boom });
    pen.text("panicked", x + w / 2, y + row * 1.55, { size: clamp(row * 0.42, 15, 28), tone: "bad", align: "center", alpha: boom });
  },
};
