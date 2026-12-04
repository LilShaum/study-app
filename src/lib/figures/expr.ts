import { normalCdf, normalPdf, normalQuantile, tCdf, tPdf } from '@/lib/lecture/distributions';

/**
 * The small maths language an interactive figure is written in
 * (docs/proposals/interactive.md, Option C). A course file is shared by
 * link, so nothing in it is ever run as code: a formula is read by this
 * parser into a tree of the operations below and can only compute a number.
 * There are no strings, no objects, no assignment and no loops other than a
 * bounded `sum`, so a formula cannot reach the page, the network or the
 * student's storage, and cannot hang the app.
 *
 *   numbers, names, + - * / ^ ( ), comparisons < <= > >= == !=, && || !,
 *   c ? a : b, functions (FUNCS), constants pi and e,
 *   sum(k, from, to, body) with k bound inside body.
 */

export type Env = Readonly<Record<string, number>>;
type Fn = (env: Env) => number;

const MAX_LENGTH = 400;
const MAX_DEPTH = 40;
const MAX_SUM_TERMS = 2000;

function lgamma(x: number): number {
  // Lanczos, good to about 15 digits for x > 0.
  const g = 7;
  const c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  if (x < 0.5) return Math.log(Math.PI / Math.abs(Math.sin(Math.PI * x))) - lgamma(1 - x);
  x -= 1;
  let a = c[0];
  const t = x + g + 0.5;
  for (let i = 1; i < g + 2; i++) a += c[i] / (x + i);
  return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
}

const comb = (n: number, k: number) => Math.round(Math.exp(lgamma(n + 1) - lgamma(k + 1) - lgamma(n - k + 1)) * 1e9) / 1e9;
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

