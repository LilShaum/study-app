import { describe, it, expect } from 'vitest';
import type { Course, StudyItem } from '@/schema/course';
import { parseCourse } from '@/schema/parseCourse';
import { parseFragment } from '@/schema/fragment';
import { pagesIn, placesIn, runsOf, sourceCoverage } from './sourceCoverage';
import { analyseCourseHealth } from './courseHealth';
import { applyMerge, planMerge } from '../prompts/mergeFragment';
import { buildFixPrompt, planFixes } from '../prompts/buildFixPrompt';

const card = (id: string, page?: string): StudyItem =>
  ({ id, type: 'flashcard', front: `q ${id}`, back: `a ${id}`, source_excerpt: 'x', ...(page ? { source_page: page } : {}) }) as StudyItem;

function course(sections: { range?: string; items: StudyItem[] }[], source_pages?: unknown): Course {
  return {
    schema_version: '1.0',
    metadata: { title: 'T', ...(source_pages ? { source_pages } : {}) },
    sections: sections.map((s, i) => ({ id: `s${i}`, title: `S${i}`, source_range: s.range, items: s.items })),
  } as Course;
}

describe('pagesIn', () => {
  it('reads ranges, lists and single slides, only with the unit word', () => {
    expect(pagesIn('slides 3–5')).toEqual([3, 4, 5]);
    expect(pagesIn('slides 3, 7 and 9')).toEqual([3, 7, 9]);
    expect(pagesIn('page 4')).toEqual([4]);
    expect(pagesIn('figure 3.2, 1998')).toEqual([]);
  });
});

describe('runsOf', () => {
  it('joins consecutive numbers', () => {
    expect(runsOf([2, 3, 4, 9, 11, 12])).toBe('2–4, 9, 11–12');
  });
});

