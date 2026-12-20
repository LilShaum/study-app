// The interactive figure engine from the figure gallery
// (/mnt/project-files/diagrams/gallery/engine.js in the project files), kept
// as the gallery wrote it so a spec that works there works here. Every figure
// is data: formulas go through the small maths parser below, and text is set
// with textContent, so nothing in a spec runs as code or HTML.
// Used by components/items/InteractiveFigure.tsx for the `interactive` kind.
/* Arborous interactive figures: one engine, every figure is data.
   Ten renderers (system, loop, model, simulate, process, cycle, narrow, linked,
   mechanism, spectrum, trace) read
   plain JSON specs. Formulas are parsed by a small maths language and
   evaluated here; nothing in a spec is ever run as code. */
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}, kids = []) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'text') e.textContent = v; else if (k === 'on') for (const [ev, f] of Object.entries(v)) e.addEventListener(ev, f);
    else if (v !== undefined && v !== null && v !== false) e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of [].concat(kids)) if (c != null) e.append(c.nodeType ? c : document.createTextNode(c));
  return e;
};
const sv = (tag, attrs = {}, kids = []) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'text') e.textContent = v; else if (k === 'on') for (const [ev, f] of Object.entries(v)) e.addEventListener(ev, f);
    else if (v !== undefined && v !== null && v !== false) e.setAttribute(k, v);
  }
  for (const c of [].concat(kids)) if (c != null) e.append(c);
  return e;
};
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const minus = (s) => String(s).replace(/-/g, '−');
const fmt = (x, d = 2) => {
  if (!isFinite(x)) return '—';
  if (Math.abs(x) > 0 && Math.abs(x) < 0.0001) return '< 0.0001';
  return minus((+x).toFixed(d));
};
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* ---------- the maths language ---------- */
function lgamma(x) {
  const g = 7, c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  if (x < 0.5) return Math.log(Math.PI / Math.abs(Math.sin(Math.PI * x))) - lgamma(1 - x);
  x -= 1; let a = c[0]; const t = x + g + 0.5;
  for (let i = 1; i < 9; i++) a += c[i] / (x + i);
  return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
}
const normpdf = (z) => Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI);
function normcdf(z) { // Abramowitz-Stegun 26.2.17
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const p = t * (0.319381530 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  const q = 1 - normpdf(z) * p; return z >= 0 ? q : 1 - q;
}
const bisect = (f, target, lo, hi) => { for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; if (f(m) < target) lo = m; else hi = m; } return (lo + hi) / 2; };
const normq = (p) => bisect(normcdf, p, -10, 10);
const tpdf = (t, v) => Math.exp(lgamma((v + 1) / 2) - lgamma(v / 2) - 0.5 * Math.log(v * Math.PI) - (v + 1) / 2 * Math.log(1 + t * t / v));
function tcdf(t, v) { // Simpson from 0
  const n = 400, a = 0, b = Math.abs(t), h = (b - a) / n; let s = tpdf(a, v) + tpdf(b, v);
  for (let i = 1; i < n; i++) s += (i % 2 ? 4 : 2) * tpdf(a + i * h, v);
  const half = s * h / 3; return t >= 0 ? 0.5 + half : 0.5 - half;
}
const tq = (p, v) => bisect((x) => tcdf(x, v), p, -60, 60);
const comb = (n, k) => Math.exp(lgamma(n + 1) - lgamma(k + 1) - lgamma(n - k + 1));
const FUNCS = {
  sqrt: Math.sqrt, log: Math.log, ln: Math.log, log10: Math.log10, exp: Math.exp, abs: Math.abs, floor: Math.floor, ceil: Math.ceil, round: Math.round,
  min: Math.min, max: Math.max, pow: Math.pow, sin: Math.sin, cos: Math.cos, tan: Math.tan, atan: Math.atan, asin: Math.asin, acos: Math.acos, rad: (d) => d * Math.PI / 180,
  clamp: (x, a, b) => clamp(x, a, b), normpdf, normcdf, normq, tpdf, tcdf, tq,
  binom: (k, n, p) => (k < 0 || k > n) ? 0 : comb(n, k) * Math.pow(p, k) * Math.pow(1 - p, n - k),
  pois: (k, l) => k < 0 ? 0 : Math.exp(k * Math.log(l) - l - lgamma(k + 1)),
};
const CONSTS = { pi: Math.PI, e: Math.E };
function parseExpr(src) {
  const toks = []; const re = /\s*(?:(\d+\.?\d*(?:e[-+]?\d+)?|\.\d+)|([A-Za-z_][A-Za-z_0-9]*)|(<=|>=|==|!=|&&|\|\||[-+*/^(),<>!?:]))/y;
  let m; re.lastIndex = 0;
  while (re.lastIndex < src.length && (m = re.exec(src))) toks.push(m[1] ? { n: +m[1] } : m[2] ? { id: m[2] } : { op: m[3] });
  if (re.lastIndex < src.trim().length && src.slice(re.lastIndex).trim()) throw new Error('Cannot read: ' + src);
  let i = 0; const peek = () => toks[i] || {}; const take = (op) => { if (peek().op === op) { i++; return true; } return false; };
  const need = (op) => { if (!take(op)) throw new Error(`Expected ${op} in ${src}`); };
  const ternary = () => { const c = or(); if (take('?')) { const a = ternary(); need(':'); const b = ternary(); return (env) => c(env) ? a(env) : b(env); } return c; };
  const bin = (next, ops) => () => { let l = next(); for (;;) { const op = ops.find((o) => peek().op === o); if (!op) return l; i++; const r = next(); const L = l;
    l = { '+': (e) => L(e) + r(e), '-': (e) => L(e) - r(e), '*': (e) => L(e) * r(e), '/': (e) => L(e) / r(e), '<': (e) => +(L(e) < r(e)), '>': (e) => +(L(e) > r(e)),
      '<=': (e) => +(L(e) <= r(e)), '>=': (e) => +(L(e) >= r(e)), '==': (e) => +(L(e) === r(e)), '!=': (e) => +(L(e) !== r(e)), '&&': (e) => +(L(e) && r(e)), '||': (e) => +(L(e) || r(e)) }[op]; } };
  const unary = () => { if (take('-')) { const u = unary(); return (e) => -u(e); } if (take('!')) { const u = unary(); return (e) => +!u(e); } return power(); };
  const power = () => { const b = atom(); if (take('^')) { const x = unary(); return (e) => Math.pow(b(e), x(e)); } return b; };
  const atom = () => {
    const t = toks[i++] || {};
    if ('n' in t) return () => t.n;
    if (t.op === '(') { const v = ternary(); need(')'); return v; }
    if (t.id) {
      if (take('(')) {
        if (t.id === 'sum') { // sum(k, from, to, expr): k bound inside
          const v = (toks[i++] || {}).id; need(','); const a = ternary(); need(','); const b = ternary(); need(','); const body = ternary(); need(')');
          return (env) => { let s = 0; const lo = Math.ceil(a(env)), hi = Math.floor(b(env)); const sub = Object.create(env); for (let k = lo; k <= hi; k++) { sub[v] = k; s += body(sub); } return s; };
        }
        const f = FUNCS[t.id]; if (!f) throw new Error('Unknown function ' + t.id);
        const args = []; if (!take(')')) { do args.push(ternary()); while (take(',')); need(')'); }
        return (env) => f(...args.map((a) => a(env)));
      }
      const id = t.id; return (env) => { const v = env[id]; if (v !== undefined) return v; if (id in CONSTS) return CONSTS[id]; throw new Error('Unknown name ' + id); };
    }
    throw new Error('Cannot read ' + src);
  };
  const mul = bin(unary, ['*', '/']), add = bin(mul, ['+', '-']), cmp = bin(add, ['<=', '>=', '<', '>', '==', '!=']), and = bin(cmp, ['&&']), or = bin(and, ['||']);
  const f = ternary(); if (i < toks.length) throw new Error('Extra text in ' + src); return f;
}
const cache = new Map();
const ev = (src, env) => { if (typeof src === 'number') return src; let f = cache.get(src); if (!f) { f = parseExpr(String(src)); cache.set(src, f); } return f(env); };
/* `let` definitions evaluated in order on top of params */
const envOf = (spec, vals) => { const env = { ...vals }; for (const [k, v] of Object.entries(spec.let || {})) env[k] = ev(v, env); return env; };
const fill = (text, env) => String(text).replace(/\{([^}|]+)(?:\|(\d))?\}/g, (_, x, d) => { const v = ev(x, env); return fmt(v, d === undefined ? 2 : +d); });

/* ---------- shared controls ---------- */
function slider(p, val, onInput) {
  const id = 'p' + Math.random().toString(36).slice(2, 8);
  const out = el('output', { for: id, class: 'val' });
  const show = (v) => { out.textContent = (p.fmt ? fill(p.fmt, { v }) : fmt(v, p.digits ?? 0)) + (p.unit ? ' ' + p.unit : ''); };
  const input = el('input', { type: 'range', id, min: p.min, max: p.max, step: p.step ?? 1, value: val, 'data-drag': true,
    on: { input: (e) => { show(+e.target.value); onInput(+e.target.value); } } });
  show(val);
  return el('label', { class: 'param', for: id }, [el('span', { class: 'plabel', text: p.label }), out, input]);
}
function choices(p, val, onPick) {
  const wrap = el('div', { class: 'param choice', role: 'radiogroup', 'aria-label': p.label }, [el('span', { class: 'plabel', text: p.label })]);
  const row = el('div', { class: 'opts' });
  const btns = p.options.map((o) => el('button', { type: 'button', class: 'opt', role: 'radio', 'aria-checked': String(o.value === val), text: o.label,
    on: { click: () => { btns.forEach((b, j) => b.setAttribute('aria-checked', String(p.options[j].value === o.value))); onPick(o.value); } } }));
  row.append(...btns); wrap.append(row); return wrap;
}
function modeBar(modes, current, onPick) {
  const LABEL = { explore: 'Explore', predict: 'Predict, then see', name: 'Name the parts', order: 'Put in order', signal: 'Send a signal', push: 'Draw the arrows', watch: 'Watch it happen' };
  if (modes.length < 2) return null;
  const bar = el('div', { class: 'modes', role: 'tablist' });
  const btns = modes.map((m) => el('button', { type: 'button', role: 'tab', class: 'mode', 'aria-selected': String(m === current), text: LABEL[m] || m,
    on: { click: () => { btns.forEach((b, j) => b.setAttribute('aria-selected', String(modes[j] === m))); onPick(m); } } }));
  bar.append(...btns); return bar;
}
function askCard(question, options, correct, onAnswer, why) {
  const box = el('div', { class: 'ask' }, [el('p', { class: 'q', text: question })]);
  const row = el('div', { class: 'answers' });
  shuffle(options).forEach((o) => row.append(el('button', { type: 'button', class: 'press ans', text: o, on: { click: (e) => {
    [...row.children].forEach((b) => { b.disabled = true; if (b.textContent === correct) b.classList.add('right'); });
    if (o !== correct) e.target.classList.add('wrong');
    box.append(el('p', { class: 'verdict ' + (o === correct ? 'ok' : 'no'), text: o === correct ? 'Correct.' : `Not quite. It is: ${correct}.` }));
    if (why) box.append(el('p', { class: 'lead', text: why }));
    onAnswer(o === correct);
  } } })));
  box.append(row); return box;
}

