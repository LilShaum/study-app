/**
 * Reads the reply to the key-figures prompt (buildFiguresPrompt): figures
 * only, new ones into their sections, a redraw under its own id. Shared by
 * the making flow's second reply and Finish this lecture, so both keep the
 * same rule: anything that is not a figure is left out and said so.
 */
import type { Course } from '@/schema/course';
import { parseFragment } from '@/schema/fragment';
import { sortedSections } from '../lecture/sortedSections';
import { plural } from '../ui/plural';
import { planMerge, type MergePlan } from './mergeFragment';
import { cutMessage, readReply } from './readReply';

type FiguresReply = { plan: MergePlan; cut: string | null; note?: string; redrawn: number; added: number } | { error: string };

export function readFiguresReply(course: Course, pasted: string, skipDuplicates = true): FiguresReply {
  const read = readReply(pasted);
  if (!read.ok) return { error: read.error };
  const parsed = parseFragment(read.json, sortedSections(course)[0]?.id ?? 'added');
  if (!parsed.ok) return { error: parsed.error };
  const sections = (parsed.fragment.sections ?? []).map((sec) => ({ ...sec, items: sec.items.filter((i) => i.type === 'graphic') }));
  const corrections = (parsed.fragment.corrections ?? []).filter((i) => i.type === 'graphic');
  const added = sections.reduce((n, sec) => n + sec.items.length, 0);
  const kept = added + corrections.length;
  const all = (parsed.fragment.sections ?? []).reduce((n, sec) => n + sec.items.length, 0) + (parsed.fragment.corrections?.length ?? 0);
  if (!kept) return { error: 'The reply has no figures in it (items of type "graphic"). Copy the prompt again into the chat that wrote this lecture, where your slides are.' };
  return {
    plan: planMerge(course, { sections: sections.filter((sec) => sec.items.length), ...(corrections.length ? { corrections } : {}) }, { skipDuplicates }),
    cut: read.cut ? cutMessage(read.cut) : null,
    note: all > kept ? `Left out ${plural(all - kept, 'item')} that ${all - kept === 1 ? 'is not a figure' : 'are not figures'}.` : undefined,
    redrawn: corrections.length,
    added,
  };
}

/**
 * Whether the lecture still waits for its key figures: made in New lecture
 * with figures (`figures_waiting`) and the second reply never brought back.
 * The lecture check says so. A lecture made before the second reply existed
 * never waits: its student may no longer have the chat.
 */
export function keyFiguresPending(course: Course, kinds: readonly string[]): boolean {
  return !!course.metadata.figures_waiting && keyFiguresOffered(course, kinds);
}

/**
 * Whether Finish this lecture offers the key figures: a lecture with figures
 * whose key figures have not come back, older ones included.
 */
export function keyFiguresOffered(course: Course, kinds: readonly string[]): boolean {
  return kinds.includes('graphic') && !course.metadata.figures_drawn && course.sections.some((s) => s.items.length > 0);
}

/** The lecture as it is once its key figures are in: stamped, so nothing offers them again. */
export function markFiguresDrawn(course: Course, now = new Date()): Course {
  const { figures_waiting: _waiting, ...metadata } = course.metadata;
  return { ...course, metadata: { ...metadata, figures_drawn: now.toISOString().slice(0, 10) } };
}

/** What the toast says once a key-figures reply is in, wherever it came back. */
export const figuresAddedSay = (n: number, title: string) => `${n === 1 ? '1 figure now moves' : `${n} figures now move`} in “${title}”.`;
