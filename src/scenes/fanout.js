// A podcast app: gather new episodes when somebody looks, or deliver them early.
import { clamp, mix, part } from "./kit.js";

const shows = [
  { name: "Birds", fans: [0, 1, 2] },
  { name: "Chess", fans: [2, 3, 4] },
  { name: "Soup", fans: [4, 6, 7] },
  { name: "News", fans: [0, 1, 2, 3, 4, 5, 6, 7] },
];
const PEOPLE = 8;
const ME = 4;
const mine = shows.flatMap((show, i) => (show.fans.includes(ME) ? [i] : []));

export default {
  label: "Podcasts reaching the people who follow them",
  steps: [
    { say: "A podcast app. Shows on the left, listeners on the right, and a line for every follow. Each listener wants one list: what’s new?" },
    { say: "<b>Gather on read.</b> An episode is stored once. When a listener opens the app, it asks every show they follow. Publishing is cheap, and every look costs a read per show.", takes: 1.8 },
    { say: "<b>Deliver on write.</b> Keep a ready-made list per listener. When Chess publishes, the episode is copied into each follower’s list. Now looking is a single read.", takes: 1.8 },
    { say: "But everybody follows News. One publish turns into a write for every listener. Here that’s 8. With 8 million followers, it’s 8 million.", takes: 1.8 },
    { say: "<b>Do both.</b> Deliver the small shows early, and fetch the few huge ones when somebody looks. Which mix is right depends on the load, so measure that first.", takes: 1.8 },
  ],
  draw(pen, s) {
    const { W, H } = pen;
    const small = clamp(Math.min(W / 38, H / 20), 12, 23);
    const foot = small * 2.6;
    const high = H - foot;
    const wide = Math.min(W, 1050 * pen.big);
    const x0 = (W - wide) / 2;
    const boxW = small * 5;
    const boxH = Math.min(high / 4 - 10, small * 2.8);
    const cell = Math.min(high / PEOPLE - 6, small * 2);
    const left = (i) => ({ x: x0 + boxW, y: ((i + 0.5) * high) / shows.length });
    const right = (i) => ({ x: x0 + wide - cell * 4 - small, y: ((i + 0.5) * high) / PEOPLE });
    const lists = s.on(2, 0, 0.25);
    const read = s.during(1);
    const chess = s.on(2, 0.3, 0.9);
    const news = s.on(3, 0.15, 0.85) * (1 - s.on(4, 0, 0.2));
    const both = s.on(4, 0.3, 0.9);

    shows.forEach((show, i) => show.fans.forEach((n) => {
      const hot = Math.max(read * (n === ME ? 1 : 0), i === 1 ? s.during(2) : 0, i === 3 ? s.during(3) : 0, i === 3 && n === ME ? s.on(4) : 0);
      pen.line(left(i), right(n), { tone: "line", wide: 2 });
      pen.line(left(i), right(n), { tone: i === 3 && s.t > 2 && (n !== ME || s.t < 3.5) ? "bad" : "flow", wide: 3, alpha: hot });
    }));
    const send = (i, n, p, tone = "flow-fill") => {
      if (p <= 0.001 || p >= 0.999) return;
      const a = left(i), b = right(n);
      pen.dot(mix(a.x, b.x, p), mix(a.y, b.y, p), small * 0.5, { tone });
    };
    mine.forEach((i) => send(i, ME, s.on(1, 0.25, 0.95)));
    shows[1].fans.forEach((n) => send(1, n, chess));
    if (s.t <= 3) shows[3].fans.forEach((n) => send(3, n, s.on(3, 0.15, 0.85), "bad"));
    send(3, ME, both);

    shows.forEach((show, i) => {
      const c = left(i);
      pen.box(x0, c.y - boxH / 2, boxW, boxH, { fill: pen.tone("bg"), stroke: pen.tone("fg") });
      pen.text(show.name, x0 + boxW / 2, c.y, { size: small, align: "center" });
    });
    for (let n = 0; n < PEOPLE; n++) {
      const c = right(n);
      const on = n === ME ? Math.max(read, s.on(4)) : 0;
      const r = cell * 0.36;
      pen.dot(c.x + r + 2, c.y, r, { tone: "dim" });
      pen.dot(c.x + r + 2, c.y, r, { tone: "fg", alpha: on });
      // What this listener has: a cell for Chess, one for Soup and one for News.
      const x = c.x + r * 2 + small * 0.8;
      const small1 = shows[1].fans.includes(n) ? part(chess, 0.92, 1) : 0;
      const gathered = n === ME ? part(s.on(1, 0.25, 0.95), 0.92, 1) * (1 - s.on(2, 0, 0.25)) : 0;
      const late = n === ME ? part(both, 0.92, 1) : 0;
      const slot = (k, fill, tone) => {
        pen.box(x + k * cell, c.y - cell / 2, cell + 1, cell, { stroke: pen.tone("dim"), alpha: Math.max(lists, gathered), wide: 2 });
        pen.box(x + k * cell + 3, c.y - cell / 2 + 3, cell - 5, cell - 6, { fill: pen.tone(tone), alpha: fill });
      };
      slot(0, Math.max(small1, gathered), "flow-fill");
      slot(1, gathered, "flow-fill");
      slot(2, Math.max(part(news, 0.92, 1), gathered, late), news > 0.5 ? "bad" : "flow-fill");
    }
    const say = (text, alpha, tone = "fg") => pen.text(text, W / 2, H - foot * 0.4, { size: small * 1.1, align: "center", alpha: part(alpha, 0.5, 1), tone });
    say(`one look = ${mine.length} reads`, read);
    say(`one publish = ${shows[1].fans.length} writes, one look = 1 read`, s.during(2));
    say(`one publish = ${PEOPLE} writes`, s.during(3), "bad");
    say("one look = 1 list + 1 huge show", s.on(4));
  },
};
