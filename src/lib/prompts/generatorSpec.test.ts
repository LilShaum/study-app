import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import type { Course, StudyItem } from '@/schema/course';
import { generatorSpec, GRAPHIC_SPEC, hasStudies, ITEM_TYPES_SPEC, NARRATION_SPEC, QUALITY_BAR_SPEC, specSection } from './generatorSpec';
import { buildNewCoursePrompt } from './buildNewCoursePrompt';
import { buildAddPrompt } from './buildAddPrompt';
import { buildPractisePrompt } from './buildPractisePrompt';
import { buildFixPrompt, planFixes } from './buildFixPrompt';

describe('specSection', () => {
  const doc = ['# Top', 'intro', '## A', 'a body', '### A.1', 'deeper', '## B', 'b body'].join('\n');

  it('keeps deeper headings and stops at the next heading of the same level', () => {
    expect(specSection('## A', doc)).toBe(['## A', 'a body', '### A.1', 'deeper'].join('\n'));
  });

  it('returns nothing, rather than guessing, for a heading that is not there', () => {
    expect(specSection('## Missing', doc)).toBe('');
  });
});

describe('the sections the prompts quote from prompts/generator.md', () => {
  // If a heading in prompts/generator.md is renamed, specSection returns '' and the fix
  // and practise prompts lose their rules without any error. These fail
  // first instead.
  it('carries the item format', () => {
    expect(ITEM_TYPES_SPEC).toMatch(/distractor_rationale/);
    expect(ITEM_TYPES_SPEC).toMatch(/correct_index/);
    expect(ITEM_TYPES_SPEC).toMatch(/"front", "back"/);
  });

  it('carries the rules the app checks for', () => {
    expect(QUALITY_BAR_SPEC).toMatch(/shape of an option give the answer away/i);
    expect(QUALITY_BAR_SPEC).toMatch(/Ask about the subject, never about the document/);
    expect(QUALITY_BAR_SPEC).toMatch(/every section needs at least one gradable item/i);
  });

  it('carries how the app uses each card, so every prompt plans for it', () => {
    // In the Quality bar, so the new, add, more-practice and fix prompts all
    // have it (docs/proposals/content-quality.md).
    expect(QUALITY_BAR_SPEC).toMatch(/How the student meets what you write/);
    expect(QUALITY_BAR_SPEC).toMatch(/read it here first, or questions/);
    expect(QUALITY_BAR_SPEC).toMatch(/Plan each idea before you write it/);
    expect(QUALITY_BAR_SPEC).toMatch(/each from a different side/);
    expect(QUALITY_BAR_SPEC).toMatch(/Never the same sentence twice/);
    expect(QUALITY_BAR_SPEC).toMatch(/No card answers another/);
    expect(QUALITY_BAR_SPEC).toMatch(/Nothing a stranger could answer/);
    expect(QUALITY_BAR_SPEC).toMatch(/What the slide asks students to know/);
    expect(QUALITY_BAR_SPEC).toMatch(/MCQs carry the nuance/);
    expect(QUALITY_BAR_SPEC).toMatch(/Nuance, not trivia/);
    // A taught pathway is content, never trivia (the owner, 2026-10-13).
    expect(QUALITY_BAR_SPEC).toMatch(/A pathway is content, not an example/);
    expect(QUALITY_BAR_SPEC).toMatch(/Taught pathway\. Write these/);
    expect(QUALITY_BAR_SPEC).toMatch(/Parts of one system are taught together/);
    expect(QUALITY_BAR_SPEC).toMatch(/\| \*\*Background\*\* \(`background`\) \|/);
    expect(QUALITY_BAR_SPEC).toMatch(/At most three cards on one term at its first meeting/);
    expect(QUALITY_BAR_SPEC).toMatch(/usually at least one MCQ in four is hard\*\*, never by labelling/);
    expect(QUALITY_BAR_SPEC).toMatch(/cover each quote in turn/);
    // A question that asked two things read as an unrelated answer (the owner, 2026-10-26).
    expect(QUALITY_BAR_SPEC).toMatch(/One question per stem/);
    expect(QUALITY_BAR_SPEC).toMatch(/never only that the source does not say/);
    expect(ITEM_TYPES_SPEC).toMatch(/must not all be in it/);
  });

  it('is quoted verbatim, so the prompts cannot drift from the spec', () => {
    // The markers around rules for one kind of item are not part of the text.
    const spec = fs.readFileSync(path.resolve(__dirname, '../../../prompts/generator.md'), 'utf8').replace(/<!-- (kind:[a-z]+|end kind) -->\r?\n/g, '');
    expect(spec).toContain(QUALITY_BAR_SPEC);
    expect(spec).toContain(ITEM_TYPES_SPEC);
  });
});

