/**
^ * Order audit: in Learn's real order for a whole lecture,
 * how often is a card asked before the definition of a term it uses has
 * been read? Split by cause: the definition sits in a LATER SECTION of the
 * file (the generator's placement), or in the same section but a later
 * step (the app's step cutting).
 *
 *   SIM_FILES=a.json,b.json npx vitest run --config vitest.sim.config.ts sim/order-audit.sim.ts
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { CourseSchema } from '@/schema/course';
import { buildSessionItems, type SessionItem } from '@/lib/sessions/buildSessionItems';
import { coversTokens, normaliseTerm, termTokens } from '@/lib/grading/termMatch';

type Def = { id: string; term: string; also_known_as?: string[]; sec: string; secIdx: number };

function names(d: Def): Set<string>[] {
  const inner = [...d.term.matchAll(/\(([^)]+)\)/g)].map((m) => m[1]);
  const outer = d.term.replace(/\([^)]*\)/g, ' ');
  return [d.term, outer, ...inner, ...(d.also_known_as ?? [])]
    .filter((n) => normaliseTerm(n).replace(/ /g, '').length >= 3)
    .map(termTokens)
    .filter((t) => t.size > 0);
}

/** What the student sees BEFORE answering. */
function asked(i: SessionItem): string {
  switch (i.type) {
    case 'mcq':
      return [i.question, ...i.options].join(' ');
    case 'multi':
      return [i.question, ...i.options].join(' ');
    case 'flashcard':
      return i.front;
    case 'problem':
      return i.question;
    case 'recall':
      return i.question ?? '';
    default:
      return '';
  }
}

it('order audit', () => {
  const files = (process.env.SIM_FILES ?? '').split(',').filter(Boolean);
  const out: string[] = [];
  const totals = { asks: 0, early: 0, laterSection: 0, laterStep: 0, neverRead: 0, defs: 0, second: 0 };
  for (const f of files) {
    const course = CourseSchema.parse(JSON.parse(readFileSync(f, 'utf8')));
    const defs: Def[] = [];
    course.sections.forEach((s, k) =>
      s.items.forEach((i) => {
        if (i.type === 'definition') defs.push({ id: i.id, term: i.term, also_known_as: i.also_known_as, sec: s.id, secIdx: k });
      }),
    );
    // Terms named by over 40% of a lecture's cards are its subject, not a prerequisite.
    const list = buildSessionItems(course, 'learn', { progress: {} });
    const asks = list.filter((i) => ['mcq', 'multi', 'flashcard', 'problem'].includes(i.type));
    const dn = defs.map((d) => ({ d, n: names(d) }));
    const usesOf = (i: SessionItem) => {
      const t = termTokens(asked(i));
      return dn.filter(({ n }) => n.some((x) => coversTokens(t, x))).map(({ d }) => d);
    };
    const share = new Map<string, number>();
    for (const a of asks) for (const d of usesOf(a)) share.set(d.id, (share.get(d.id) ?? 0) + 1);
    const generic = new Set([...share].filter(([, n]) => n > asks.length * 0.15).map(([id]) => id));

    const read = new Set<string>();
    let early = 0;
    let laterSection = 0;
    let laterStep = 0;
    const examples: string[] = [];
    const secIdx = new Map(course.sections.map((s, k) => [s.id, k]));
    for (const i of list) {
      if (i.type === 'definition') {
        read.add(i.id);
        continue;
      }
      if (!['mcq', 'multi', 'flashcard', 'problem'].includes(i.type)) continue;
      const missing = usesOf(i).filter((d) => !generic.has(d.id) && !read.has(d.id));
      if (!missing.length) continue;
      early++;
      const here = secIdx.get(i._sectionId)!;
      const cross = missing.some((d) => d.secIdx > here);
      if (cross) laterSection++;
      else laterStep++;
      if (examples.length < 6)
        examples.push(
          `  - [${cross ? 'later section' : 'later step'}] "${asked(i).slice(0, 90)}" (section ${here + 1}, step ${(i._step ?? 0) + 1}) uses ${missing
            .map((d) => `"${d.term}" (section ${d.secIdx + 1})`)
            .join(', ')}`,
        );
    }
    const shownDefs = new Set(list.filter((i) => i.type === 'definition').map((i) => i.id));
    const neverRead = defs.filter((d) => !shownDefs.has(d.id));
    const allAsks = buildSessionItems(course, 'adaptive', { progress: {} }).filter((i) => ['mcq', 'multi', 'flashcard', 'problem'].includes(i.type));
    const inList = new Set(asks.map((i) => i.id));
    const second = allAsks.filter((i) => !inList.has(i.id)).length;
    totals.neverRead += neverRead.length;
    totals.defs += defs.length;
    totals.second += second;
    totals.asks += asks.length;
    totals.early += early;
    totals.laterSection += laterSection;
    totals.laterStep += laterStep;
    out.push(
      `## ${course.metadata.title}\n${asks.length} questions/cards, ${defs.length} terms, ${course.sections.length} sections. Asked before a term it names was read: ${early} (${laterSection} defined in a later section, ${laterStep} later in the same section)\nTerms never shown to read in Learn: ${neverRead.length} of ${defs.length}${neverRead.length ? ' (' + neverRead.slice(0, 8).map((d) => d.term).join(', ') + ')' : ''}\nCards held to a later sitting ("second look"): ${second} of ${allAsks.length}\n${examples.join('\n')}`,
    );
  }
  out.unshift(`# Order audit\nTerms never shown: ${totals.neverRead} of ${totals.defs}. Held to a later sitting: ${totals.second}.\nAll: ${totals.early} of ${totals.asks} cards asked before a term they name was read (${totals.laterSection} later section, ${totals.laterStep} same section later step)\n`);
  writeFileSync(process.env.SIM_OUT ?? '/tmp/order-audit.md', out.join('\n\n'));
});