/* ---------- 1. system: break, drive, send a signal, predict, name ---------- */
function renderSystem(root, spec) {
  const W = 340, H = spec.height || 300;
  const parts = new Map(spec.parts.map((p) => [p.id, p]));
  const links = spec.links.map((l, i) => ({ id: l.id || `${l.from}>${l.to}`, ...l, i }));
  let broken = new Set(); let mode = spec.modes[0]; let level = {}; let named = {}; let running = null; let asking = null;
  const drives = Object.fromEntries((spec.drives || []).map((d) => [d.part, d.value]));

  const stage = el('div', { class: 'stage' });
  const ctl = el('div', { class: 'controls' });
  const out = el('div', { class: 'readout', 'aria-live': 'polite' });
  const svg = sv('svg', { viewBox: `0 0 ${W} ${H}`, class: 'fig', role: 'img', 'aria-label': spec.title });
  svg.append(sv('defs', {}, [
    sv('marker', { id: 'ah' + spec.key, viewBox: '0 0 8 8', refX: 7, refY: 4, markerWidth: 6, markerHeight: 6, orient: 'auto-start-reverse' }, [sv('path', { d: 'M0,0 L8,4 L0,8', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.4 })]),
  ]));
  stage.append(svg);
  const P = (id) => { const p = parts.get(id); return { x: p.x / 100 * W, y: p.y }; };
  /* a label's box, and where a line toward it meets the box's edge, so no line runs through text */
  const box = (id) => { const p = parts.get(id); const lines = String(p.label).split('\n'); const w = Math.max(...lines.map((t) => t.length)) * 6.6 + 10;
    const top = p.y - 14 * lines.length + 1, bottom = p.y + 6; return { x: p.x / 100 * W, y: (top + bottom) / 2, hw: w / 2, hh: (bottom - top) / 2 }; };
  const edge = (bx, q, pad = 2) => { const dx = q.x - bx.x, dy = q.y - bx.y; if (!dx && !dy) return { x: bx.x, y: bx.y };
    const t = Math.min(dx ? (bx.hw + pad) / Math.abs(dx) : Infinity, dy ? (bx.hh + pad) / Math.abs(dy) : Infinity); return { x: bx.x + dx * t, y: bx.y + dy * t }; };

  /* signed activity (drive): level = base + sum(weight * level(src)) */
  function computeLevels() {
    const lv = {}; const order = spec.parts.map((p) => p.id);
    for (let pass = 0; pass < 8; pass++) for (const id of order) {
      const p = parts.get(id);
      if (broken.has(id)) { lv[id] = 0; continue; }
      if (id in drives) { lv[id] = drives[id]; continue; }
      if (p.base === undefined && !links.some((l) => l.to === id && l.w !== undefined)) { lv[id] = p.level ?? 1; continue; }
      let v = p.base ?? 0; for (const l of links) if (l.to === id && l.w !== undefined && !broken.has(l.id)) v += l.w * (lv[l.from] ?? 0);
      lv[id] = clamp(v, 0, 2.5);
    }
    return lv;
  }
  /* can a signal get from a to b, avoiding broken parts, broken links and `avoid` */
  function reach(a, b, avoid = []) {
    const seen = new Set([a]); const q = [a];
    if (broken.has(a)) return false;
    while (q.length) { const n = q.shift(); if (n === b) return true;
      for (const l of links) if (l.from === n && !broken.has(l.id) && !broken.has(l.to) && !avoid.includes(l.to) && !seen.has(l.to)) { seen.add(l.to); q.push(l.to); } }
    return false;
  }
  const okPath = (path) => path.every((id, k) => !broken.has(id) && (k === 0 || !broken.has(links.find((l) => l.from === path[k - 1] && l.to === id)?.id)));
  const abilityOk = (a) => a.path ? okPath(a.path) : reach(a.from, a.to, a.avoid);
  const abilityState = () => (spec.abilities || []).map((a) => ({ ...a, ok: abilityOk(a) }));
  const lostText = () => { const lost = abilityState().filter((a) => !a.ok).map((a) => a.label.toLowerCase()); return lost.length ? 'Lost: ' + lost.join('; ') : 'Nothing is lost'; };
  const outcomeFor = (set) => { const key = [...set].sort().join('+'); return (spec.outcomes || []).find((o) => [...o.broken].sort().join('+') === key); };

  function draw() {
    svg.querySelectorAll('.d').forEach((n) => n.remove());
    level = computeLevels();
    const alive = new Set(); // parts any ability still uses, for dimming
    const abil = abilityState();
    if (spec.abilities) for (const p of spec.parts) { if (spec.abilities.some((a) => a.path ? (a.path.includes(p.id) && okPath(a.path)) : (reach(a.from, p.id) && reach(p.id, a.to)))) alive.add(p.id); }
    else spec.parts.forEach((p) => alive.add(p.id));
    // Link notes go on top of every line, not under the links drawn after them.
    const notes = [];
    for (const l of links) {
      const a = P(l.from), b = P(l.to); const dead = broken.has(l.id) || broken.has(l.from) || broken.has(l.to) || !(alive.has(l.from) && alive.has(l.to));
      const mid = (l.via || []).map(([x, y]) => ({ x: x / 100 * W, y }));
      const A = box(l.from), B = box(l.to);
      const s0 = edge(A, mid[0] || B), s1 = edge(B, mid[mid.length - 1] || A, 3);
      const pts = [s0, ...mid, s1];
      const d = pts.map((p, i) => (i ? 'L' : 'M') + p.x.toFixed(1) + ',' + p.y.toFixed(1)).join(' ');
      const g = sv('g', { class: 'd link' + (dead ? ' dead' : '') + (broken.has(l.id) ? ' cut' : '') });
      g.append(sv('path', { d, fill: 'none', stroke: 'currentColor', 'stroke-width': l.w !== undefined ? 1.2 + Math.min(2, (level[l.from] ?? 1)) : 1.4, 'marker-end': `url(#ah${spec.key})`, 'stroke-dasharray': l.w < 0 ? '4 3' : null }));
      if (l.w !== undefined) { const m = pts[Math.floor(pts.length / 2) - (pts.length % 2 ? 0 : 1)], n = pts[Math.floor(pts.length / 2)];
        g.append(sv('text', { x: (m.x + n.x) / 2 + 7, y: (m.y + n.y) / 2 - 2, class: 'sign', text: l.w > 0 ? '+' : '−' })); }
      if (l.note) { const m = pts[Math.floor((pts.length - 1) / 2)], n = pts[Math.ceil((pts.length - 1) / 2)] ; notes.push(sv('text', { x: (m.x + n.x) / 2 + (l.noteDx ?? 6), y: (m.y + n.y) / 2 + 2 + (l.noteDy ?? 0), class: 'lnote', 'text-anchor': l.noteAnchor || (l.noteDx < 0 ? 'end' : 'start'), text: l.note })); }
      if (l.breakable && mode !== 'name') { g.classList.add('tappable'); g.append(sv('path', { d, stroke: 'transparent', 'stroke-width': 18, fill: 'none', on: { click: () => toggle(l.id) } })); }
      svg.append(g);
    }
    svg.append(...notes);
    for (const p of spec.parts) {
      const { x, y } = P(p.id); const isBroken = broken.has(p.id); const dim = !alive.has(p.id) && !isBroken;
      const g = sv('g', { class: 'd part' + (asking === p.id ? ' asking' : '') + (isBroken ? ' broken' : '') + (dim ? ' dim' : '') + (p.breakable && mode !== 'name' ? ' tappable' : '') + (p.kind ? ' ' + p.kind : '') });
      const blank = mode === 'name' && p.nameable;
      const label = blank ? (named[p.id] ?? '?') : p.label;
      const lines = String(label).split('\n');
      lines.forEach((t, k) => g.append(sv('text', { x, y: y - (lines.length - 1 - k) * 14, 'text-anchor': 'middle', class: 'plabel' + (blank ? ' blank' + (named[p.id] ? (named[p.id] === p.label.replace(/\n/g, ' ') ? ' right' : ' wrongname') : '') : ''), text: t })));
      const w = Math.max(...lines.map((t) => t.length)) * 6.6 + 10;
      g.append(sv('line', { x1: x - w / 2, x2: x + w / 2, y1: y + 4, y2: y + 4, class: 'rule' }));
      if (isBroken) { const cx = x - w / 2 - 9, cy = y - 4 - (lines.length - 1) * 7; g.append(sv('path', { d: `M${cx - 5},${cy - 5} l10,10 M${cx + 5},${cy - 5} l-10,10`, class: 'xmark' })); }
      if (spec.showLevels && level[p.id] !== undefined) {
        const bw = 36; g.append(sv('rect', { x: x - bw / 2, y: y + 8, width: bw, height: 3, class: 'lvl-bg' }));
        g.append(sv('rect', { x: x - bw / 2, y: y + 8, width: clamp(level[p.id] / 2, 0, 1) * bw, height: 3, class: 'lvl' }));
      }
      const hit = sv('rect', { x: x - w / 2, y: y - 14 - (lines.length - 1) * 12, width: w, height: 22 + (lines.length - 1) * 12, fill: 'transparent' });
      if (blank) hit.addEventListener('click', () => pickName(p)); else if (p.breakable) hit.addEventListener('click', () => toggle(p.id));
      g.append(hit); svg.append(g);
    }
    // readout
    out.replaceChildren();
    if (mode === 'name') { const total = spec.parts.filter((p) => p.nameable).length; const right = spec.parts.filter((p) => p.nameable && named[p.id] === p.label.replace(/\n/g, ' ')).length;
      out.append(el('p', { class: 'lead', text: right === total ? 'All named.' : `${right} of ${total} named. Tap a ? to name it.` })); return; }
    if (mode === 'predict' && !broken.size) return;
    if (spec.abilities && mode !== 'signal') {
      const o = broken.size ? outcomeFor(broken) : null;
      if (broken.size) out.append(el('p', { class: 'lead', text: o ? o.text : 'Damaged: ' + [...broken].map((b) => (parts.get(b)?.label || links.find((l) => l.id === b)?.label || b).replace(/\n/g, ' ')).join(', ') }));
      else out.append(el('p', { class: 'lead quiet', text: spec.hint || 'Tap a part to damage it.' }));
      out.append(el('ul', { class: 'abil' }, abil.map((a) => el('li', { class: a.ok ? 'ok' : 'lost' }, [el('span', { class: 'mark', text: a.ok ? 'kept' : 'lost' }), ' ' + a.label]))));
    }
    if (spec.showLevels) out.append(el('p', { class: 'sub', text: 'The bar under each part shows how active it is.' }));
    if (spec.drives && spec.outputs) for (const o of spec.outputs) {
      const v = level[o.part]; const band = o.bands.find((b) => v <= b.max) || o.bands[o.bands.length - 1];
      out.append(el('p', { class: 'lead', text: band.text }));
    }
  }
  function toggle(id) { if (mode === 'predict') return; broken.has(id) ? broken.delete(id) : broken.add(id); if (spec.single) broken = new Set(broken.has(id) ? [id] : []); draw(); }
  function pickName(p) {
    const opts = shuffle(spec.parts.filter((q) => q.nameable).map((q) => q.label.replace(/\n/g, ' ')));
    const sheet = el('div', { class: 'sheet' }, [el('p', { class: 'q', text: 'Which part is the underlined ?' })]);
    const row = el('div', { class: 'answers' });
    opts.forEach((o) => row.append(el('button', { type: 'button', class: 'press ans', text: o, on: { click: () => { named[p.id] = o; asking = null; sheet.remove(); draw(); } } })));
    sheet.append(row); ctl.querySelector('.sheet')?.remove(); ctl.append(sheet); asking = p.id; draw();
  }
  /* send a signal: a dot travels the path; stops at damage */
  function send(sig) {
    if (running) cancelAnimationFrame(running);
    svg.querySelectorAll('.dot,.hop').forEach((n) => n.remove());
    const path = sig.path; let stopAt = null;
    for (let k = 0; k < path.length; k++) { if (broken.has(path[k]) || (k && broken.has(links.find((l) => l.from === path[k - 1] && l.to === path[k])?.id))) { stopAt = k; break; } }
    const last = stopAt === null ? path.length - 1 : stopAt;
    const dot = sv('circle', { r: 5, class: 'dot' }); svg.append(dot);
    const t0 = performance.now(); const per = 650;
    out.replaceChildren(el('p', { class: 'lead', text: sig.label }));
    const hops = el('ol', { class: 'hops' }); out.append(hops);
    let shown = -1;
    const stepFn = (now) => {
      const t = (now - t0) / per; const k = Math.min(Math.floor(t), last); const f = Math.min(t - k, 1);
      if (!parts.get(path[k])) { running = null; return; } const a = P(path[k]), b = P(path[Math.min(k + 1, last)]);
      const x = a.x + (b.x - a.x) * (k >= last ? 0 : f), y = a.y - 6 + (b.y - a.y) * (k >= last ? 0 : f);
      dot.setAttribute('cx', x); dot.setAttribute('cy', y);
      while (shown < k) { shown++; const note = sig.notes?.[path[shown]]; hops.append(el('li', { text: parts.get(path[shown]).label.replace(/\n/g, ' ') + (note ? ': ' + note : '') })); }
      if (t < last + 0.6) running = requestAnimationFrame(stepFn);
      else { running = null; out.append(el('p', { class: 'verdict ' + (stopAt === null ? 'ok' : 'no'), text: stopAt === null ? (sig.arrive || 'It arrives.') : `Blocked at ${parts.get(path[stopAt]).label.replace(/\n/g, ' ')}: ${sig.lost || 'it never arrives.'}` })); }
    };
    running = requestAnimationFrame(stepFn);
  }
  function setMode(m) {
    mode = m; named = {}; ctl.replaceChildren(); svg.querySelectorAll('.dot').forEach((n) => n.remove());
    if (m === 'predict') {
      broken = new Set(); draw();
      const cands = [...spec.parts.filter((p) => p.breakable).map((p) => p.id), ...links.filter((l) => l.breakable).map((l) => l.id)];
      const outcomes = new Map(); for (const id of cands) { broken = new Set([id]); outcomes.set(id, lostText()); } broken = new Set();
      const pick = cands[Math.floor(Math.random() * cands.length)];
      const what = (parts.get(pick)?.label || links.find((l) => l.id === pick)?.label).replace(/\n/g, ' ');
      const correct = outcomes.get(pick); const others = shuffle([...new Set([...outcomes.values(), 'Nothing is lost'])].filter((o) => o !== correct)).slice(0, 3);
      ctl.append(askCard(`Damage the ${what.charAt(0).toLowerCase() + what.slice(1)}. What is lost?`, [correct, ...others], correct, () => { broken = new Set([pick]); mode = 'explore'; draw(); mode = 'predict'; }, outcomeFor(new Set([pick]))?.text));
      ctl.append(el('button', { type: 'button', class: 'quietlink', text: 'Ask another', on: { click: () => setMode('predict') } }));
      return;
    }
    if (m !== 'signal') { draw(); }
    else { draw(); }
    sigRow.hidden = m !== 'signal';
  }
  const sigRow = el('div', { class: 'opts sigs' }, (spec.signals || []).map((s) => el('button', { type: 'button', class: 'press', text: s.button, on: { click: () => send(s) } })));
  sigRow.hidden = mode !== 'signal';
  const driveCtl = (spec.drives || []).map((d) => slider(d, d.value, (v) => { drives[d.part] = v; draw(); }));
  const reset = el('button', { type: 'button', class: 'quietlink', text: 'Undo all damage', on: { click: () => { broken = new Set(); draw(); } } });
  const mb = modeBar(spec.modes, mode, setMode);
  root.append(...[mb, stage, sigRow, ...driveCtl, ctl, out, spec.breakable !== false && spec.abilities ? reset : null].filter(Boolean));
  draw();
}

