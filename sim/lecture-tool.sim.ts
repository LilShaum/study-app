/**
 * The lecture tools a thread needs to make and fix a lecture the way a
 * student does, through the app's own code (`.claude/skills/generate-lecture`).
 * Threads kept writing one-off test files for this, and one left a scratch
 * file that went stale in the codemap (2026-12-20). Run with
 *   LT=<tool> npm run lecture-tool
 * and the env each tool names below. Paths are files outside the repo: a
 * lecture is never committed.
 *
 * - LT=prompt NOTES=notes.md OUT=prompt.md [KINDS=mcq,flashcard] [STUDIES=1]
 *     the new-lecture prompt, as the app hands it out
 * - LT=check FILES=a.study.json,b.study.json
 *     the app's lecture check on each file, and the numbers the proof runs compare
 * - LT=fix COURSE=lecture.study.json OUT=fix-prompt.md
 * - LT=figures COURSE=lecture.study.json OUT=figures-prompt.md (the figure pass, as Add material hands it out)
 *     the Fix prompt the app gives for that file
 * - LT=merge COURSE=lecture.study.json REPLY=reply.txt OUT=fixed.study.json
 *     the AI's whole reply to Fix, merged as the app's Apply does
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { parseCourse } from '@/schema/parseCourse';
import { parseFragment } from '@/schema/fragment';
import { analyseCourseHealth } from '@/lib/checks/courseHealth';
import { standInTerms } from '@/lib/checks/courseWords';
import { buildNewCoursePrompt } from '@/lib/prompts/buildNewCoursePrompt';
import { buildFixPrompt } from '@/lib/prompts/buildFixPrompt';
import { buildFiguresPrompt } from '@/lib/prompts/buildFiguresPrompt';
import { applyMerge, planMerge } from '@/lib/prompts/mergeFragment';
import { readReply } from '@/lib/prompts/readReply';
import { ALL_KINDS, type MakeKind } from '@/lib/prompts/makeKinds';
import type { Course } from '@/schema/course';

const env = (k: string) => {
  const v = process.env[k];
  if (!v) throw new Error(`${k} is not set`);
  return v;
};

function load(path: string): Course {
  const r = parseCourse(JSON.parse(readFileSync(path, 'utf8')));
  if (!r.ok) throw new Error(`${path}: ${r.error}`);
  return r.course;
}

/** The numbers a before-and-after run compares (PR 62's table). */
function numbers(c: Course): string {
  const items = c.sections.flatMap((s) => s.items);
  const types: Record<string, number> = {};
  for (const i of items) types[i.type] = (types[i.type] ?? 0) + 1;
  const mcqs = items.filter((i) => i.type === 'mcq');
  const hard = mcqs.filter((i) => i.difficulty === 'hard').length;
  const longest = mcqs.filter((i) => {
    const lens = (i.options ?? []).map((o) => String(o).length);
    return lens.indexOf(Math.max(...lens)) === i.correct_index;
  }).length;
  const ideas = c.sections.flatMap((s) => s.ideas ?? []);
  const key = ideas.filter((i) => i.weight === 'key');
  const explained = new Set(items.filter((i) => i.type === 'explain').map((i) => i.idea));
  return [
    `items ${items.length}: ${Object.entries(types).map(([t, n]) => `${t} ${n}`).join(', ')}`,
    `hard ${hard}/${mcqs.length} mcq; right answer longest ${mcqs.length ? Math.round((100 * longest) / mcqs.length) : 0}%`,
    `ideas ${ideas.length}, key ${key.length} in ${c.sections.length} sections, key with recap ${key.filter((k) => k.recap).length}, key with explain ${key.filter((k) => explained.has(k.id)).length}`,
    `stand-ins: ${standInTerms(c).map((s) => `"${s.standIn}" for "${s.term}" (${s.items.length})`).join('; ') || 'none'}`,
  ].join('\n');
}

it(`lecture tool: ${process.env.LT ?? '(set LT)'}`, () => {
  switch (process.env.LT) {
    case 'prompt': {
      const kinds = process.env.KINDS ? (process.env.KINDS.split(',') as MakeKind[]) : ALL_KINDS;
      writeFileSync(env('OUT'), buildNewCoursePrompt(readFileSync(env('NOTES'), 'utf8'), undefined, process.env.STUDIES === '1', kinds));
      console.log(`wrote ${env('OUT')}`);
      break;
    }
    case 'check':
      for (const path of env('FILES').split(',')) {
        const c = load(path);
        const h = analyseCourseHealth(c);
        console.log([`== ${path}`, numbers(c), ...h.findings.map((f) => `  ${f.severity} ${f.id}${f.items ? ` (${f.items.length})` : ''}: ${f.message}`)].join('\n'));
      }
      break;
    case 'fix':
      writeFileSync(env('OUT'), buildFixPrompt(load(env('COURSE'))));
      console.log(`wrote ${env('OUT')}`);
      break;
    case 'figures':
      writeFileSync(env('OUT'), buildFiguresPrompt(load(env('COURSE'))));
      console.log(`wrote ${env('OUT')}`);
      break;
    case 'merge': {
      const course = load(env('COURSE'));
      const read = readReply(readFileSync(env('REPLY'), 'utf8'));
      if (!read.ok) throw new Error(read.error);
      const parsed = parseFragment(read.json, course.sections[0]?.id ?? 's1');
      if (!parsed.ok) throw new Error(parsed.error);
      const plan = planMerge(course, parsed.fragment, { skipDuplicates: true });
      writeFileSync(env('OUT'), JSON.stringify(applyMerge(course, plan)));
      console.log(`added ${plan.totalAdded}, corrected ${plan.totalCorrected}${read.cut ? ', reply was cut off' : ''}; wrote ${env('OUT')}`);
      break;
    }
    default:
      throw new Error('Set LT to prompt, check, fix or merge (see the top of sim/lecture-tool.sim.ts).');
  }
});
