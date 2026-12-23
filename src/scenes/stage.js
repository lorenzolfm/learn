// Turns every <div class="scene" data-scene="name"> of a chapter into a drawing
// that the reader scrolls, steps or drags through. The block's own content stays
// in the page as "Show it as text", and is all there is without JavaScript.
//
// A scene is a module in this folder:
//   export default {
//     label: "what the drawing shows",
//     steps: [{ say: "html", at: [10], out: "text", ask: {...}, play: [...] }],
//     draw(pen, s) {}          // a pure picture of the moment s.t
//   }
// s.on(3) goes from 0 to 1 while step 3 arrives, and back when it is undone.

import { Pen, clamp, ease } from "./kit.js";

const root = document.documentElement;
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const icon = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const make = (tag, name, html) => { const e = document.createElement(tag); if (name) e.className = name; if (html != null) e.innerHTML = html; return e; };
const all = [];

class Stage {
  constructor(el, def) {
    this.el = el;
    this.def = def;
    this.steps = def.steps;
    this.last = this.steps.length - 1;
    this.t = 0;
    this.goal = 0;
    this.values = { ...def.values };
    this.wish = { ...def.values };
    this.picked = {};
    this.build();
    el.stage = this;
  }

  build() {
    const { el, def } = this;
    const code = def.code === false ? null : el.querySelector("pre code:not(.language-text):not(.language-console)");
    const lines = code ? code.textContent.replace(/\n$/, "").split("\n") : null;

    const text = make("div");
    text.hidden = true;
    text.setAttribute("hidden", "until-found");
    text.append(...el.childNodes);
    this.track = make("div", "track");
    this.pin = make("div", `pin${lines ? " coded" : ""}`);
    this.pin.tabIndex = 0;
    this.pin.setAttribute("role", "group");
    this.pin.setAttribute("aria-label", def.label);

    const say = make("div", "say");
    this.says = this.steps.map((step, i) => {
      const box = make("div", "", `<p>${step.say}</p>`);
      const acts = make("div", "acts");
      if (step.ask) {
        for (const [n, option] of step.ask.options.entries()) {
          const b = make("button", "", option);
          b.type = "button";
          b.onclick = () => { this.picked[i] = n; this.tell(); this.go(i + 1); };
          acts.append(b);
        }
      }
      for (const play of step.play ?? []) {
        const b = make("button", "", play.label);
        b.type = "button";
        b.onclick = () => { play.run(this); this.freshen(); this.wake(); };
        play.button = b;
        acts.append(b);
      }
      if (acts.childNodes.length) box.append(acts);
      if (this.steps[i - 1]?.ask) box.append(make("div", "guess"));
      say.append(box);
      return box;
    });
    this.pin.append(say);

    if (lines) {
      const src = make("div", "src");
      src.setAttribute("aria-hidden", "true");
      this.windowOf = make("div", "lines");
      this.roll = make("div");
      this.lines = lines.map((line) => {
        const e = make("div", "line");
        e.textContent = line.replace(/(\S)\s*\/\/ .*$/, "$1") || " ";
        this.roll.append(e);
        return e;
      });
      this.windowOf.append(this.roll);
      src.append(this.windowOf);
      if (this.steps.some((s) => s.out)) { this.out = make("div", "out"); this.out.style.setProperty("--rows", Math.max(...this.steps.map((s) => typeof s.out === "string" ? s.out.split("\n").length : 1))); src.append(this.out); }
      this.pin.append(src);
    }

    const art = make("div", "art");
    this.canvas = make("canvas");
    this.canvas.setAttribute("aria-hidden", "true");
    art.append(this.canvas);
    this.pin.append(art);
    this.pen = new Pen(this.canvas);
    this.art = art;

    if (this.last > 0) {
      const bar = make("div", "bar");
      this.back = make("button", "", icon("M15 5l-7 7 7 7"));
      this.back.type = "button";
      this.back.setAttribute("aria-label", "Previous step");
      this.back.onclick = () => this.go(this.goalStep() - 1);
      this.next = make("button", "", icon("M9 5l7 7-7 7"));
      this.next.type = "button";
      this.next.setAttribute("aria-label", "Next step");
      this.next.onclick = () => this.go(this.goalStep() + 1);
      const rail = make("div", "rail");
      this.dots = this.steps.map((_, i) => {
        const dot = make("i");
        dot.style.left = `calc(11px + (100% - 22px) * ${i / this.last})`;
        rail.append(dot);
        return dot;
      });
      this.range = make("input");
      Object.assign(this.range, { type: "range", min: 0, max: this.last, step: 0.001, value: 0 });
      this.range.setAttribute("aria-label", "Move through the drawing");
      this.range.oninput = () => { this.held = true; this.t = this.goal = +this.range.value; this.show(Math.round(this.t)); this.wake(); };
      this.range.onchange = () => { this.held = false; this.go(Math.round(this.t)); };
      rail.append(this.range);
      bar.append(this.back, rail, this.next);
      this.pin.append(bar);
    }

    this.track.append(this.pin);
    el.append(this.track);
    if (text.textContent.trim() && !def.bare) {
      const source = make("div", "source");
      const b = make("button", "", "Show it as text");
      b.type = "button";
      const open = (yes) => { if (yes) text.removeAttribute("hidden"); else text.setAttribute("hidden", "until-found"); b.setAttribute("aria-expanded", yes); b.textContent = yes ? "Hide the text" : "Show it as text"; };
      b.onclick = () => open(text.hasAttribute("hidden"));
      text.addEventListener("beforematch", () => open(true));
      if (text.querySelector("mark")) open(true); else open(false);
      source.append(b, text);
      el.append(source);
    } else { text.style.display = "none"; el.append(text); }
    el.classList.add("on");
    this.show(0);
    this.freshen();
    new ResizeObserver(() => this.fit()).observe(art);
  }