const mcq = (id: string, options: string[], correct_index: number, extra: Record<string, unknown> = {}): StudyItem =>
  ({
    id,
    type: 'mcq',
    question: `Question ${id}?`,
    options,
    correct_index,
    explanation: 'because',
    distractor_rationale: options.map((_, i) => (i === correct_index ? '' : 'no')),
    source_excerpt: `excerpt ${id}`,
    ...extra,
  }) as StudyItem;

const course = (items: StudyItem[]): Course =>
  ({ schema_version: '1.0', metadata: { title: 'T' }, sections: [{ id: 's1', title: 'S', items }] }) as Course;

describe('buildPractisePrompt', () => {
  it('hands over the same quality rules as the new-course prompt', () => {
    const prompt = buildPractisePrompt(course([mcq('q1', ['aa', 'bb', 'cc', 'dd'], 0)]));
    expect(prompt).toContain(QUALITY_BAR_SPEC);
    expect(prompt).toContain(ITEM_TYPES_SPEC);
  });

  it('asks for new sides of a key term that only one card asks about', () => {
    const c = {
      schema_version: '1.0',
      metadata: { title: 'T', inventory: { terms: ['Osmosis'], objectives: ['Explain osmosis across a membrane'] } },
      sections: [
        {
          id: 's1',
          title: 'Water',
          items: [
            { id: 'd1', type: 'definition', term: 'Osmosis', definition: 'Water moving down its gradient across a membrane.' },
            { id: 'f1', type: 'flashcard', front: 'What drives osmosis?', back: 'A difference in solute concentration.' },
          ],
        },
      ],
    } as unknown as Course;
    expect(buildPractisePrompt(c)).toMatch(/key terms[^\n]*only one MCQ or flashcard[\s\S]*Osmosis/);
  });

  it('says so when a section has more items than it lists', () => {
    const many = Array.from({ length: 130 }, (_, n) => mcq(`q${n}`, ['aa', 'bb', 'cc', 'dd'], 0));
    expect(buildPractisePrompt(course(many))).toMatch(/and 10 more not listed/);
  });
});

describe('planFixes / buildFixPrompt', () => {
  // A right answer far longer than its three distractors, on enough
  // questions for the course-wide length finding to fire.
  const giveaway = (id: string) =>
    mcq(id, ['a much longer and carefully qualified correct answer', 'short', 'brief', 'terse'], 0);

  it('names each question whose answer gives itself away, so it can be repaired', () => {
    const plan = planFixes(course(Array.from({ length: 30 }, (_, n) => giveaway(`g${n}`))));
    expect(plan.faultyItems.length).toBeGreaterThan(0);
    expect(plan.faultyItems[0].faults).toContain('length-tell');
  });

  it('puts a broken answer key ahead of teaching faults when it has to cap', () => {
    const items = [
      ...Array.from({ length: 30 }, (_, n) => giveaway(`g${n}`)),
      mcq('broken', ['aa', 'bb', 'cc', 'dd'], 9),
    ];
    const plan = planFixes(course(items));
    expect(plan.faultyItems[0].item.id).toBe('broken');
  });

  it('reports the true total when the list is capped, not the capped count', () => {
    const plan = planFixes(course(Array.from({ length: 40 }, (_, n) => giveaway(`g${n}`))));
    expect(plan.totalFaulty).toBe(40);
    expect(plan.faultyItems.length).toBeLessThan(40);
    expect(buildFixPrompt(course(Array.from({ length: 40 }, (_, n) => giveaway(`g${n}`))))).toMatch(
      /most serious of 40/,
    );
  });

  it('holds corrections to the same quality rules as new items', () => {
    expect(buildFixPrompt(course([mcq('broken', ['aa', 'bb', 'cc', 'dd'], 9)]))).toContain(QUALITY_BAR_SPEC);
  });
});

const GENERATOR_RAW = fs.readFileSync(path.resolve(__dirname, '../../../prompts/generator.md'), 'utf8');

describe('generatorSpec: the studies passages, chosen', () => {
  const off = generatorSpec(false);
  const on = generatorSpec(true);

  it('teaches each study in depth only when asked', () => {
    expect(on).toMatch(/One labelled exception: a cited study the slides show but do not explain/);
    expect(on).toMatch(/the question it asked, its method/);
    expect(off).not.toMatch(/One labelled exception/);
    expect(off).not.toMatch(/the question it asked, its method/);
    expect(off).toMatch(/No facts come from outside the source, studies included/);
    expect(off).toMatch(/evidence for\s+the point it supports/);
  });

  it('leaves no markers, and the rest of the spec as it is', () => {
    for (const spec of [on, off]) {
      expect(spec).not.toMatch(/<!--/);
      expect(spec).toContain(QUALITY_BAR_SPEC);
      expect(spec).toContain(ITEM_TYPES_SPEC);
    }
  });

  it('knows a lecture that already teaches studies by its study tags', () => {
    const tagged = course([mcq('q1', ['aa', 'bb', 'cc', 'dd'], 0, { tags: ['study:Hollis et al. (1998)'] })]);
    expect(hasStudies(tagged)).toBe(true);
    expect(hasStudies(course([mcq('q1', ['aa', 'bb', 'cc', 'dd'], 0)]))).toBe(false);
  });

  it('hands the choice to the new-lecture and add-material prompts', () => {
    expect(buildNewCoursePrompt()).not.toMatch(/One labelled exception/);
    expect(buildNewCoursePrompt(undefined, undefined, true)).toMatch(/One labelled exception/);
    const tagged = course([mcq('q1', ['aa', 'bb', 'cc', 'dd'], 0, { tags: ['study:Hollis et al. (1998)'] })]);
    expect(buildAddPrompt(tagged)).toMatch(/One labelled exception/);
    expect(buildAddPrompt(tagged, undefined, false)).not.toMatch(/One labelled exception/);
  });
});