/* ---------- 2. loop: push a feedback loop ---------- */
function renderLoop(root, spec) {
  let cut = new Set(); let series = null;
  const ring = sv('svg', { viewBox: '0 0 340 190', class: 'fig' });
  const chart = el('div');
  const out = el('div', { class: 'readout', 'aria-live': 'polite' });
  const n = spec.chain.length; const cx = 170, cy = 95, rx = 120, ry = 70;
  const pos = spec.chain.map((c, i) => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; return { x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) }; });
  function drawRing() {
    ring.replaceChildren(sv('defs', {}, [sv('marker', { id: 'lh' + spec.key, viewBox: '0 0 8 8', refX: 7, refY: 4, markerWidth: 6, markerHeight: 6, orient: 'auto' }, [sv('path', { d: 'M0,0 L8,4 L0,8', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.4 })])]));
    spec.chain.forEach((c, i) => {
      const at = (ang) => ({ x: cx + rx * Math.cos(ang), y: cy + ry * Math.sin(ang) });
      const a0 = -Math.PI / 2 + i * 2 * Math.PI / n, a1 = a0 + 2 * Math.PI / n; const gap = 0.42;
      const a = at(a0 + gap), b = at(a1 - gap), m = at((a0 + a1) / 2); const isCut = cut.has(c.id);
      const mx = cx + (m.x - cx) * 1.12, my = cy + (m.y - cy) * 1.12;
      const g = sv('g', { class: 'link' + (isCut ? ' cut' : '') + (c.cuttable ? ' tappable' : '') });
      const d = `M${a.x},${a.y} Q${mx},${my} ${b.x},${b.y}`;
      g.append(sv('path', { d, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.4, 'marker-end': `url(#lh${spec.key})` }));
      if (c.cuttable) { g.append(sv('path', { d, fill: 'none', stroke: 'transparent', 'stroke-width': 18, on: { click: () => { cut.has(c.id) ? cut.delete(c.id) : cut.add(c.id); drawRing(); run(); } } })); if (isCut) g.append(sv('path', { d: `M${mx - 7},${my - 7} l14,14 M${mx + 7},${my - 7} l-14,14`, class: 'xmark' })); }
      ring.append(g);
      ring.append(sv('text', { x: pos[i].x, y: pos[i].y + 4, 'text-anchor': 'middle', class: 'plabel', text: c.label }));
    });
  }
  function simulate(withDisturbance) {
    const v = spec.variable, eff = spec.effector; const intact = cut.size === 0;
    let x = v.set, xs = [], es = [];
    for (let t = 0; t <= spec.steps; t++) {
      if (withDisturbance && t === spec.disturbance.at) x += spec.disturbance.size;
      const err = v.set - x; const e = intact ? eff.base + eff.perUnit * err : eff.base;
      xs.push(x); es.push(e);
      x = x + (intact ? spec.gain * err : spec.leak * err);
    }
    return { xs, es, intact };
  }
  function run(withDisturbance) { const d = withDisturbance ?? !!series?.dist; series = simulate(d); series.dist = d; drawChart(); }
  function drawChart() {
    const W = 340, H = 150, L = 40, R = 10, T = 12, B = 22; const { xs, es } = series; const v = spec.variable;
    const X = (t) => L + t / spec.steps * (W - L - R);
    const lo = v.min, hi = v.max; const Y = (y) => T + (1 - (y - lo) / (hi - lo)) * (H - T - B);
    const s = sv('svg', { viewBox: `0 0 ${W} ${H}`, class: 'fig chart' });
    s.append(sv('line', { x1: L, x2: W - R, y1: Y(v.set), y2: Y(v.set), class: 'ghost' }), sv('text', { x: W - R, y: Y(v.set) - 4, 'text-anchor': 'end', class: 'tick', text: 'set point' }));
    for (const g of v.ticks) s.append(sv('text', { x: L - 6, y: Y(g) + 4, 'text-anchor': 'end', class: 'tick', text: g }), sv('line', { x1: L - 3, x2: L, y1: Y(g), y2: Y(g), class: 'axis' }));
    s.append(sv('line', { x1: L, x2: L, y1: T, y2: H - B, class: 'axis' }), sv('line', { x1: L, x2: W - R, y1: H - B, y2: H - B, class: 'axis' }));
    s.append(sv('text', { x: L, y: H - 6, class: 'tick', text: '0' }), sv('text', { x: W - R, y: H - 6, 'text-anchor': 'end', class: 'tick', text: `${spec.steps} ${spec.unit}` }));
    s.append(sv('path', { d: xs.map((y, t) => (t ? 'L' : 'M') + X(t).toFixed(1) + ',' + Y(y).toFixed(1)).join(' '), class: 'curve' }));
    s.append(sv('text', { x: L + 4, y: T + 4, class: 'tick', text: v.label + ' (' + v.unit + ')' }));
    chart.replaceChildren(s);
    const end = xs[xs.length - 1], minv = Math.min(...xs), peakE = Math.max(...es);
    out.replaceChildren(
      el('p', { class: 'lead', text: !series.dist ? spec.hint : series.intact ? fill(spec.text.intact, { end, minv, peakE }) : fill(spec.text.cut, { end, minv }) }),
      el('p', { class: 'sub', text: `${spec.effector.label}: ${fmt(peakE, 0)} ${spec.effector.unit} at most` }),
    );
  }
  drawRing(); series = simulate(false); series.dist = false; drawChart();
  const btn = el('button', { type: 'button', class: 'press press-ink', text: spec.disturbance.label, on: { click: () => run(true) } });
  root.append(ring, el('div', { class: 'opts' }, [btn]), chart, out);
}