  measure() {
    const still = calm.matches || innerHeight < 330 || this.last === 0;
    this.el.classList.toggle("still", still);
    this.still = still;
    this.hop = Math.round(innerHeight * (this.def.pace ?? 0.5));
    this.track.style.height = still ? "" : `calc(100svh + ${this.last * this.hop}px)`;
  }
  fit() {
    const { width, height } = this.art.getBoundingClientRect();
    if (!width || !height) return;
    this.pen.size(width, height);
    this.scrollCode();
    this.paint();
  }

  goalStep() { return Math.round(this.goal); }
  top() { return this.track.getBoundingClientRect().top + scrollY; }
  go(i) {
    if (i < 0 || i > this.last) {
      const box = this.track.getBoundingClientRect();
      if (!this.still) scrollTo({ top: scrollY + (i < 0 ? box.top - innerHeight * 0.5 : box.bottom - innerHeight * 0.45), behavior: calm.matches ? "auto" : "smooth" });
      return;
    }
    if (this.still) { this.goal = i; this.show(i); this.wake(); } else { scrollTo({ top: this.top() + i * this.hop + 2, behavior: "instant" }); this.follow(); }
  }
  follow() {
    if (this.still || this.held) return;
    const top = this.track.getBoundingClientRect().top;
    const goal = clamp(Math.round(-top / this.hop), 0, this.last);
    const pinned = top <= 1 && this.track.getBoundingClientRect().bottom >= innerHeight - 8;
    this.pinned = pinned;
    if (goal !== this.goal) { this.goal = goal; this.show(goal); this.wake(); }
  }
  tell() {
    this.steps.forEach((step, i) => {
      const line = this.says[i + 1]?.querySelector(".guess");
      if (!step.ask || !line) return;
      const n = this.picked[i];
      line.textContent = n == null ? "" : n === step.ask.right ? "You called it." : `You said: ${this.says[i].querySelectorAll("button")[n].textContent}`;
    });
  }
  show(i) {
    if (i === this.shown) return;
    this.shown = i;
    this.says.forEach((box, n) => box.classList.toggle("now", n === i));
    if (this.dots) {
      this.dots.forEach((dot, n) => dot.classList.toggle("past", n <= i));
      this.back.disabled = i === 0 && this.still;
      this.next.disabled = i === this.last && this.still;
      this.range.setAttribute("aria-valuetext", this.says[i].querySelector("p").textContent);
    }
    this.def.enter?.(this, i);
    this.marks();
  }
  marks() {
    const step = this.steps[this.shown];
    if (this.lines) {
      const at = typeof step.at === "function" ? step.at(this) : step.at ?? [];
      this.lines.forEach((line, n) => line.classList.toggle("at", at.includes(n + 1)));
      const off = this.def.off?.(this) ?? [];
      this.lines.forEach((line, n) => line.classList.toggle("off", off.includes(n + 1)));
    }
    if (this.out) this.out.textContent = (typeof step.out === "function" ? step.out(this) : step.out) ?? "";
    this.scrollCode();
  }
  scrollCode() {
    if (!this.lines) return;
    this.windowOf.style.maxHeight = "";
    const full = this.roll.offsetHeight;
    const tall = full / this.lines.length;
    const room = Math.max(1, Math.floor((this.windowOf.clientHeight + 1) / tall)) * tall;
    this.windowOf.style.maxHeight = `${room}px`;
    const at = this.lines.filter((l) => l.classList.contains("at"));
    let y = 0;
    if (full > room + 2 && at.length) {
      // Two marked lines that can't both be seen: show the first.
      const end = at.at(-1).offsetTop + tall - at[0].offsetTop > room ? at[0] : at.at(-1);
      const middle = (at[0].offsetTop + end.offsetTop + tall) / 2;
      y = clamp(Math.round((middle - room / 2) / tall) * tall, 0, full - room);
    }
    this.roll.style.transform = `translateY(${-y}px)`;
  }
  freshen() {
    for (const play of this.steps.flatMap((s) => s.play ?? [])) {
      if (typeof play.name === "function") play.button.textContent = play.name(this);
      if (play.pressed) play.button.setAttribute("aria-pressed", play.pressed(this));
      if (play.off) play.button.disabled = play.off(this);
    }
    this.marks();
  }