describe('generatorSpec: the narration', () => {
  const off = generatorSpec(false);
  const on = generatorSpec(true);

  it('no longer throws away what the map finds', () => {
    expect(GENERATOR_RAW).not.toMatch(/map is not part of the output/);
    expect(on).toMatch(/The map goes into the file/);
  });

  it('asks for what a section builds to, a figure note and an implied comparison, in one place', () => {
    for (const asked of ['`builds_to`', '`why`', '`purpose`', '`where`', 'An implied comparison']) expect(NARRATION_SPEC).toContain(asked);
    expect(ITEM_TYPES_SPEC).toMatch(/"svg"\?/);
  });

  it('sends every handwritten note to the student', () => {
    expect(on).toMatch(/What is written beside a slide is the narration itself/);
    // Listed in the Pass 2 inventory, which Pass 4 walks: no separate
    // end-of-draft walk (Anthropic: re-checking lists over-verify, trust.md).
    expect(on).toMatch(/Every note written by hand\*\* beside a slide/);
    expect(on).toMatch(/walk the Pass 2 inventory and confirm each entry/);
  });

  it('lets a reason in from outside only labelled, and never under a card, studies or not', () => {
    for (const spec of [on, off]) {
      expect(spec).toMatch(/A tutor also says why: the reason, labelled/);
      expect(spec).toMatch(/No question,\s+flashcard or definition may rest on it/);
    }
  });

  it('keeps one lecture out of the prompt the app hands everyone', () => {
    // Examples in the spec are made up, and from no student's material.
    expect(NARRATION_SPEC).toMatch(/buyer/);
    expect(NARRATION_SPEC).not.toMatch(/retina|ganglion|optic|thalamus/i);
  });
});

describe('generatorSpec: only the ticked kinds’ rules', () => {
  const all = generatorSpec(false);
  const textOnly = generatorSpec(false, ['mcq', 'flashcard', 'terms', 'explain']);

  it('sends the figure, select-all and problem rules only when those kinds are ticked', () => {
    expect(all).toMatch(/\*\*`graphic`\*\* — a figure the lecture/);
    expect(all).toMatch(/\*\*Which to draw\.\*\*/);
    expect(all).toMatch(/\*\*`multi`\*\* — select all/);
    expect(all).toMatch(/\*\*`problem`\*\* — a problem to work out/);
    expect(textOnly).not.toMatch(/\*\*`graphic`\*\* — a figure the lecture/);
    expect(textOnly).not.toMatch(/\*\*Which to draw\.\*\*/);
    expect(textOnly).not.toMatch(/\*\*`multi`\*\* — select all/);
    expect(textOnly).not.toMatch(/\*\*`problem`\*\* — a problem to work out/);
    expect(textOnly.length).toBeLessThan(all.length - 15000);
  });

  it('keeps every rule every kind shares, and leaves no markers', () => {
    for (const spec of [all, textOnly]) {
      expect(spec).not.toMatch(/<!--/);
      expect(spec).toContain(QUALITY_BAR_SPEC);
      expect(spec).toMatch(/First the plan: each section's `ideas`/);
      expect(spec).toMatch(/\*\*An implied comparison\*\*/);
    }
  });

  it('still gives the whole spec to the prompts that quote one part', () => {
    expect(GRAPHIC_SPEC).toMatch(/^\*\*`graphic`\*\*/);
    expect(GRAPHIC_SPEC).not.toMatch(/<!--/);
    expect(ITEM_TYPES_SPEC).not.toMatch(/<!--/);
    expect(NARRATION_SPEC).toMatch(/\*\*Which to draw\.\*\*/);
    expect(NARRATION_SPEC).not.toMatch(/<!--/);
  });

  it('hands the ticks to the new-lecture prompt', () => {
    expect(buildNewCoursePrompt(undefined, undefined, false, ['mcq', 'flashcard'])).not.toMatch(/\*\*Which to draw\.\*\*/);
    expect(buildNewCoursePrompt()).toMatch(/\*\*Which to draw\.\*\*/);
  });
});
