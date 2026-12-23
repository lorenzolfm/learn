// The drawing kit. One vocabulary for every drawing in the notebook:
//   a solid cell holds a value somebody owns,
//   a hollow cell is room nobody has written to, or that was given back,
//   blue is the stack, orange the heap, yellow static data, lilac machine code,
//   an arrow is a pointer, and red is a mistake.
// Between machines: green is a request or a message on its way, and red is
// whatever is slow, broken or too much.

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a, b, p) => a + (b - a) * p;
export const ease = (p) => { p = clamp(p); return p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2; };
export const part = (p, a, b) => clamp((p - a) / (b - a));
export const mixAt = (a, b, p) => ({ x: mix(a.x, b.x, p), y: mix(a.y, b.y, p), w: mix(a.w ?? 0, b.w ?? 0, p), h: mix(a.h ?? 0, b.h ?? 0, p) });

const names = ["bg", "well", "fg", "dim", "line", "stack", "heap", "static", "code", "flow", "bad", "stack-fill", "heap-fill", "static-fill", "code-fill", "flow-fill", "on-fill"];
const number = (hex) => hex.length === 4
  ? [1, 2, 3].map((i) => parseInt(hex[i] + hex[i], 16))
  : [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

export class Pen {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.colours();
  }
  colours() {
    const style = getComputedStyle(document.documentElement);
    this.c = Object.fromEntries(names.map((n) => [n, number(style.getPropertyValue(`--${n}`).trim())]));
    this.c["bad-fill"] = this.c.bad;
    this.c["dim-fill"] = this.c.dim;
  }
  size(w, h) {
    const d = Math.min(devicePixelRatio || 1, 2);
    this.W = w; this.H = h; this.d = d;
    this.canvas.width = Math.round(w * d);
    this.canvas.height = Math.round(h * d);
  }
  clear() {
    this.ctx.setTransform(this.d, 0, 0, this.d, 0, 0);
    this.ctx.globalAlpha = 1;
    this.ctx.clearRect(0, 0, this.W, this.H);
  }
  tone(name, alpha = 1, other = null, p = 0) {
    let c = this.c[name];
    if (other) c = c.map((v, i) => Math.round(mix(v, this.c[other][i], p)));
    return `rgb(${c[0]} ${c[1]} ${c[2]} / ${alpha})`;
  }
  with(alpha, draw) {
    if (alpha <= 0.004) return;
    const old = this.ctx.globalAlpha;
    this.ctx.globalAlpha = old * alpha;
    draw();
    this.ctx.globalAlpha = old;
  }
  within(x, y, w, h, draw) {
    const { ctx } = this;
    if (w <= 0 || h <= 0) return;
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); draw(); ctx.restore();
  }
  text(str, x, y, { size = 16, tone = "fg", other, p = 0, align = "left", weight = 600, face = "mono", alpha = 1, base = "middle", scale = 1, turn = 0, italic = false } = {}) {
    if (alpha <= 0.004 || str === "" || str == null) return;
    const { ctx } = this;
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.fillStyle = this.tone(tone, 1, other, p);
    ctx.font = `${italic ? "italic " : ""}${weight} ${size}px ${face === "read" ? '"STIX Two Text", Georgia, serif' : '"Recursive", ui-monospace, monospace'}`;
    ctx.textAlign = align;
    ctx.textBaseline = base;
    ctx.translate(x, y + (base === "middle" ? size * 0.04 : 0));
    if (turn) ctx.rotate(turn);
    if (scale !== 1) ctx.scale(scale, scale);
    ctx.fillText(str, 0, 0);
    ctx.restore();
  }
  measure(str, size, face = "mono", weight = 600) {
    const { ctx } = this;
    ctx.font = `${weight} ${size}px ${face === "read" ? '"STIX Two Text", Georgia, serif' : '"Recursive", ui-monospace, monospace'}`;
    return ctx.measureText(str).width;
  }
  box(x, y, w, h, { fill, stroke, wide = 2, alpha = 1, dash } = {}) {
    if (alpha <= 0.004 || w <= 0 || h <= 0) return;
    const { ctx } = this;
    ctx.save();
    ctx.globalAlpha *= alpha;
    if (fill) { ctx.fillStyle = fill; ctx.fillRect(x, y, w, h); }
    if (stroke) {
      ctx.strokeStyle = stroke; ctx.lineWidth = wide;
      if (dash) ctx.setLineDash(dash);
      ctx.strokeRect(x + wide / 2, y + wide / 2, w - wide, h - wide);
    }
    ctx.restore();
  }
  // A plain straight line, drawn from its root as grow goes to 1.
  line(a, b, { grow = 1, tone = "dim", wide = 2, alpha = 1, dash } = {}) {
    if (alpha <= 0.004 || grow <= 0.002) return;
    const { ctx } = this;
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.strokeStyle = this.tone(tone);
    ctx.lineWidth = wide;
    if (dash) ctx.setLineDash(dash);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(mix(a.x, b.x, grow), mix(a.y, b.y, grow)); ctx.stroke();
    ctx.restore();
  }
  dot(x, y, r, { tone = "flow-fill", alpha = 1 } = {}) {
    if (alpha <= 0.004) return;
    const { ctx } = this;
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.fillStyle = this.tone(tone);
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    ctx.restore();
  }
  // One cell of memory. own: 1 solid, 0 hollow. The text stays either way.
  cell(x, y, w, h, { of = "stack", own = 1, text = "", size, alpha = 1, align = "center", key = "", ghost = 1, dash = false } = {}) {
    if (alpha <= 0.004) return;
    const font = size ?? clamp(h * 0.5, 11, 24);
    this.with(alpha, () => {
      this.box(x, y, w, h, { fill: this.tone(`${of}-fill`, own), stroke: this.tone(of, mix(0.55, 1, own)), wide: 2, dash: dash && own < 0.5 ? [5, 5] : undefined });
      const tone = { size: font, tone: of, other: "on-fill", p: own, alpha: mix(ghost, 1, own) };
      if (key) this.text(key, x + font * 0.7, y + h / 2, { ...tone, weight: 500 });
      if (key || align === "right") this.text(text, x + w - font * 0.7, y + h / 2, { ...tone, align: "right" });
      else this.text(text, x + w / 2, y + h / 2, { ...tone, align: "center" });
    });
  }
  // A pointer. grow draws it from its root; bend picks the curve.
  arrow(a, b, { grow = 1, tone = "fg", other, p = 0, alpha = 1, dash = false, bend = "x", wide = 3, lift = 0.5, pull } = {}) {
    if (alpha <= 0.004 || grow <= 0.002) return;
    const { ctx } = this;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const c1 = bend === "x" ? { x: a.x + dx * lift, y: a.y } : bend === "y" ? { x: a.x, y: a.y + dy * lift } : { x: a.x + bend, y: a.y };
    const c2 = bend === "x" ? { x: b.x - dx * lift, y: b.y } : bend === "y" ? { x: b.x, y: b.y - dy * lift } : { x: b.x + bend, y: b.y };
    // pull keeps the line upright past what lies below its root.
    if (pull) { c1.x = a.x; c1.y = a.y + dy * pull[0]; c2.x = b.x; c2.y = b.y - dy * pull[1]; }
    const at = (t) => {
      const u = 1 - t;
      return { x: u ** 3 * a.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t ** 3 * b.x, y: u ** 3 * a.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t ** 3 * b.y };
    };
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.strokeStyle = ctx.fillStyle = this.tone(tone, 1, other, p);
    ctx.lineWidth = wide;
    ctx.lineCap = "round";
    const end = at(grow);
    const near = at(Math.max(0, grow - 0.04));
    const angle = Math.atan2(end.y - near.y, end.x - near.x);
    const head = wide * 4.2;
    ctx.beginPath(); ctx.arc(a.x, a.y, wide * 1.6, 0, 7); ctx.fill();
    if (dash) ctx.setLineDash([wide * 2.4, wide * 2.6]);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    const n = 40;
    for (let i = 1; i <= n; i++) { const q = at((grow * i) / n); if (i === n) ctx.lineTo(q.x - Math.cos(angle) * head * 0.7, q.y - Math.sin(angle) * head * 0.7); else ctx.lineTo(q.x, q.y); }
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.translate(end.x, end.y);
    ctx.rotate(angle);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-head, -head * 0.52); ctx.lineTo(-head, head * 0.52); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  // A copy of a value on its way from one cell to another.
  fly(str, a, b, p, { size = 18, of = "stack", arc = -40, w = 0, h = 0 } = {}) {
    if (p <= 0.001 || p >= 0.999) return;
    const x = mix(a.x, b.x, p);
    const y = mix(a.y, b.y, p) + arc * Math.sin(Math.PI * p);
    const wide = w || this.measure(str, size) + size * 1.1;
    const high = h || size * 1.7;
    this.box(x - wide / 2, y - high / 2, wide, high, { fill: this.tone(`${of}-fill`), stroke: this.tone("well"), wide: 2 });
    this.text(str, x, y, { size, align: "center", tone: "on-fill" });
  }
  // A stack frame: a name and its slots. It grows down from its top edge.
  // rows: [{ k, v, own }]. live: 1 on the stack, 0 popped.
  frame(x, y, w, row, { name, rows, grow = 1, live = 1, alpha = 1, of = "stack", note = "" }) {
    const h = row * rows.length;
    const head = this.head(row);
    if (grow <= 0.003 || alpha <= 0.004) return;
    this.with(alpha, () => {
      this.within(x - 6, y - 2, w + 12, (h + head + 6) * grow, () => {
        this.text(name, x, y + head * 0.45, { size: clamp(row * 0.5, 13, 21), tone: of, other: "dim", p: 1 - live });
        if (note) this.text(note, x + w, y + head * 0.45, { size: clamp(row * 0.42, 12, 17), tone: "dim", align: "right", alpha: 1 - live, weight: 500 });
        rows.forEach((r, i) => {
          this.cell(x, y + head + i * row, w, row + 1, { of: r.of ?? of, own: (r.own ?? 1) * live, key: r.k, text: r.v, alpha: r.alpha ?? 1, ghost: mix(0.75, 1, live), dash: live < 0.5 });
        });
      });
    });
  }
  head(row) { return clamp(row * 0.8, 18, 32); }
  slot(x, y, w, row, i) { return { x: x + w - clamp(row * 0.5, 11, 24) * 1.6, y: y + this.head(row) + (i + 0.5) * row, left: x, right: x + w }; }
  // The whole address space, small, at the edge of a drawing. lit names the
  // regions the drawing is about; fans open from them onto the drawing.
  strip(x, y, w, h, lit = [], { alpha = 1, fans = [] } = {}) {
    const part = this.map(y, h);
    this.with(alpha, () => {
      for (const fan of fans) {
        const from = part[fan.of];
        const { ctx } = this;
        ctx.save();
        ctx.globalAlpha *= (fan.alpha ?? 1) * 0.16;
        ctx.fillStyle = this.tone(`${fan.of}-fill`);
        ctx.beginPath();
        ctx.moveTo(x + w, from.y); ctx.lineTo(fan.x, fan.y); ctx.lineTo(fan.x, fan.y + fan.h); ctx.lineTo(x + w, from.y + from.h);
        ctx.closePath(); ctx.fill(); ctx.restore();
      }
      this.box(x, y, w, h, { fill: this.tone("well"), stroke: this.tone("dim", 0.7), wide: 2 });
      for (const of of ["stack", "heap", "static", "code"]) {
        const on = typeof lit[of] === "number" ? lit[of] : lit.includes?.(of) ? 1 : 0;
        this.box(x, part[of].y, w, part[of].h, { fill: this.tone(`${of}-fill`, mix(0.22, 1, on)) });
      }
    });
  }
  map(y, h) {
    return { stack: { y, h: h * 0.24 }, heap: { y: y + h * 0.56, h: h * 0.2 }, static: { y: y + h * 0.77, h: h * 0.09 }, code: { y: y + h * 0.87, h: h * 0.13 } };
  }
  // Big screens get a bigger drawing, not more emptiness around it.
  get big() { return clamp(Math.min(this.W / 860, this.H / 600), 1, 1.7); }
  // Where things go when a drawing needs both the stack and the heap: side by
  // side when there is width, the stack above the heap when there is not, the
  // way they sit in memory.
  desk({ rows = 4, heads = 1, share = 0.42, tallHeap = 0.34, maxRow = 46, aside = 0 } = {}) {
    const { W, H } = this;
    const strip = W < 520 ? 12 : 22;
    const gap = W < 520 ? 20 : clamp(W * 0.05, 34, 64);
    const left = strip + gap;
    const wide = W - left;
    const side = W > 460 && W > H * 1.5;
    const stackW = side ? Math.min(wide * share, 460 * this.big) : Math.min(wide - aside, 520 * this.big);
    const high = side ? H : H * (1 - tallHeap);
    const row = clamp((high - heads * 34) / (rows + 0.4), 17, maxRow * this.big);
    const used = row * rows + heads * this.head(row);
    const stack = { x: left, y: side ? Math.max(0, (H - used) / 2) : 0, w: stackW, h: used, row };
    const heap = side
      ? { x: left + stackW + clamp(wide * 0.12, 50, 130), y: 0, h: H }
      : { x: left, y: Math.min(high, used + 26), h: 0 };
    heap.w = W - heap.x - 4;
    if (!side) heap.h = H - heap.y;
    return { side, stack, heap, strip: { x: 1, y: 0, w: strip, h: H } };
  }
  // The same, for a drawing that only needs the stack.
  solo({ rows, heads = 1, gap = 14, maxRow = 54, spare = 0 }) {
    const { W, H } = this;
    const strip = W < 520 ? 12 : 22;
    const left = strip + (W < 520 ? 22 : clamp(W * 0.09, 40, 110));
    const w = Math.min(W - left - spare - 4, 540 * this.big);
    let row = maxRow * this.big;
    while (row > 14 && row * rows + heads * this.head(row) + (heads - 1) * gap > H - 6) row -= 0.5;
    const used = row * rows + heads * this.head(row) + (heads - 1) * gap;
    const x = W < 700 ? left : Math.max(left, (W - w - spare) / 2);
    return { x, y: Math.max(0, (H - used) / 2), w, row, gap, used, strip: { x: 1, y: 0, w: strip, h: H } };
  }
  // The heap as a field of free cells; at(n) is where cell n sits.
  field(area, { rows = 4, cols = 8, max = 72, alpha = 1 } = {}) {
    const a = Math.min(max * this.big, area.w / cols, area.h / rows);
    const x = area.x;
    const y = area.y + Math.max(0, (area.h - a * rows) / 2);
    const at = (n) => ({ x: x + (n % cols) * a, y: y + Math.floor(n / cols) * a, w: a, h: a });
    this.with(0.3 * alpha, () => { for (let n = 0; n < rows * cols; n++) { const q = at(n); this.box(q.x, q.y, a + 1, a + 1, { stroke: this.tone("heap"), wide: 1 }); } });
    return { a, at, x, y, w: a * cols, h: a * rows };
  }
}

// A slot that is being written: "?" until the value lands.
export const put = (k, v, p, extra) => ({ k, v: p > 0.96 ? v : "?", own: part(p, 0.86, 1), ...extra });