/** Finds x with f(x) = target on [lo, hi], f increasing. */
const solve = (f: (x: number) => number, target: number, lo: number, hi: number) => {
  for (let i = 0; i < 90; i++) {
    const m = (lo + hi) / 2;
    if (f(m) < target) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
};

/** Every function a formula may call, with how many arguments it takes. */
const FUNCS: Record<string, { f: (...a: number[]) => number; args: [number, number] }> = {
  sqrt: { f: Math.sqrt, args: [1, 1] },
  ln: { f: Math.log, args: [1, 1] },
  log: { f: Math.log10, args: [1, 1] },
  log10: { f: Math.log10, args: [1, 1] },
  log2: { f: Math.log2, args: [1, 1] },
  exp: { f: Math.exp, args: [1, 1] },
  abs: { f: Math.abs, args: [1, 1] },
  floor: { f: Math.floor, args: [1, 1] },
  ceil: { f: Math.ceil, args: [1, 1] },
  round: { f: (x, d = 0) => Math.round(x * 10 ** d) / 10 ** d, args: [1, 2] },
  min: { f: Math.min, args: [1, 8] },
  max: { f: Math.max, args: [1, 8] },
  sin: { f: Math.sin, args: [1, 1] },
  cos: { f: Math.cos, args: [1, 1] },
  tan: { f: Math.tan, args: [1, 1] },
  asin: { f: Math.asin, args: [1, 1] },
  acos: { f: Math.acos, args: [1, 1] },
  atan: { f: Math.atan, args: [1, 1] },
  atan2: { f: Math.atan2, args: [2, 2] },
  rad: { f: (d) => (d * Math.PI) / 180, args: [1, 1] },
  deg: { f: (r) => (r * 180) / Math.PI, args: [1, 1] },
  clamp: { f: clamp, args: [3, 3] },
  sign: { f: Math.sign, args: [1, 1] },
  // Statistics: densities, P(X ≤ x), and quantiles.
  normpdf: { f: normalPdf, args: [1, 1] },
  normcdf: { f: normalCdf, args: [1, 1] },
  normq: { f: (p) => normalQuantile(clamp(p, 1e-12, 1 - 1e-12)), args: [1, 1] },
  tpdf: { f: (t, v) => tPdf(t, Math.max(1, v)), args: [2, 2] },
  tcdf: { f: (t, v) => tCdf(t, Math.max(1, v)), args: [2, 2] },
  tq: { f: (p, v) => solve((x) => tCdf(x, Math.max(1, v)), clamp(p, 1e-9, 1 - 1e-9), -200, 200), args: [2, 2] },
  choose: { f: (n, k) => (k < 0 || k > n ? 0 : comb(n, k)), args: [2, 2] },
  binom: { f: (k, n, p) => (k < 0 || k > n || k !== Math.floor(k) ? 0 : comb(n, k) * p ** k * (1 - p) ** (n - k)), args: [3, 3] },
  pois: { f: (k, l) => (k < 0 || k !== Math.floor(k) ? 0 : Math.exp(k * Math.log(l) - l - lgamma(k + 1))), args: [2, 2] },
  fact: { f: (n) => (n < 0 ? NaN : Math.round(Math.exp(lgamma(n + 1)))), args: [1, 1] },
};

const CONSTS: Record<string, number> = { pi: Math.PI, e: Math.E };

type Tok = { n: number } | { id: string } | { op: string };
const TOKEN = /\s*(?:(\d+\.?\d*(?:[eE][-+]?\d+)?|\.\d+(?:[eE][-+]?\d+)?)|([A-Za-z_][A-Za-z_0-9]*)|(<=|>=|==|!=|&&|\|\||[-+*/^(),<>!?:]))/y;

function tokenize(src: string): Tok[] {
  const toks: Tok[] = [];
  TOKEN.lastIndex = 0;
  let m: RegExpExecArray | null;
  while (TOKEN.lastIndex < src.length && (m = TOKEN.exec(src))) {
    toks.push(m[1] ? { n: Number(m[1]) } : m[2] ? { id: m[2] } : { op: m[3] });
  }
  const rest = src.slice(TOKEN.lastIndex).trim();
  if (rest) throw new Error(`cannot read "${rest.slice(0, 12)}"`);
  return toks;
}

const BIN: Record<string, (a: number, b: number) => number> = {
  '+': (a, b) => a + b,
  '-': (a, b) => a - b,
  '*': (a, b) => a * b,
  '/': (a, b) => a / b,
  '<': (a, b) => +(a < b),
  '>': (a, b) => +(a > b),
  '<=': (a, b) => +(a <= b),
  '>=': (a, b) => +(a >= b),
  '==': (a, b) => +(Math.abs(a - b) < 1e-9),
  '!=': (a, b) => +(Math.abs(a - b) >= 1e-9),
  '&&': (a, b) => +(!!a && !!b),
  '||': (a, b) => +(!!a || !!b),
};

/** A formula read into something that computes, and the names it reads. */
export type Compiled = { run: Fn; names: Set<string> };

/** Reads a formula. Throws an Error that says what it could not read. */
export function compile(src: string): Compiled {
  if (src.length > MAX_LENGTH) throw new Error('formula too long');
  const toks = tokenize(src);
  const names = new Set<string>();
  let i = 0;
  let depth = 0;
  const peekOp = () => {
    const t = toks[i];
    return t && 'op' in t ? t.op : undefined;
  };
  const take = (op: string) => (peekOp() === op ? (i++, true) : false);
  const need = (op: string) => {
    if (!take(op)) throw new Error(`expected "${op}"`);
  };
  const deeper = <T,>(f: () => T): T => {
    if (++depth > MAX_DEPTH) throw new Error('formula nested too deeply');
    try {
      return f();
    } finally {
      depth--;
    }
  };

  const ternary = (): Fn =>
    deeper(() => {
      const c = or();
      if (!take('?')) return c;
      const a = ternary();
      need(':');
      const b = ternary();
      return (env) => (c(env) ? a(env) : b(env));
    });
  const level = (next: () => Fn, ops: string[]) => (): Fn => {
    let l = next();
    for (;;) {
      const op = peekOp();
      if (!op || !ops.includes(op)) return l;
      i++;
      const r = next();
      const L = l;
      const f = BIN[op];
      l = (env) => f(L(env), r(env));
    }
  };
  const unary = (): Fn =>
    deeper(() => {
      if (take('-')) {
        const u = unary();
        return (env) => -u(env);
      }
      if (take('+')) return unary();
      if (take('!')) {
        const u = unary();
        return (env) => +!u(env);
      }
      return power();
    });
  // Right-associative, and binds tighter than a leading minus: -x^2 is -(x^2).
  const power = (): Fn => {
    const b = atom();
    if (!take('^')) return b;
    const x = unary();
    return (env) => Math.pow(b(env), x(env));
  };
  const atom = (): Fn => {
    const t = toks[i++];
    if (!t) throw new Error('formula ends too soon');
    if ('n' in t) {
      const n = t.n;
      return () => n;
    }
    if ('op' in t) {
      if (t.op === '(') {
        const v = ternary();
        need(')');
        return v;
      }
      throw new Error(`unexpected "${t.op}"`);
    }
    const id = t.id;
    if (take('(')) {
      if (id === 'sum') {
        const v = toks[i++];
        if (!v || !('id' in v)) throw new Error('sum needs a counter name first');
        need(',');
        const from = ternary();
        need(',');
        const to = ternary();
        need(',');
        const had = names.has(v.id);
        const body = ternary();
        need(')');
        if (!had) names.delete(v.id);
        const k = v.id;
        return (env) => {
          const lo = Math.ceil(from(env));
          const hi = Math.min(Math.floor(to(env)), lo + MAX_SUM_TERMS);
          let s = 0;
          const inner: Record<string, number> = { ...env };
          for (let j = lo; j <= hi; j++) {
            inner[k] = j;
            s += body(inner);
          }
          return s;
        };
      }
      const fn = Object.prototype.hasOwnProperty.call(FUNCS, id) ? FUNCS[id] : undefined;
      if (!fn) throw new Error(`no function called "${id}"`);
      const args: Fn[] = [];
      if (!take(')')) {
        do args.push(ternary());
        while (take(','));
        need(')');
      }
      if (args.length < fn.args[0] || args.length > fn.args[1]) throw new Error(`"${id}" takes ${fn.args[0] === fn.args[1] ? fn.args[0] : `${fn.args[0]} to ${fn.args[1]}`} values`);
      const f = fn.f;
      if (args.length === 1) {
        const [a] = args;
        return (env) => f(a(env));
      }
      return (env) => f(...args.map((a) => a(env)));
    }
    if (id === 'pi') {
      const c = CONSTS[id];
      return () => c;
    }
    names.add(id);
    return (env) => {
      // Own numbers only: a name like toString must not find the prototype's.
      const v = Object.prototype.hasOwnProperty.call(env, id) ? env[id] : undefined;
      if (typeof v === 'number') return v;
      return Object.prototype.hasOwnProperty.call(CONSTS, id) ? CONSTS[id] : NaN;
    };
  };
  const mul = level(unary, ['*', '/']);
  const add = level(mul, ['+', '-']);
  const cmp = level(add, ['<=', '>=', '<', '>', '==', '!=']);
  const and = level(cmp, ['&&']);
  const or = level(and, ['||']);

  if (toks.length === 0) throw new Error('empty formula');
  const run = ternary();
  if (i < toks.length) throw new Error('extra text after the formula');
  // `e` is a constant unless a figure names an input e.
  names.delete('e');
  return { run, names };
}

const cache = new Map<string, Compiled>();

/** Computes a formula, or a number written as one. NaN when it cannot. */
export function evaluate(src: string | number, env: Env): number {
  if (typeof src === 'number') return src;
  let c = cache.get(src);
  if (!c) {
    try {
      c = compile(src);
    } catch {
      return NaN;
    }
    if (cache.size > 2000) cache.clear();
    cache.set(src, c);
  }
  try {
    return c.run(env);
  } catch {
    return NaN;
  }
}

/**
 * Whether a formula reads, and only uses names it is given. Returns what is
 * wrong, in a few words, or null.
 */
export function checkFormula(src: string | number, known: ReadonlySet<string>): string | null {
  if (typeof src === 'number') return Number.isFinite(src) ? null : 'not a number';
  try {
    const { names } = compile(src);
    for (const n of names) if (!known.has(n)) return `unknown name "${n}"`;
    return null;
  } catch (e) {
    return (e as Error).message;
  }
}

/** A figure's numbers as people write them: a true minus, no float noise. */
export function formatNumber(x: number, digits = 2): string {
  if (!Number.isFinite(x)) return '–';
  const s = Math.abs(x) >= 1e6 || (Math.abs(x) < 1e-4 && x !== 0) ? x.toExponential(Math.max(0, digits)) : x.toFixed(digits);
  return (/^-0(\.0*)?$/.test(s) ? s.slice(1) : s).replace(/-/g, '−');
}

/**
 * Text with formulas in braces, `{x|1}` meaning x to one decimal:
 * "Width {2*z*s/sqrt(n)|2} units".
 */
export function fillText(text: string, env: Env): string {
  return text.replace(/\{([^}|]+)(?:\|(\d))?\}/g, (_, src: string, d?: string) => formatNumber(evaluate(src, env), d === undefined ? 2 : Number(d)));
}

/** The formulas inside a text's braces, to check them on import. */
export function formulasIn(text: string): string[] {
  return [...text.matchAll(/\{([^}|]+)(?:\|\d)?\}/g)].map((m) => m[1]);
}