  // What a drawing asks for.
  on(i, from = 0, to = 1) { const p = this.t - (i - 1); return ease(clamp((p - from) / (to - from))); }
  during(i, j = i + 1) { return this.on(i) * (1 - this.on(j)); }
  value(name) { return this.values[name]; }

  wake() { if (!this.running) { this.running = true; this.then = 0; requestAnimationFrame((now) => this.tick(now)); } }
  tick(now) {
    const dt = this.then ? Math.min(0.05, (now - this.then) / 1000) : 0.016;
    this.then = now;
    let busy = false;
    const away = this.goal - this.t;
    if (away && !this.held) {
      const pace = Math.max(1 / (this.steps[Math.ceil(Math.max(this.t, this.goal) - 0.0001)]?.takes ?? 1), Math.abs(away) * 1.6);
      this.t = calm.matches || Math.abs(away) <= pace * dt ? this.goal : this.t + Math.sign(away) * pace * dt;
      busy = this.t !== this.goal;
    }
    for (const name in this.wish) {
      const gap = this.wish[name] - this.values[name];
      if (!gap) continue;
      const pace = Math.max(1.5, Math.abs(gap) * 1.5);
      this.values[name] = calm.matches || Math.abs(gap) <= pace * dt ? this.wish[name] : this.values[name] + Math.sign(gap) * pace * dt;
      busy ||= this.values[name] !== this.wish[name];
    }
    if (this.range && !this.held) this.range.value = this.t;
    this.paint();
    if (busy) requestAnimationFrame((n) => this.tick(n)); else this.running = false;
  }
  paint() {
    if (!this.pen.W) return;
    this.pen.clear();
    this.def.draw(this.pen, this);
  }
}

// The words of a chapter wear the colours of what they name.
const tint = () => {
  const words = /\b(stack|heap)\b|\b(static)(?= (?:data|segment|lifetimes?|memory)\b)/gi;
  for (const el of document.querySelectorAll("main :is(p,li,td,h2,h3)")) {
    if (el.closest(".scene .track, pre")) continue;
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, (n) => n.parentElement.closest("code,a:not(.header),[class^=tint],mark") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT);
    const found = [];
    while (walk.nextNode()) if (walk.currentNode.data.search(words) >= 0) found.push(walk.currentNode);
    for (const node of found) {
      const bits = document.createDocumentFragment();
      let from = 0;
      for (const hit of node.data.matchAll(words)) {
        bits.append(node.data.slice(from, hit.index), Object.assign(make("span", `tint-${hit[0].toLowerCase()}`), { textContent: hit[0] }));
        from = hit.index + hit[0].length;
      }
      bits.append(node.data.slice(from));
      node.replaceWith(bits);
    }
  }
};