describe('sourceCoverage', () => {
  it('is null when the file does not account for its slides', () => {
    expect(sourceCoverage(course([{ range: 'slides 1–4', items: [card('a')] }]))).toBeNull();
  });

  it('finds slides neither taught nor explained', () => {
    const c = course(
      [
        { range: 'slides 3–5', items: [card('a')] },
        { items: [card('b', 'slide 8')] },
      ],
      { count: 10, unit: 'slide', not_taught: [{ range: 'slides 1–2', why: 'title and outline' }] },
    );
    expect(sourceCoverage(c)).toMatchObject({ count: 10, taught: 4, notTaught: 2, missing: [6, 7, 9, 10] });
  });

  it('counts a figure by where it is', () => {
    const fig = { id: 'g', type: 'graphic', title: 'F', where: 'slide 2', source_excerpt: 'Figure: x' } as StudyItem;
    const c = course([{ range: 'slide 1', items: [fig] }], { count: 2 });
    expect(sourceCoverage(c)?.missing).toEqual([]);
  });

  it('checks material in parts, each part numbered from 1', () => {
    const c = course(
      [
        { range: 'Part 1, slides 2–5', items: [card('a', 'Part 1, slide 7')] },
        { range: 'Part 2, slides 2–3', items: [card('b', 'Part 2, slide 6; Part 1, slide 8')] },
      ],
      { count: 14, not_taught: [{ range: 'Part 1, slide 1', why: 'title' }, { range: 'Part 2, slide 1', why: 'title' }] },
    );
    // Part 1 runs to 8 and misses 6; Part 2 runs to 6 and misses 4–5.
    expect(sourceCoverage(c)).toMatchObject({ gaps: 3, where: 'Part 1, slide 6; Part 2, slides 4–5' });
    const f = analyseCourseHealth(c).findings.find((x) => x.id === 'uncovered-slides');
    expect(f?.message).toContain('Part 1, slide 6; Part 2, slides 4–5');
    expect(planFixes(c).missingSlides).toBe('Part 1, slide 6; Part 2, slides 4–5');
  });

  it('leaves out slides after the last one a part names: the file gives no count per part', () => {
    const c = course([{ range: 'Part 1, slides 1–3', items: [card('a', 'Part 2, slides 1–4')] }], { count: 9 });
    expect(sourceCoverage(c)).toMatchObject({ gaps: 0, where: '' });
  });

  it('reads a reference to another lecture as a reference, not a numbering', () => {
    // One card points to an earlier lecture; the rest of the file numbers one deck.
    const c = course(
      [{ range: 'slides 1–3', items: [card('a', 'slide 4'), card('b', 'slide 5; lecture 4, slide 29')] }],
      { count: 6 },
    );
    expect(sourceCoverage(c)).toMatchObject({ gaps: 1, where: 'slide 6', missing: [6] });
  });

  it('reads a label after the slide number as part of a title, not a numbering', () => {
    const fig = { id: 'g', type: 'graphic', title: 'F', where: 'slide 5 (Part 2 of the curve), slide 6', source_excerpt: 'Figure: x' } as StudyItem;
    const c = course([{ range: 'slides 1–4', items: [fig, card('a', 'slide 7 (Chapter 9 figure); slide 9')] }], { count: 9 });
    expect(sourceCoverage(c)).toMatchObject({ gaps: 1, where: 'slide 8' });
  });

  it('keeps two decks with the same part number apart', () => {
    const c = course(
      [
        { range: 'Nervous Part 2, slides 1–3', items: [card('a', 'Nervous Part 2, slide 5')] },
        { range: 'Muscles Part 2, slides 1–6', items: [card('b', 'Muscles Part 2, slide 4')] },
      ],
      { count: 11 },
    );
    expect(sourceCoverage(c)).toMatchObject({ gaps: 1, where: 'Nervous Part 2, slide 4' });
  });

  it('lets a slide named in a file that counts pages be taught without stretching its part', () => {
    const fig = { id: 'g', type: 'graphic', title: 'F', where: 'Part 2, slide 2; Part 1, slide 26', source_excerpt: 'Figure: x' } as StudyItem;
    const c = course(
      [
        { range: 'Part 1, pages 1–5', items: [fig, card('a', 'Part 1, page 7')] },
        { range: 'Part 2, pages 1–4', items: [card('b', 'Part 2, page 4')] },
      ],
      { count: 12, unit: 'page' },
    );
    expect(sourceCoverage(c)).toMatchObject({ gaps: 1, where: 'Part 1, page 6' });
  });

  it('reads a part written with and without its deck\'s name as one part', () => {
    const c = course(
      [{ range: 'Respiration Part 1, slides 1–9', items: [card('a', 'Part 1, slide 3'), card('b', 'Part 1, slide 11')] }],
      { count: 11 },
    );
    expect(sourceCoverage(c)).toMatchObject({ gaps: 1, where: 'Respiration Part 1, slide 10' });
    const n = course(
      [{ range: 'Nervous Part 3, slides 2–4', items: [card('a', 'Nervous Part 3, slide 5')] }],
      { count: 5, not_taught: [{ range: 'Part 3, slide 1', why: 'title' }] },
    );
    expect(sourceCoverage(n)).toMatchObject({ gaps: 0 });
  });

  it('reads the part through the words of a sentence', () => {
    expect(placesIn('taught again in Part 3, slide 1; also Part 1, slides 2–3').map((p) => `${p.part} ${p.n}`)).toEqual(['Part 3 1', 'Part 1 2', 'Part 1 3']);
    expect(placesIn('See Muscles Part 2, slide 4').map((p) => p.part)).toEqual(['Muscles Part 2']);
    expect(placesIn('Muscles Part 2, slide 4').map((p) => p.part)).toEqual(['Muscles Part 2']);
    expect(placesIn('Nervous Part 2, slide 14; Part 3, slides 6 and 11').map((p) => p.part)).toEqual(['Nervous Part 2', 'Nervous Part 3', 'Nervous Part 3']);
  });

  it('gives a bare number its section\'s part, and stays out when it cannot', () => {
    const placed = course(
      [
        { range: 'Part 1, slides 1–3', items: [card('a', 'slide 5'), card('b', 'Part 1, slide 6')] },
        { range: 'Part 2, slides 1–2', items: [card('c', 'Part 2, slide 4')] },
      ],
      { count: 10 },
    );
    expect(sourceCoverage(placed)).toMatchObject({ where: 'Part 1, slide 4; Part 2, slide 3' });
    const lost = course(
      [{ range: 'Part 1, slides 1–3; Part 2, slides 1–3', items: [card('a', 'slide 5'), card('b', 'Part 1, slide 6'), card('c', 'Part 2, slide 4')] }],
      { count: 10 },
    );
    expect(sourceCoverage(lost)).toBeNull();
  });

  it('says nothing for material in parts when every slide is accounted for', () => {
    const c = course([{ range: 'Part 1, slides 1–2', items: [card('a', 'Part 2, slides 1–2')] }], { count: 4 });
    expect(sourceCoverage(c)).toMatchObject({ gaps: 0, where: '' });
    expect(analyseCourseHealth(c).findings.some((x) => x.id === 'uncovered-slides')).toBe(false);
  });

  it('reports the missing slides in the lecture check, with the slides to look at', () => {
    const c = course([{ range: 'slides 1–3', items: [card('a')] }], { count: 5 });
    const f = analyseCourseHealth(c).findings.find((x) => x.id === 'uncovered-slides');
    expect(f?.message).toContain('slides 4–5');
  });

  it('says nothing when every slide is accounted for', () => {
    const c = course([{ range: 'slides 2–3', items: [card('a')] }], { count: 3, not_taught: [{ range: 'slide 1', why: 'title' }] });
    expect(analyseCourseHealth(c).findings.some((x) => x.id === 'uncovered-slides')).toBe(false);
  });
});