/* ---------- 3. model: move the inputs, threshold, compare, scale ---------- */
function renderModel(root, spec) {
  const vals = Object.fromEntries(spec.params.map((p) => [p.id, p.value]));
  let ghost = null;
  const W = 340, H = spec.plot?.height || 190, L = 40, R = 12, T = 14, B = 30;
  const holder = el('div', { class: 'stage' });
  const out = el('div', { class: 'readout', 'aria-live': 'polite' });
  const scale = spec.scale ? el('div', { class: 'scalewrap' }) : null;
  const samplesOf = (env) => {
    const pl = spec.plot; const a = ev(pl.x.from, env), b = ev(pl.x.to, env);
    return pl.series.map((se) => {
      const pts = []; const bars = se.style === 'bars'; const N = bars ? Math.round(b - a) : (pl.samples || 220);
      for (let i = 0; i <= N; i++) { const x = bars ? a + i : a + (b - a) * i / N; const sub = Object.create(env); sub[pl.x.var] = x; let y; try { y = ev(se.y, sub); } catch (e) { y = NaN; }
        const shade = se.shade ? ev(se.shade, sub) : 0; pts.push([x, y, shade]); }
      return { se, pts };
    });
  };
  function draw() {
    const env = envOf(spec, vals);
    holder.replaceChildren();
    if (spec.plot) {
      const pl = spec.plot; const data = samplesOf(env); const xa = ev(pl.x.from, env), xb = ev(pl.x.to, env);
      let ylo = pl.y.from !== undefined ? ev(pl.y.from, env) : Math.min(0, ...data.flatMap((d) => d.pts.map((p) => p[1]).filter(isFinite)));
      let yhi = pl.y.to !== undefined ? ev(pl.y.to, env) : Math.max(...data.flatMap((d) => d.pts.map((p) => p[1]).filter(isFinite))) * 1.08;
      if (ghost && pl.y.to === undefined) yhi = Math.max(yhi, ...ghost.flatMap((d) => d.pts.map((p) => p[1]).filter(isFinite)).map((v) => v * 1.08));
      const X = (x) => L + (x - xa) / (xb - xa) * (W - L - R); const Y = (y) => T + (1 - (y - ylo) / (yhi - ylo || 1)) * (H - T - B);
      const s = sv('svg', { viewBox: `0 0 ${W} ${H}`, class: 'fig chart', role: 'img', 'aria-label': spec.title });
      s.append(sv('defs', {}, [sv('clipPath', { id: 'clip' + spec.key }, [sv('rect', { x: L, y: T - 2, width: W - L - R, height: H - T - B + 2 })]), sv('pattern', { id: 'hatch' + spec.key, width: 5, height: 5, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, [sv('line', { x1: 0, y1: 0, x2: 0, y2: 5, class: 'hatchline' })])]));
      s.append(sv('line', { x1: L, x2: W - R, y1: H - B, y2: H - B, class: 'axis' }));
      if (!pl.y.hide) s.append(sv('line', { x1: L, x2: L, y1: T, y2: H - B, class: 'axis' }));
      const xt = pl.x.ticks || niceTicks(xa, xb, 5); for (const t of xt) s.append(sv('line', { x1: X(t), x2: X(t), y1: H - B, y2: H - B + 3, class: 'axis' }), sv('text', { x: X(t), y: H - B + 14, 'text-anchor': 'middle', class: 'tick', text: minus(+t.toFixed(4)) }));
      if (!pl.y.hide) for (const t of (pl.y.ticks || niceTicks(ylo, yhi, 4))) s.append(sv('line', { x1: L - 3, x2: L, y1: Y(t), y2: Y(t), class: 'axis' }), sv('text', { x: L - 6, y: Y(t) + 4, 'text-anchor': 'end', class: 'tick', text: minus(+t.toFixed(3)) }));
      s.append(sv('text', { x: W - R, y: H - 3, 'text-anchor': 'end', class: 'axlabel', text: pl.x.label }));
      if (pl.y.label) s.append(sv('text', { x: L + 4, y: T - 3, class: 'axlabel', text: pl.y.label }));
      const drawSeries = (d, isGhost) => {
        const { se, pts } = d; const ok = pts.filter((p) => isFinite(p[1]));
        if (se.style === 'bars') { const bw = (W - L - R) / (pts.length) * 0.6; for (const [x, y, sh] of ok) s.append(sv('rect', { x: X(x) - bw / 2, y: Y(Math.max(y, ylo)), width: bw, height: Math.max(0, Y(ylo) - Y(Math.max(y, ylo))), class: isGhost ? 'ghostbar' : sh ? 'bar on' : 'bar' })); return; }
        if (se.shade && !isGhost) { let seg = []; const flush = () => { if (seg.length > 1) s.append(sv('path', { d: `M${X(seg[0][0])},${Y(ylo)} ` + seg.map((p) => `L${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join(' ') + ` L${X(seg[seg.length - 1][0])},${Y(ylo)} Z`, fill: `url(#hatch${spec.key})`, class: 'shade' })); seg = []; };
          for (const p of ok) { if (p[2]) seg.push(p); else flush(); } flush(); }
        s.append(sv('path', { d: ok.map((p, i) => (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ',' + Y(clamp(p[1], ylo - 1e9, yhi + 1e9)).toFixed(1)).join(' '), class: isGhost ? 'ghostcurve' : 'curve' + (se.dash ? ' dash' : ''), 'clip-path': `url(#clip${spec.key})` }));
        if (se.label && !isGhost && !pl.legend) { const last = ok[se.labelAt === 'start' ? 0 : Math.floor(ok.length * (se.labelAt ?? 0.92))]; if (last) s.append(sv('text', { x: X(last[0]), y: Y(last[1]) - 6, 'text-anchor': 'middle', class: 'serieslabel', text: se.label })); }
      };
      if (ghost) ghost.forEach((d) => drawSeries(d, true));
      data.forEach((d) => drawSeries(d, false));
      for (const mk of pl.marks || []) { if (mk.when && !ev(mk.when, env)) continue; const x = ev(mk.x, env); if (!(x >= xa && x <= xb)) continue;
        const yv = mk.y !== undefined ? ev(mk.y, env) : null;
        if (yv === null) s.append(sv('line', { x1: X(x), x2: X(x), y1: T, y2: H - B, class: 'mark' + (mk.dash ? ' dash' : '') }));
        else s.append(sv('line', { x1: X(x), x2: X(x), y1: Y(yv), y2: H - B, class: 'mark dash' }), sv('circle', { cx: X(x), cy: Y(yv), r: 3.5, class: 'pt' }));
        if (mk.label) s.append(sv('text', { x: X(x) + (mk.anchor === 'end' ? -4 : 4), y: yv === null ? T + 10 : Y(yv) - 8, 'text-anchor': mk.anchor || 'start', class: 'marklabel', text: fill(mk.label, env) })); }
      for (const hm of pl.hmarks || []) { const y = ev(hm.y, env); s.append(sv('line', { x1: L, x2: W - R, y1: Y(y), y2: Y(y), class: 'mark dash' })); if (hm.label) s.append(sv('text', { x: L + 4, y: Y(y) - 4, class: 'marklabel', text: fill(hm.label, env) })); }
      holder.append(s);
      if (pl.legend) holder.append(el('p', { class: 'legend' }, pl.series.map((se) => el('span', { class: se.dash ? 'sw dash' : 'sw', text: se.label }))));
    }
    if (spec.bar) { // a horizontal interval bar (estimate ± margin)
      const b = spec.bar; const a = ev(b.from, env), c = ev(b.to, env); const lo = ev(b.lo, env), hi = ev(b.hi, env), mid = ev(b.mid, env);
      const X = (x) => 20 + (x - a) / (c - a) * 300; const s = sv('svg', { viewBox: '0 0 340 46', class: 'fig' });
      s.append(sv('line', { x1: 20, x2: 320, y1: 30, y2: 30, class: 'axis' }));
      s.append(sv('line', { x1: X(lo), x2: X(hi), y1: 18, y2: 18, class: 'ci' }), sv('line', { x1: X(lo), x2: X(lo), y1: 12, y2: 24, class: 'ci' }), sv('line', { x1: X(hi), x2: X(hi), y1: 12, y2: 24, class: 'ci' }), sv('circle', { cx: X(mid), cy: 18, r: 3, class: 'pt' }));
      s.append(sv('text', { x: X(lo), y: 42, 'text-anchor': 'middle', class: 'tick', text: fmt(lo, 1) }), sv('text', { x: X(hi), y: 42, 'text-anchor': 'middle', class: 'tick', text: fmt(hi, 1) }));
      holder.append(s);
    }
    if (scale) { // place on a scale: verdict bands
      const sc = spec.scale; const v = ev(sc.value, env); scale.replaceChildren();
      const s = sv('svg', { viewBox: '0 0 340 64', class: 'fig' }); const nb = sc.bands.length;
      const lg = (x) => sc.log ? Math.log10(Math.max(x, 1e-12)) : x;
      const toX = (p) => { p = clamp(p, sc.min, sc.max); let lo = sc.min; for (let i = 0; i < nb; i++) { const hi = sc.bands[i].max; if (p <= hi || i === nb - 1) { const f = (lg(p) - lg(lo)) / (lg(hi) - lg(lo) || 1); return 16 + (i + clamp(f, 0, 1)) / nb * 308; } lo = hi; } return 324; };
      let prev = sc.min; sc.bands.forEach((bd, i) => { const x0 = toX(prev), x1 = toX(Math.min(bd.max, sc.max)); const on = v > prev && v <= bd.max || (i === 0 && v <= prev);
        s.append(sv('line', { x1: x0, x2: x1, y1: 34, y2: 34, class: on ? 'band on' : 'band' }), sv('text', { x: (x0 + x1) / 2, y: 22, 'text-anchor': 'middle', class: on ? 'bandlabel on' : 'bandlabel', text: bd.label }));
        if (i < sc.bands.length - 1) s.append(sv('line', { x1: x1, x2: x1, y1: 29, y2: 39, class: 'axis' }), sv('text', { x: x1, y: 52, 'text-anchor': 'middle', class: 'tick', text: String(bd.max).replace(/^0\./, '.') }));
        prev = bd.max; });
      s.append(sv('path', { d: `M${toX(v)},40 l-5,9 h10 Z`, class: 'pointer' }));
      scale.append(s);
    }
    out.replaceChildren();
    for (const r of spec.readouts || []) { if (r.when && !ev(r.when, env)) continue; out.append(el('p', { class: r.big ? 'big' : 'sub', text: fill(r.text, env) })); }
    for (const st of spec.states || []) { if (ev(st.when, env)) { out.append(el('p', { class: 'lead', text: fill(st.text, env) })); break; } }
  }
  const ctl = el('div', { class: 'controls' });
  for (const p of spec.params) ctl.append(p.options ? choices(p, vals[p.id], (v) => { vals[p.id] = v; draw(); }) : slider(p, vals[p.id], (v) => { vals[p.id] = v; draw(); }));
  const tools = el('div', { class: 'opts' });
  if (spec.ghost) { const g = el('button', { type: 'button', class: 'press', text: 'Keep this curve to compare', on: { click: () => { if (ghost) { ghost = null; g.textContent = 'Keep this curve to compare'; } else { ghost = samplesOf(envOf(spec, vals)); g.textContent = 'Let go of the kept curve'; } draw(); } } }); tools.append(g); }
  if (spec.predict) { // predict: which way will the output move?
    const pr = spec.predict; const ask = askCard(pr.question, pr.options, pr.answer, () => { vals[pr.param] = pr.to; ctl.querySelectorAll('input').forEach((inp, i) => { if (spec.params[i].id === pr.param) { inp.value = pr.to; inp.dispatchEvent(new Event('input')); } }); draw(); }, pr.why);
    root.append(ask);
  }
  root.append(...[holder, scale, out, ctl, tools.children.length ? tools : null].filter(Boolean));
  draw();
}
function niceTicks(a, b, n) { const span = b - a; const step0 = span / n; const mag = Math.pow(10, Math.floor(Math.log10(step0))); const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => span / s <= n) || 10 * mag;
  const out = []; for (let t = Math.ceil(a / step) * step; t <= b + 1e-9; t += step) out.push(+t.toFixed(10)); return out; }

/* ---------- 4. simulate: run chance ---------- */
function renderSimulate(root, spec) {
  const vals = Object.fromEntries(spec.params.map((p) => [p.id, p.value])); let runs = [];
  const holder = el('div', { class: 'stage' }); const out = el('div', { class: 'readout', 'aria-live': 'polite' });
  const gauss = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  function draw1() {
    const env = envOf(spec, vals); const reps = spec.reps; runs = [];
    for (let r = 0; r < reps; r++) {
      const n = Math.round(ev(spec.size, env)); const mu = ev(spec.draw.mean, env), sd = ev(spec.draw.sd, env);
      const xs = Array.from({ length: n }, () => mu + sd * gauss()); const xbar = xs.reduce((a, b) => a + b, 0) / n;
      const s = Math.sqrt(xs.reduce((a, b) => a + (b - xbar) ** 2, 0) / Math.max(1, n - 1));
      const sub = Object.create(env); Object.assign(sub, { xbar, s, n });
      const lo = ev(spec.interval.lo, sub), hi = ev(spec.interval.hi, sub); const truth = ev(spec.truth, env);
      runs.push({ lo, hi, xbar, hit: lo <= truth && truth <= hi });
    }
    paint();
  }
  function paint() {
    const env = envOf(spec, vals); const truth = ev(spec.truth, env); const span = ev(spec.view, env);
    const W = 340, H = 8 + runs.length * 3.2 + 22; const X = (x) => 20 + (x - (truth - span)) / (2 * span) * 300;
    const s = sv('svg', { viewBox: `0 0 ${W} ${H}`, class: 'fig' });
    runs.forEach((r, i) => s.append(sv('line', { x1: X(clamp(r.lo, truth - span, truth + span)), x2: X(clamp(r.hi, truth - span, truth + span)), y1: 6 + i * 3.2, y2: 6 + i * 3.2, class: r.hit ? 'run' : 'run miss' })));
    s.append(sv('line', { x1: X(truth), x2: X(truth), y1: 0, y2: H - 18, class: 'truth' }), sv('text', { x: X(truth), y: H - 4, 'text-anchor': 'middle', class: 'marklabel', text: spec.truthLabel }));
    holder.replaceChildren(s);
    const miss = runs.filter((r) => !r.hit).length;
    out.replaceChildren(el('p', { class: 'big', text: `${runs.length - miss} of ${runs.length} caught it` }), el('p', { class: 'lead', text: fill(spec.text, { ...env, miss, hit: runs.length - miss }) }));
  }
  const ctl = el('div', { class: 'controls' });
  for (const p of spec.params) ctl.append(slider(p, vals[p.id], (v) => { vals[p.id] = v; draw1(); }));
  const again = el('button', { type: 'button', class: 'press press-ink', text: spec.button || 'Draw again', on: { click: draw1 } });
  root.append(holder, out, el('div', { class: 'opts' }, [again]), ctl); draw1();
}

/* ---------- 5. process: scrub through time, name the phases ---------- */
function renderProcess(root, spec) {
  let t = spec.start ?? spec.time.from; let variant = spec.variants?.[0]?.id; let mode = spec.modes?.[0] || 'explore'; let named = {}; let askingPh = null;
  const W = 340, L = 44, R = 10; const tracesFor = () => spec.traces.map((tr) => ({ ...tr, points: spec.variants?.find((v) => v.id === variant)?.traces?.[tr.id] || tr.points }));
  const phasesFor = () => spec.variants?.find((v) => v.id === variant)?.phases || spec.phases;
  const holder = el('div', { class: 'stage', 'data-drag': true }); const out = el('div', { class: 'readout', 'aria-live': 'polite' });
  const interp = (pts, x) => { if (x <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [a, b] = [pts[i - 1], pts[i]]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); } return pts[pts.length - 1][1]; };
  const X = (x) => L + (x - spec.time.from) / (spec.time.to - spec.time.from) * (W - L - R);
  let svgEl;
  function draw() {
    const trs = tracesFor(); const ph = phasesFor(); const rowH = spec.rowHeight || 64; const top = 26; const H = top + trs.length * rowH + 22;
    const s = sv('svg', { viewBox: `0 0 ${W} ${H}`, class: 'fig chart scrub', 'data-drag': true }); svgEl = s;
    ph.forEach((p, i) => { const x0 = X(p.from), x1 = X(p.to); const cur = t >= p.from && t < p.to;
      if (i) s.append(sv('line', { x1: x0, x2: x0, y1: top - 4, y2: H - 22, class: 'phaseline' }));
      const blank = mode === 'name'; const lab = blank ? (named[i] ? named[i] : '?') : (p.short || p.name);
      if (!blank && !cur && lab.length * 6 > x1 - x0) return;
      const tx = sv('text', { x: (x0 + x1) / 2, y: 14, 'text-anchor': 'middle', class: 'phase' + (cur ? ' on' : '') + (askingPh === i ? ' asking' : '') + (blank ? ' blank' + (named[i] ? (named[i] === (p.short || p.name) ? ' right' : ' wrongname') : '') : ''), text: lab });
      s.append(tx); if (blank) s.append(sv('rect', { x: x0, y: 0, width: x1 - x0, height: 22, fill: 'transparent', on: { click: () => pickPhase(i) } }));
    });
    trs.forEach((tr, k) => { const y0 = top + k * rowH, y1 = y0 + rowH - 12; const lo = tr.min, hi = tr.max; const Y = (v) => y1 - (v - lo) / (hi - lo) * (y1 - y0);
      
      (tr.ticks || [lo, hi]).forEach((g) => s.append(sv('text', { x: L - 6, y: Y(g) + 3, 'text-anchor': 'end', class: 'tick', text: minus(g) })));
      s.append(sv('path', { d: tr.points.map((p, i) => (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1)).join(' '), class: 'curve' + (tr.dash ? ' dash' : '') }));
      if (tr.overlay) for (const o of tr.overlay) s.append(sv('path', { d: o.points.map((p, i) => (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1)).join(' '), class: 'curve dash' }), sv('text', { x: X(o.labelAt) , y: Y(interp(o.points, o.labelAt)) - 4, class: 'serieslabel', text: o.label }));
      s.append(sv('text', { x: L + 4, y: y0 + 2, class: 'serieslabel halo', text: tr.label + (tr.unit ? ' (' + tr.unit + ')' : '') }));
      const v = interp(tr.points, t); s.append(sv('circle', { cx: X(t), cy: Y(v), r: 3.5, class: 'pt' }));
    });
    s.append(sv('line', { x1: X(t), x2: X(t), y1: top - 6, y2: H - 22, class: 'cursor' }));
    s.append(sv('line', { x1: L, x2: W - R, y1: H - 22, y2: H - 22, class: 'axis' }));
    spec.time.ticks.forEach((g, k, all) => s.append(sv('text', { x: X(g), y: H - 8, 'text-anchor': k === all.length - 1 ? 'end' : 'middle', class: 'tick', text: g + (k === all.length - 1 ? ' ' + spec.time.unit : '') })));
    s.append(sv('path', { d: `M${X(t) - 6},${H - 22} l6,-8 l6,8 Z`, class: 'pointer' }));
    holder.replaceChildren(s);
    const p = ph.find((q) => t >= q.from && t < q.to) || ph[ph.length - 1];
    out.replaceChildren();
    if (mode === 'name') { const right = ph.filter((q, i) => named[i] === (q.short || q.name)).length; out.append(el('p', { class: 'lead', text: right === ph.length ? 'All phases named.' : `${right} of ${ph.length} named. Tap a ? above the trace.` })); return; }
    out.append(el('p', { class: 'big', text: p.name }));
    if (p.note) out.append(el('p', { class: 'lead', text: p.note }));
    if (p.state) out.append(el('dl', { class: 'state' }, Object.entries(p.state).flatMap(([k, v]) => [el('dt', { text: k }), el('dd', { text: v })])));
    const vn = spec.variants?.find((v) => v.id === variant)?.note; if (vn) out.append(el('p', { class: 'lead', text: vn }));
    out.append(el('p', { class: 'sub', text: tracesFor().map((tr) => `${tr.label} ${fmt(interp(tr.points, t), tr.digits ?? 0)}${tr.unit ? ' ' + tr.unit : ''}`).join(' · ') }));
  }
  function pickPhase(i) {
    const ph = phasesFor(); const sheet = el('div', { class: 'sheet' }, [el('p', { class: 'q', text: 'Which phase is the underlined ?' })]);
    const row = el('div', { class: 'answers' }); shuffle(ph.map((p) => p.short || p.name)).forEach((o) => row.append(el('button', { type: 'button', class: 'press ans', text: o, on: { click: () => { named[i] = o; askingPh = null; sheet.remove(); draw(); } } })));
    sheet.append(row); root.querySelector('.sheet')?.remove(); out.after(sheet); askingPh = i; draw();
  }
  const scrub = (e) => { const r = svgEl.getBoundingClientRect(); const px = (e.clientX - r.left) / r.width * W; t = clamp(spec.time.from + (px - L) / (W - L - R) * (spec.time.to - spec.time.from), spec.time.from, spec.time.to - 1e-6); draw(); };
  let down = false;
  holder.addEventListener('pointerdown', (e) => { if (mode === 'name') return; down = true; holder.setPointerCapture(e.pointerId); scrub(e); });
  holder.addEventListener('pointermove', (e) => { if (down) scrub(e); });
  holder.addEventListener('pointerup', () => { down = false; });
  const mb = spec.modes ? modeBar(spec.modes, mode, (m) => { mode = m; named = {}; root.querySelector('.sheet')?.remove(); draw(); }) : null;
  const vr = spec.variants ? choices({ label: spec.variantLabel || 'Show', options: spec.variants.map((v) => ({ label: v.label, value: v.id })) }, variant, (v) => { variant = v; draw(); }) : null;
  const hint = el('p', { class: 'hint', text: 'Drag along the traces.' });
  root.append(...[mb, vr, holder, hint, out].filter(Boolean)); draw();
}

/* ---------- 6. cycle: put the steps in order, then run (and block) ---------- */
function renderCycle(root, spec) {
  let picked = spec.steps.slice(0, spec.given || 0).map((s) => s.id); let at = -1; let timer = null; let blocked = null;
  const n = spec.steps.length; const out = el('div', { class: 'readout', 'aria-live': 'polite' });
  const ring = el('ol', { class: 'cycle' }); const pool = el('div', { class: 'answers' });
  const order = spec.steps.map((s) => s.id);
  function draw() {
    ring.replaceChildren(...picked.map((id, i) => { const st = spec.steps.find((s) => s.id === id); const ok = id === order[i];
      return el('li', { class: (ok ? 'ok' : 'wrongstep') + (i === at ? ' now' : '') }, [el('span', { class: 'num', text: i + 1 + '.' }), el('span', { text: st.label })]); }));
    pool.replaceChildren(...shuffledLeft.filter((s) => !picked.includes(s.id)).map((s) => el('button', { type: 'button', class: 'press ans', text: s.label, on: { click: () => { picked.push(s.id); draw(); } } })));
    out.replaceChildren();
    if (picked.length < n) { out.append(el('p', { class: 'lead quiet', text: picked.length ? `${picked.length} of ${n}. What comes next?` : 'Tap the step that comes first.' })); runBtn.hidden = true; return; }
    const right = picked.every((id, i) => id === order[i]);
    out.append(el('p', { class: 'lead', text: right ? 'In order. Now run it.' : 'Some steps are out of place (struck through). Start again to fix them.' }));
    runBtn.hidden = !right;
    if (at >= 0) { const st = spec.steps[at]; out.append(el('p', { class: 'big', text: st.label }), el('p', { class: 'lead', text: st.note })); if (blocked && at === blocked.stopAt) out.append(el('p', { class: 'verdict no', text: blocked.text })); }
  }
  let shuffledLeft = shuffle(spec.steps);
  const runBtn = el('button', { type: 'button', class: 'press press-ink', text: 'Run the cycle', on: { click: () => run(null) } });
  const blockBtns = (spec.blocks || []).map((b) => el('button', { type: 'button', class: 'press', text: b.label, on: { click: () => run(b) } }));
  function run(b) { clearInterval(timer); blocked = b; at = b?.startAt ?? 0; let laps = 0; draw();
    timer = setInterval(() => { if (b && at === b.stopAt) { clearInterval(timer); draw(); return; } at = (at + 1) % n; if (at === 0) laps++; if (laps >= 2) { clearInterval(timer); at = -1; } draw(); }, 1100); }
  const again = el('button', { type: 'button', class: 'quietlink', text: 'Start again', on: { click: () => { clearInterval(timer); picked = spec.steps.slice(0, spec.given || 0).map((s) => s.id); at = -1; blocked = null; shuffledLeft = shuffle(spec.steps); draw(); } } });
  root.append(ring, pool, out, el('div', { class: 'opts' }, [runBtn, ...blockBtns]), again);
  draw();
  const obs = () => { blockBtns.forEach((b) => (b.hidden = runBtn.hidden)); }; new MutationObserver(obs).observe(runBtn, { attributes: true }); obs();
}

/* ---------- 7. narrow it down ---------- */
function renderNarrow(root, spec) {
  const chosen = {}; const out = el('div', { class: 'readout', 'aria-live': 'polite' }); const list = el('ul', { class: 'cands' }); const ctl = el('div', { class: 'controls' });
  function draw() {
    const left = spec.items.filter((it) => Object.entries(chosen).every(([f, v]) => v === null || it.facts[f] === v));
    list.replaceChildren(...spec.items.map((it) => el('li', { class: left.includes(it) ? 'in' : 'out' }, [el('span', { class: 'cname', text: it.label }), el('span', { class: 'cfacts', text: it.detail || spec.features.map((f) => it.facts[f.id]).join(' · ') })])));
    out.replaceChildren(el('p', { class: 'lead', text: left.length === 1 ? `${left[0].label}: ${left[0].note}` : left.length === 0 ? 'Nothing fits all of those. Lift one choice.' : `${left.length} still fit. Pick another feature.` }));
  }
  for (const f of spec.features) {
    const wrap = el('div', { class: 'param choice' }, [el('span', { class: 'plabel', text: f.label })]); const row = el('div', { class: 'opts' });
    const vals = [...new Set(spec.items.map((it) => it.facts[f.id]))];
    const btns = vals.map((v) => el('button', { type: 'button', class: 'opt', 'aria-pressed': 'false', text: v, on: { click: () => { chosen[f.id] = chosen[f.id] === v ? null : v; btns.forEach((b, j) => b.setAttribute('aria-pressed', String(chosen[f.id] === vals[j]))); draw(); } } }));
    row.append(...btns); wrap.append(row); ctl.append(wrap);
  }
  root.append(ctl, out, list); draw();
}

/* ---------- 8. linked views ---------- */
function renderLinked(root, spec) {
  const vals = Object.fromEntries((spec.params || []).map((p) => [p.id, p.value])); let sel = spec.start ?? 0;
  const holder = el('div', { class: 'stage' }); const out = el('div', { class: 'readout', 'aria-live': 'polite' });
  function draw() {
    const cats = spec.categories; const W = 340, rowH = 64, L = 8, R = 8; const H = 18 + spec.charts.length * rowH + 30;
    const s = sv('svg', { viewBox: `0 0 ${W} ${H}`, class: 'fig chart' }); const cw = (W - L - R) / cats.length;
    const env = (i) => { const e = { ...vals }; for (const [k, col] of Object.entries(spec.columns)) e[k] = col[i]; return e; };
    s.append(sv('rect', { x: L + sel * cw, y: 4, width: cw, height: H - 8, class: 'selband' }));
    spec.charts.forEach((ch, k) => { const y0 = 18 + k * rowH, y1 = y0 + rowH - 18; const vs = cats.map((_, i) => ev(ch.expr, env(i)));
      const f = ch.log ? (v) => Math.log10(Math.max(v, ch.floor || 1e-3)) : (v) => v; const lo = ch.log ? f(ch.floor || 1e-3) : 0; const top = Math.max(...vs.map(f));
      // The tallest value's number sits above its bar, clear of the chart's name: a
      // 30% margin put "2500" on "Total cross-sectional area" (every-lecture check, 12-20).
      const span = (top - lo) || 1, room = y1 - y0 - 15;
      s.append(sv('text', { x: L, y: y0 - 4, class: 'serieslabel', text: ch.label + (ch.log ? ' (log scale)' : '') }));
      if (ch.style === 'line') s.append(sv('path', { d: vs.map((v, i) => (i ? 'L' : 'M') + (L + (i + 0.5) * cw).toFixed(1) + ',' + (y1 - (f(v) - lo) / span * room).toFixed(1)).join(' '), class: 'curve' }));
      vs.forEach((v, i) => { const h = Math.max(1, (f(v) - lo) / span * room); if (ch.style !== 'line') s.append(sv('rect', { x: L + i * cw + cw * 0.22, y: y1 - h, width: cw * 0.56, height: h, class: i === sel ? 'bar on' : 'bar' }));
        else s.append(sv('circle', { cx: L + (i + 0.5) * cw, cy: y1 - h, r: i === sel ? 4 : 2.5, class: 'pt' }));
        if (i === sel) s.append(sv('text', { x: L + (i + 0.5) * cw, y: y1 - h - 4, 'text-anchor': 'middle', class: 'marklabel', text: fmt(v, ch.digits ?? 0) })); });
      s.append(sv('line', { x1: L, x2: W - R, y1, y2: y1, class: 'axis' }));
    });
    cats.forEach((c, i) => { const t = sv('text', { x: L + (i + 0.5) * cw, y: H - 14, 'text-anchor': 'middle', class: 'cat' + (i === sel ? ' on' : ''), text: c }); s.append(t);
      s.append(sv('rect', { x: L + i * cw, y: 0, width: cw, height: H, fill: 'transparent', on: { click: () => { sel = i; draw(); } } })); });
    holder.replaceChildren(s);
    out.replaceChildren(el('p', { class: 'lead', text: fill(spec.notes[sel], env(sel)) }));
  }
  const ctl = el('div', { class: 'controls' }); for (const p of spec.params || []) ctl.append(slider(p, vals[p.id], (v) => { vals[p.id] = v; draw(); }));
  root.append(holder, el('p', { class: 'hint', text: 'Tap a column.' }), out, ctl); draw();
}

/* ---------- molecules: shared drawing for mechanism and spectrum ---------- */
const SUBS = { '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆' };
const sub = (t) => String(t).replace(/(?<=[A-Za-z)])(\d)/g, (d) => SUBS[d]);
function molGeometry(state) {
  const at = Object.fromEntries(state.atoms.map((a) => [a.id, a]));
  const rad = (a) => (a.label || a.el).length > 1 ? 15 : 8; // keep bonds clear of the label
  const lpPos = (a, deg, r = 13) => { const t = deg * Math.PI / 180; return [a.x + r * Math.cos(t), a.y - r * Math.sin(t)]; };
  const bondEnds = (b) => { const A = at[b.a], B = at[b.b]; const dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy) || 1;
    return [A.x + dx / d * rad(A), A.y + dy / d * rad(A), B.x - dx / d * rad(B), B.y - dy / d * rad(B)]; };
  return { at, rad, lpPos, bondEnds };
}
function drawMol(s, state, o = {}) {
  const g = molGeometry(state); const { at, lpPos, bondEnds } = g;
  for (const b of state.bonds) { const [x1, y1, x2, y2] = bondEnds(b); const d = Math.hypot(x2 - x1, y2 - y1) || 1; const nx = -(y2 - y1) / d * 2.4, ny = (x2 - x1) / d * 2.4;
    const id = b.a + '-' + b.b; const cls = 'bond' + (o.bondClass ? ' ' + (o.bondClass(id) || '') : '');
    const grp = sv('g', { class: cls, 'data-bond': id });
    if ((b.order || 1) === 1) grp.append(sv('line', { x1, y1, x2, y2 }));
    else grp.append(sv('line', { x1: x1 + nx, y1: y1 + ny, x2: x2 + nx, y2: y2 + ny }), sv('line', { x1: x1 - nx, y1: y1 - ny, x2: x2 - nx, y2: y2 - ny }));
    if (o.onBond) grp.append(sv('line', { x1, y1, x2, y2, class: 'hit', on: { click: () => o.onBond(id) } }));
    s.append(grp); }
  for (const a of state.atoms) { const grp = sv('g', { class: 'atom' + (o.atomClass ? ' ' + (o.atomClass(a.id) || '') : ''), 'data-atom': a.id });
    grp.append(sv('text', { x: a.x, y: a.y + 5, 'text-anchor': 'middle', class: 'alabel', text: sub(a.label || a.el) }));
    if (a.charge) grp.append(sv('text', { x: a.x + ((a.label || a.el).length > 1 ? 17 : 9), y: a.y - 6, class: 'charge', text: a.charge > 0 ? '+' : '−' }));
    if (o.onAtom) grp.append(sv('circle', { cx: a.x, cy: a.y, r: 16, class: 'hit', on: { click: () => o.onAtom(a.id) } }));
    s.append(grp);
    (a.lp || []).forEach((deg) => { const [cx, cy] = lpPos(a, deg); const t = deg * Math.PI / 180; const px = Math.sin(t) * 2.6, py = Math.cos(t) * 2.6;
      const lg = sv('g', { class: 'lp' + (o.lpClass ? ' ' + (o.lpClass(a.id) || '') : '') }, [sv('circle', { cx: cx + px, cy: cy + py, r: 1.6 }), sv('circle', { cx: cx - px, cy: cy - py, r: 1.6 })]);
      if (o.onLp) lg.append(sv('circle', { cx, cy, r: 11, class: 'hit', on: { click: () => o.onLp(a.id) } }));
      s.append(lg); }); }
  return g;
}

/* ---------- 9. mechanism: push the arrows ---------- */
function renderMechanism(root, spec, opts = {}) {
  const W = 340, H = spec.height || 220;
  const modes = spec.modes || ['push', 'watch']; let mode = modes[0];
  let step = 0, done = [], picked = null, misses = 0, finished = false;
  const holder = el('div', { class: 'stage' }); const out = el('div', { class: 'readout', 'aria-live': 'polite' }); const tools = el('div', { class: 'opts' });
  const key = (e) => e.lp ? 'lp:' + e.lp : e.bond ? 'bond:' + e.bond : 'atom:' + e.atom;
  const arrowPath = (g, a) => {
    let [x1, y1] = a.from.lp ? (() => { const at = g.at[a.from.lp]; const deg = (at.lp || [0]).reduce((best, d) => { const p = g.lpPos(at, d); const q = targetPt(g, a.to); const b = g.lpPos(at, best); return Math.hypot(p[0] - q[0], p[1] - q[1]) < Math.hypot(b[0] - q[0], b[1] - q[1]) ? d : best; }); return g.lpPos(at, deg, 15); })() : mid(g, a.from.bond);
    let [x2, y2] = targetPt(g, a.to, [x1, y1]);
    const dx = x2 - x1, dy = y2 - y1, d = Math.hypot(dx, dy) || 1, bend = (a.bend ?? 1) * Math.min(34, d * 0.45);
    const cx = (x1 + x2) / 2 - dy / d * bend, cy = (y1 + y2) / 2 + dx / d * bend;
    const ang = Math.atan2(y2 - cy, x2 - cx), hx = x2 - 7 * Math.cos(ang - 0.4), hy = y2 - 7 * Math.sin(ang - 0.4), kx = x2 - 7 * Math.cos(ang + 0.4), ky = y2 - 7 * Math.sin(ang + 0.4);
    return [`M${x1.toFixed(1)},${y1.toFixed(1)} Q${cx.toFixed(1)},${cy.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`, `M${hx.toFixed(1)},${hy.toFixed(1)} L${x2.toFixed(1)},${y2.toFixed(1)} L${kx.toFixed(1)},${ky.toFixed(1)}`];
  };
  const mid = (g, id) => { const [a, b] = id.split('-'); return [(g.at[a].x + g.at[b].x) / 2, (g.at[a].y + g.at[b].y) / 2]; };
  function targetPt(g, t, from) { if (t.bond) return mid(g, t.bond); const a = g.at[t.atom]; if (!from) return [a.x, a.y]; const dx = from[0] - a.x, dy = from[1] - a.y, d = Math.hypot(dx, dy) || 1; return [a.x + dx / d * 15, a.y + dy / d * 15]; }
  function draw() {
    const st = spec.states[Math.min(step, spec.states.length - 1)]; const mv = spec.steps[step];
    const s = sv('svg', { viewBox: `0 0 ${W} ${H}`, class: 'fig mol', role: 'img', 'aria-label': spec.title });
    const live = mode === 'push' && mv && !finished;
    const srcOK = (k) => live && !picked; const tgtOK = () => live && picked;
    const g = drawMol(s, st, {
      lpClass: (id) => picked === 'lp:' + id ? 'picked' : srcOK() ? 'tappable' : '',
      bondClass: (id) => picked === 'bond:' + id ? 'picked' : (srcOK() || tgtOK()) ? 'tappable' : '',
      atomClass: (id) => tgtOK() ? 'tappable' : '',
      onLp: live ? (id) => tap({ lp: id }) : null, onBond: live ? (id) => tap({ bond: id }) : null, onAtom: live ? (id) => tap({ atom: id }) : null });
    const shown = mode === 'watch' ? (mv ? mv.arrows : []) : done.map((i) => mv.arrows[i]);
    for (const a of shown || []) { const [c, h] = arrowPath(g, a); s.append(sv('path', { d: c, class: 'earrow' }), sv('path', { d: h, class: 'earrow head' })); }
    holder.replaceChildren(s);
  }
  function say(lines) { out.replaceChildren(...lines.filter(Boolean).map(([t, c]) => el('p', { class: c || 'lead', text: t }))); }
  function intro() {
    const mv = spec.steps[step]; tools.replaceChildren();
    if (finished) { opts.onResult?.(misses === 0, { wrongTaps: misses }); say([[spec.summary, 'lead'], [misses ? `${misses} wrong ${misses === 1 ? 'tap' : 'taps'} on the way.` : 'Every arrow right first time.', 'sub']]); tools.append(el('button', { type: 'button', class: 'press', text: 'Start again', on: { click: reset } })); return; }
    if (mode === 'watch') { say([[`Step ${step + 1} of ${spec.steps.length}: ${mv.name}`, 'big'], ...mv.arrows.map((a) => [a.why, 'lead'])]);
      if (step > 0) tools.append(el('button', { type: 'button', class: 'press', text: '← Back', on: { click: () => { step--; draw(); intro(); } } }));
      tools.append(el('button', { type: 'button', class: 'press', text: step < spec.steps.length - 1 ? 'Next step →' : 'See the product', on: { click: () => { if (step < spec.steps.length - 1) step++; else { step = spec.steps.length; } draw(); step >= spec.steps.length ? (say([[spec.summary, 'lead']]), tools.replaceChildren(el('button', { type: 'button', class: 'press', text: 'Watch again', on: { click: reset } }))) : intro(); } } }));
      return; }
    const left = mv.arrows.length - done.length;
    say([[`Step ${step + 1} of ${spec.steps.length}: ${mv.name}`, 'big'], [mv.prompt, 'lead'], left ? [picked ? 'Now tap where those electrons go.' : `Tap where the electrons start: a lone pair or a bond. ${left} ${left === 1 ? 'arrow' : 'arrows'} to draw.`, 'sub'] : null]);
  }
  function tap(e) {
    const mv = spec.steps[step]; const k = key(e);
    if (!picked) {
      if (e.atom) return; // atoms are never a source of electrons
      const ok = mv.arrows.some((a, i) => !done.includes(i) && key(a.from) === k);
      if (!ok) { misses++; draw(); intro(); out.append(el('p', { class: 'verdict no', text: mv.wrongSource || 'Those electrons do not move in this step.' })); return; }
      picked = k; draw(); intro(); return; }
    if (k === picked) { picked = null; draw(); intro(); return; }
    const i = mv.arrows.findIndex((a, j) => !done.includes(j) && key(a.from) === picked && key(a.to) === k);
    if (i < 0) { misses++; const a = mv.arrows.find((a, j) => !done.includes(j) && key(a.from) === picked); picked = null; draw(); intro(); out.append(el('p', { class: 'verdict no', text: a?.wrongTarget || 'Not there: where is the electron-poor atom?' })); return; }
    done.push(i); picked = null; draw(); intro(); out.append(el('p', { class: 'verdict ok', text: mv.arrows[i].why }));
    if (done.length === mv.arrows.length) {
      out.append(el('p', { class: 'sub', text: mv.after }));
      tools.replaceChildren(el('button', { type: 'button', class: 'press press-ink', text: step < spec.steps.length - 1 ? 'Next step →' : 'See the product', on: { click: () => { step++; done = []; if (step >= spec.steps.length) finished = true; draw(); intro(); } } }));
    }
  }
  function reset() { step = 0; done = []; picked = null; misses = 0; finished = false; draw(); intro(); }
  const bar = modeBar(modes, mode, (m) => { mode = m; reset(); });
  root.append(...[bar, holder, out, tools].filter(Boolean)); reset();
}

/* ---------- 10. spectrum: match each peak to the atoms it comes from ---------- */
function renderSpectrum(root, spec, opts = {}) {
  const W = 340; const holder = el('div', { class: 'stage' }); const out = el('div', { class: 'readout', 'aria-live': 'polite' });
  let pick = null; const matched = new Set(); let misses = 0;
  const pascal = (n) => { let r = [1]; for (let i = 1; i < n; i++) r = r.map((v, j) => v + (r[j - 1] || 0)).concat(1); return r; };
  const MULT = ['', 'singlet', 'doublet', 'triplet', 'quartet', 'quintet'];
  function draw() {
    const s = sv('svg', { viewBox: `0 0 ${W} ${spec.molHeight || 120}`, class: 'fig mol' });
    drawMol(s, spec.molecule, { atomClass: (id) => { const p = spec.peaks.find((p) => p.atom === id && matched.has(p)); return p ? 'matched' : pick && spec.peaks.some((p) => p.atom === id || true) && spec.molecule.atoms.find((a) => a.id === id).h ? 'tappable' : ''; },
      onAtom: (id) => tapAtom(id) });
    const [a, b] = spec.range; const L = 16, R = 16, T = 16, B = 30, H = 150; const X = (p) => L + (a - p) / (a - b) * (W - L - R);
    const c = sv('svg', { viewBox: `0 0 ${W} ${H}`, class: 'fig chart' });
    c.append(sv('line', { x1: L, x2: W - R, y1: H - B, y2: H - B, class: 'axis' }));
    for (let t = Math.ceil(b); t <= a; t++) c.append(sv('line', { x1: X(t), x2: X(t), y1: H - B, y2: H - B + 3, class: 'axis' }), sv('text', { x: X(t), y: H - B + 14, 'text-anchor': 'middle', class: 'tick', text: t }));
    c.append(sv('text', { x: W - R, y: H - 3, 'text-anchor': 'end', class: 'axlabel', text: 'chemical shift (ppm) · further left = less shielded' }));
    const maxI = Math.max(...spec.peaks.map((p) => p.h));
    spec.peaks.forEach((p) => { const ls = pascal(p.n); const tot = Math.max(...ls); const g = sv('g', { class: 'peak' + (matched.has(p) ? ' matched' : pick === p ? ' picked' : ' tappable') });
      ls.forEach((v, i) => { const x = X(p.ppm + (i - (ls.length - 1) / 2) * 0.07); const h = (H - B - T - 14) * p.h / maxI * v / tot; g.append(sv('line', { x1: x, x2: x, y1: H - B, y2: H - B - h, class: 'stick' })); });
      g.append(sv('text', { x: X(p.ppm), y: H - B - (H - B - T - 14) * p.h / maxI - 6, 'text-anchor': 'middle', class: 'marklabel', text: p.h + 'H' }));
      g.append(sv('rect', { x: X(p.ppm) - 18, y: T, width: 36, height: H - B - T + 4, class: 'hit', on: { click: () => { if (matched.has(p)) return; pick = pick === p ? null : p; draw(); say(); } } }));
      c.append(g); });
    holder.replaceChildren(s, c);
  }
  function say(extra) { const left = spec.peaks.length - matched.size;
    out.replaceChildren(el('p', { class: 'lead', text: !left ? spec.summary : pick ? `${pick.ppm} ppm, ${pick.h}H, a ${MULT[pick.n]}. Which carbon carries these hydrogens? Tap it.` : `Tap a peak, then the carbon its hydrogens sit on. ${left} to go.` }), ...(extra || [])); }
  function tapAtom(id) {
    if (!pick) return; const ok = pick.atom === id; if (!ok) { misses++; draw(); say([el('p', { class: 'verdict no', text: pick.wrong || 'Not that one. Count the hydrogens, then look at the neighbours.' })]); return; }
    matched.add(pick); const p = pick; pick = null; if (matched.size === spec.peaks.length) opts.onResult?.(misses === 0, { wrongTaps: misses }); draw(); say([el('p', { class: 'verdict ok', text: p.why })]);
  }
  root.append(holder, out); draw(); say();
}

/* ---------- 11. trace: step through code or an algorithm, predicting as you go ---------- */
function renderTrace(root, spec, opts = {}) {
  const modes = spec.modes || ['step', 'predict']; let mode = modes[0]; let at = 0; let asked = new Set(); let misses = 0;
  const code = el('ol', { class: 'code', 'aria-label': 'code' }); const arr = el('div', { class: 'stage' });
  const vars = el('dl', { class: 'state' }); const out = el('div', { class: 'readout', 'aria-live': 'polite' }); const tools = el('div', { class: 'opts' });
  spec.code.forEach((ln) => code.append(el('li', {}, [el('code', { text: ln })])));
  function draw() {
    const f = spec.frames[at];
    [...code.children].forEach((li, i) => li.classList.toggle('now', i === f.line));
    vars.replaceChildren(...Object.entries(f.vars).flatMap(([k, v]) => { const prev = at ? spec.frames[at - 1].vars[k] : undefined; const changed = at && JSON.stringify(prev) !== JSON.stringify(v);
      return [el('dt', { text: k }), el('dd', { class: changed ? 'changed' : '', text: Array.isArray(v) ? '[' + v.join(', ') + ']' : String(v) })]; }));
    if (f.array) { const n = f.array.length, cw = Math.min(32, 320 / n); const s = sv('svg', { viewBox: `0 0 340 70`, class: 'fig' }); const x0 = (340 - n * cw) / 2;
      const ptrs = f.pointers || {}; const live = f.range || [0, n - 1];
      f.array.forEach((v, i) => { const on = i >= live[0] && i <= live[1]; s.append(sv('rect', { x: x0 + i * cw, y: 10, width: cw, height: 26, class: 'cell' + (on ? '' : ' out') + (Object.values(ptrs).includes(i) && Object.entries(ptrs).some(([k, j]) => j === i && k === (spec.focus || 'mid')) ? ' focus' : '') }),
        sv('text', { x: x0 + i * cw + cw / 2, y: 28, 'text-anchor': 'middle', class: 'cellv' + (on ? '' : ' out'), text: v }), sv('text', { x: x0 + i * cw + cw / 2, y: 6, 'text-anchor': 'middle', class: 'tick', text: i })); });
      const byIdx = {}; for (const [k, i] of Object.entries(ptrs)) (byIdx[i] = byIdx[i] || []).push(k);
      for (const [i, ks] of Object.entries(byIdx)) s.append(sv('text', { x: x0 + i * cw + cw / 2, y: 52, 'text-anchor': 'middle', class: 'marklabel', text: '↑' }), sv('text', { x: x0 + i * cw + cw / 2, y: 64, 'text-anchor': 'middle', class: 'marklabel', text: ks.join(' ') }));
      arr.replaceChildren(s); } else arr.replaceChildren();
    out.replaceChildren(...[el('p', { class: 'sub', text: `Step ${at + 1} of ${spec.frames.length}` }), f.out !== undefined ? el('p', { class: 'big', text: (spec.outVerb || 'Prints') + ' ' + f.out }) : null, f.note ? el('p', { class: 'lead', text: f.note }) : null].filter(Boolean));
    tools.replaceChildren();
    const nxt = spec.frames[at + 1];
    if (at > 0) tools.append(el('button', { type: 'button', class: 'press', text: '← Back', on: { click: () => { at--; draw(); } } }));
    if (!nxt) { tools.append(el('button', { type: 'button', class: 'press', text: 'Start again', on: { click: () => { at = 0; asked = new Set(); draw(); } } })); if (mode === 'predict') { opts.onResult?.(misses === 0, { wrongGuesses: misses }); } if (mode === 'predict') out.append(el('p', { class: 'sub', text: misses ? `${misses} wrong ${misses === 1 ? 'guess' : 'guesses'} on the way.` : 'Every prediction right.' })); return; }
    if (mode === 'predict' && nxt.ask && !asked.has(at + 1)) {
      const ask = askCard(nxt.ask.question, nxt.ask.options.map(String), String(nxt.ask.answer), (ok) => { if (!ok) misses++; asked.add(at + 1); ask.append(el('button', { type: 'button', class: 'press press-ink', text: 'Run that line →', on: { click: () => { at++; draw(); } } })); }, nxt.ask.why);
      out.append(ask); return; }
    tools.append(el('button', { type: 'button', class: 'press press-ink', text: 'Next line →', on: { click: () => { at++; draw(); } } }));
  }
  const LBL = { step: 'Step through', predict: 'Predict each value' };
  const bar = modes.length > 1 ? el('div', { class: 'modes', role: 'tablist' }) : null;
  if (bar) { const bs = modes.map((m) => el('button', { type: 'button', role: 'tab', class: 'mode', 'aria-selected': String(m === mode), text: LBL[m], on: { click: () => { bs.forEach((b, j) => b.setAttribute('aria-selected', String(modes[j] === m))); mode = m; at = 0; asked = new Set(); misses = 0; draw(); } } })); bar.append(...bs); }
  root.append(...[bar, code, arr, vars, out, tools].filter(Boolean)); draw();
}

const RENDER = { system: renderSystem, loop: renderLoop, model: renderModel, simulate: renderSimulate, process: renderProcess, cycle: renderCycle, narrow: renderNarrow, linked: renderLinked, mechanism: renderMechanism, spectrum: renderSpectrum, trace: renderTrace };
export { RENDER };