// A chapter's title stands on its own bytes: under every letter, its eight bits.
const title = () => {
  const h1 = document.querySelector("main > h1:first-child");
  if (!h1) return;
  if (h1.nextElementSibling?.matches(".scene")) return;
  const link = h1.querySelector("a") ?? h1;
  const words = link.textContent.trim().split(/\s+/);
  link.setAttribute("aria-label", words.join(" "));
  link.textContent = "";
  words.forEach((word, i) => {
    const span = make("span", "word");
    span.setAttribute("aria-hidden", "true");
    span.textContent = word;
    link.append(i ? " " : "", span);
  });
  const draw = () => {
    for (const span of link.querySelectorAll(".word")) {
      span.querySelector("svg")?.remove();
      const text = span.firstChild;
      const range = document.createRange();
      const box = span.getBoundingClientRect();
      const size = parseFloat(getComputedStyle(span).fontSize);
      const row = Math.max(3, size * 0.062);
      const gap = Math.max(1.5, size * 0.022);
      let out = "";
      [...text.data].forEach((letter, i) => {
        range.setStart(text, i); range.setEnd(text, i + 1);
        const b = range.getBoundingClientRect();
        const code = letter.codePointAt(0);
        for (let bit = 0; bit < 8; bit++) {
          const lit = (code >> (7 - bit)) & 1;
          out += `<rect x="${(b.left - box.left + gap / 2).toFixed(1)}" y="${(bit * (row + gap)).toFixed(1)}" width="${Math.max(1, b.width - gap).toFixed(1)}" height="${row.toFixed(1)}" fill="var(--fg)" opacity="${lit ? 1 : 0.13}"/>`;
        }
      });
      const high = 8 * (row + gap);
      span.insertAdjacentHTML("beforeend", `<svg class="bits" aria-hidden="true" width="${box.width.toFixed(1)}" height="${high.toFixed(1)}" viewBox="0 0 ${box.width.toFixed(1)} ${high.toFixed(1)}">${out}</svg>`);
    }
  };
  draw();
  document.fonts.ready.then(draw);
  document.fonts.addEventListener("loadingdone", draw);
  let wide = h1.offsetWidth;
  new ResizeObserver(() => { if (h1.offsetWidth !== wide) { wide = h1.offsetWidth; draw(); } }).observe(h1);
};

const start = async () => {
  if (root.classList.contains("whole")) return;
  title();
  tint();
  const blocks = [...document.querySelectorAll(".scene[data-scene]")];
  const loaded = await Promise.all(blocks.map((el) => import(`./${el.dataset.scene}.js`).catch((error) => { console.error(error); return null; })));
  blocks.forEach((el, i) => {
    if (!loaded[i]) { el.classList.add("failed"); document.querySelectorAll(".drawn").forEach((d) => d.classList.remove("drawn")); return; }
    all.push(new Stage(el, loaded[i].default));
  });
  all.forEach((s) => s.measure());
  if (location.hash.length > 1) document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView();

  const follow = () => {
    all.forEach((s) => s.follow());
    root.classList.toggle("pinned", all.some((s) => s.pinned));
  };
  addEventListener("scroll", follow, { passive: true });
  // mdBook parks its top bar just above where an upward scroll began, and only
  // makes it stick on the next event. One long jump up has no next event, which
  // would leave the bar lying across the text, so send it one.
  let was = scrollY;
  addEventListener("scroll", () => {
    if (was - scrollY > 40) requestAnimationFrame(() => document.dispatchEvent(new Event("scroll")));
    was = scrollY;
  }, { passive: true });
  let size = [innerWidth, innerHeight];
  const again = () => {
    if (innerWidth === size[0] && Math.abs(innerHeight - size[1]) < 120) return;
    const at = all.find((s) => s.pinned);
    const step = at?.goalStep();
    size = [innerWidth, innerHeight];
    all.forEach((s) => s.measure());
    if (at) at.go(step);
    follow();
  };
  addEventListener("resize", again);
  calm.addEventListener("change", () => { all.forEach((s) => { s.pinned = false; s.measure(); }); follow(); });
  new MutationObserver(() => all.forEach((s) => { s.pen.colours(); s.paint(); })).observe(root, { attributes: true, attributeFilter: ["class"] });
  Promise.all(['600 16px "Recursive"', '500 16px "Recursive"', '500 60px "STIX Two Text"'].map((f) => document.fonts.load(f))).then(() => all.forEach((s) => { s.fit(); }));
  document.fonts.addEventListener("loadingdone", () => all.forEach((s) => { s.fit(); }));
  follow();

  // Arrow keys belong to the drawing on screen before they belong to the book.
  addEventListener("keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
    const inside = e.target.closest?.(".pin");
    if (!inside && e.target.closest?.("input,textarea,select")) return;
    const s = all.find((x) => x.pin === inside) ?? all.find((x) => x.pinned);
    if (!s || !s.last) return;
    if ((e.key === "Home" || e.key === "End") && !inside) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    s.go(e.key === "Home" ? 0 : e.key === "End" ? s.last : s.goalStep() + (e.key === "ArrowRight" ? 1 : -1));
  }, true);
};
start();