describe('the course file', () => {
  it('keeps source_page and source_pages, and drops a malformed map without refusing the lecture', () => {
    const ok = parseCourse({
      schema_version: '1.0',
      metadata: { title: 'T', source_pages: { count: 12, unit: 'slide' } },
      sections: [{ id: 's', title: 'S', items: [{ id: 'a', type: 'flashcard', front: 'f', back: 'b', source_page: 12 }] }],
    });
    expect(ok.ok).toBe(true);
    if (!ok.ok) return;
    expect(ok.course.metadata.source_pages?.count).toBe(12);
    expect(ok.course.sections[0].items[0].source_page).toBe('12');

    const bad = parseCourse({
      schema_version: '1.0',
      metadata: { title: 'T', source_pages: { count: 'many' } },
      sections: [{ id: 's', title: 'S', items: [{ id: 'a', type: 'flashcard', front: 'f', back: 'b' }] }],
    });
    expect(bad.ok).toBe(true);
    if (bad.ok) expect(bad.course.metadata.source_pages).toBeUndefined();
  });

  it('keeps the untaught list when one reason runs long', () => {
    const r = parseCourse({
      schema_version: '1.0',
      metadata: { title: 'T', source_pages: { count: 3, not_taught: [{ range: 'slide 1', why: 'title' }, { range: 'slide 3', why: 'w'.repeat(900) }] } },
      sections: [{ id: 's', title: 'S', items: [{ id: 'a', type: 'flashcard', front: 'f', back: 'b', source_page: 'slide 2' }] }],
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.course.metadata.source_pages?.not_taught).toHaveLength(2);
    expect(sourceCoverage(r.course)?.gaps).toBe(0);
  });
});

describe('Fix and missing slides', () => {
  const c = course([{ range: 'slides 1–3', items: [card('a')] }], { count: 6, unit: 'slide' });

  it('asks about the slides nothing comes from', () => {
    expect(planFixes(c).missingSlides).toBe('slides 4–6');
    expect(planFixes(c).empty).toBe(false);
    expect(buildFixPrompt(c)).toContain('from slides 4–6');
  });

  it('joins the slides the reply says teach nothing, keeping the lecture\'s count', () => {
    const parsed = parseFragment({ source_pages: { count: 99, not_taught: [{ range: 'slides 4–6', why: 'questions for class' }] } }, 's0');
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const plan = planMerge(c, parsed.fragment);
    expect(plan.totalAccounted).toBe(1);
    const merged = applyMerge(c, plan);
    expect(merged.metadata.source_pages?.count).toBe(6);
    expect(sourceCoverage(merged)?.missing).toEqual([]);
  });

  it('joins an untaught slide of another part, not mistaking it for one already listed', () => {
    const parts = course(
      [{ range: 'Part 1, slides 2–4', items: [card('a', 'Part 2, slides 2–3')] }, { range: 'Part 2, slides 4–5', items: [card('b', 'Part 3, slides 2–4')] }],
      { count: 12, not_taught: [{ range: 'Part 1, slide 1', why: 'title' }] },
    );
    expect(sourceCoverage(parts)?.where).toBe('Part 2, slide 1; Part 3, slide 1');
    const parsed = parseFragment({ source_pages: { count: 12, not_taught: [{ range: 'Part 2, slide 1', why: 'title' }, { range: 'Part 3, slide 1', why: 'title' }] } }, 's0');
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const merged = applyMerge(parts, planMerge(parts, parsed.fragment));
    expect(sourceCoverage(merged)?.gaps).toBe(0);
  });
});
