import { Fragment, type ReactNode } from 'react';

/**
 * A fenced block: ``` (a language name and a line break after it, or not),
 * the code, ```.
 */
const FENCE = /```(?:[\w+#.-]*\n)?([\s\S]*?)\n?```/g;
const INLINE = /`([^`\n]+)`/g;

/**
 * A symbol written flat, three ways: a formula's count (`CO_2`, `H_2O`), a
 * half-life or numbered symbol (`t_1/2`, `x_1`), and one letter with a name
 * under it (`r_m`, `K_ATP`, `V_max`, `Na_v1.5`). A name out of code
 * (`rate_const`, `x_train`, `p_value`) and an address are left alone.
 */
const ELEMENT = '(?:Na|Ca|Cl|Mg|Mn|Fe|Cu|Zn|Li|Al|Si|Br|Ag|H|C|N|O|S|P|K|F|I|B)';
/** What is commonly set below a lowercase letter, beside one or two letters or indices: `k_cat`, not `x_train`. */
const BELOW = '(?:max|min|cat|obs|diff|pooled|crit|eff|eq|out|net|tot|total|rest|init|final|half|[a-z][a-z0-9]?|[ijkmn]{3}|[A-Z][A-Za-z0-9]{0,7})';
const SYMBOL = new RegExp(
  [
    // A formula, or a numbered receptor or channel: CO_2, C_6H_12O_6, 5-HT_2A, K_2P.
    String.raw`(?<![A-Za-z_])(${ELEMENT}+|FEV|HT|[A-Z]|[)\]])_(\d+(?:/\d+)?(?:[A-DP](?!\w))?)(?![\d_])`,
    String.raw`(?<!\w)([a-zΑ-Ωα-ωµ])_(\d+(?:/\d+|[A-Za-z])?)(?!\w)`,
    String.raw`(?<!\w)([A-ZΑ-Ω]|Na|Ca|Cl)_([A-Za-z][A-Za-z0-9]{0,7}(?:\.\d+)?)(?!\w)`,
    String.raw`(?<!\w)([Α-Ωα-ωµ])_([A-Za-z][A-Za-z0-9]{0,7})(?!\w)`,
    String.raw`(?<!\w)([a-z])_(${BELOW})(?!\w)`,
  ].join('|'),
  'g',
);
const ADDRESS = /\S*(?::\/\/|www\.)\S*/g;

/** Text cut at its symbols: [words, what is set below them] in turn. */
function symbols(text: string): { at: number; end: number; base: string; sub: string }[] {
  const links = [...text.matchAll(ADDRESS)].map((m) => [m.index, m.index + m[0].length]);
  return [...text.matchAll(SYMBOL)]
    .filter((m) => !links.some(([a, b]) => m.index >= a && m.index < b))
    .map((m) => {
      const [base, sub] = m.slice(1).filter((g) => g !== undefined);
      return { at: m.index, end: m.index + m[0].length, base, sub };
    });
}

/** The same, for words drawn in an SVG, where a `<sub>` cannot go. */
export function SvgSymbols({ text }: { text: string }): ReactNode {
  const found = text.includes('_') ? symbols(text) : [];
  if (found.length === 0) return text;
  let last = 0;
  const out: ReactNode[] = [];
  for (const s of found) {
    out.push(
      <tspan key={last}>{text.slice(last, s.at) + s.base}</tspan>,
      <tspan key={`s${s.at}`} dy="0.25em" fontSize="0.75em">
        {s.sub}
      </tspan>,
      // Back up to the line: an empty tspan moves nothing, so a zero-width space carries it.
      <tspan key={`b${s.at}`} dy="-0.19em">{'\u200b'}</tspan>,
    );
    last = s.end;
  }
  out.push(<tspan key="end">{text.slice(last)}</tspan>);
  return <Fragment>{out}</Fragment>;
}

/** Plain words with their symbols set as the slide sets them: r with a small m under it, not "r_m". */
function plain(text: string, key: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  for (const s of symbols(text)) {
    out.push(text.slice(last, s.at) + s.base, <sub key={`${key}s${s.at}`}>{s.sub}</sub>);
    last = s.end;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

function inline(text: string, key: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(INLINE)) {
    if (m.index > last) out.push(...plain(text.slice(last, m.index), `${key}.${last}`));
    out.push(
      <code key={`${key}.${m.index}`} className="font-mono text-[0.9em]">
        {m[1]}
      </code>,
    );
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(...plain(text.slice(last), `${key}.${last}`));
  return out;
}

/**
 * An item's text with its code set as code, as a book sets it: `inline` in
 * the fixed-width face, and a block between lines of ``` kept exactly as
 * written, its line breaks and indents with it (a computer science class
 * asks about code; the owner, 2026-10-29). A symbol written flat (`r_m`) gets
 * its subscript. Everything else is plain text, as
 * every field always was: no Markdown, no HTML. Made of React elements, so
 * nothing in a lecture file is ever read as markup, and of phrasing elements
 * only, so it can sit in a paragraph, a button or a label.
 */
export function RichText({ text }: { text: string | undefined | null }): ReactNode {
  const s = String(text ?? '');
  if (!s.includes('`') && !s.includes('_')) return s;
  const out: ReactNode[] = [];
  let last = 0;
  for (const m of s.matchAll(FENCE)) {
    if (m.index > last) out.push(...inline(s.slice(last, m.index), `t${last}`));
    out.push(<CodeBlock key={`b${m.index}`} code={m[1]} />);
    last = m.index + m[0].length;
  }
  if (last < s.length) out.push(...inline(s.slice(last), `t${last}`));
  return <Fragment>{out}</Fragment>;
}

/** Code, a matrix or a table of data, exactly as written: scrolled sideways rather than wrapped. */
export function CodeBlock({ code }: { code: string }) {
  return (
    <code className="my-2 block overflow-x-auto whitespace-pre border-l-2 border-border-strong py-1 pl-3 text-left font-mono text-[0.85em] leading-relaxed text-text">
      {code.replace(/^\n+|\s+$/g, '')}
    </code>
  );
}
