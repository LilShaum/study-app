import type { Course } from '@/schema/course';
import type { ItemResult } from '@/store/progress';

/**
 * The tree the first run grows: any lecture, never saved. Its sections have
 * no names and there are no questions: the first run explains what the
 * tree's parts mean in general, not through a made-up topic (the owner,
 * 2026-11-11, 2026-11-25 and 2026-11-26: "a more general explanation of the
 * tree and what its parts represent"; docs/proposals/first-run-general.md).
 * Six sections and this id draw the most balanced tree of the ones tried;
 * the shape comes from the id and the sections' sizes.
 */
export const DEMO_ID = 'arborous:first-run:4';
export const DEMO: Course = {
  schema_version: '1.0',
  metadata: { title: 'A lecture' },
  sections: Array.from({ length: 6 }, (_, s) => ({
    id: `s${s + 1}`,
    title: '',
    items: Array.from({ length: 6 + ((s * 3) % 4) }, (_, i) => ({
      id: `s${s + 1}-q${i + 1}`,
      type: 'mcq',
      question: '',
      options: ['', '', '', ''],
      answer: 0,
    })),
  })),
} as unknown as Course;

export const DAY = 86_400_000;

/** A section studied: every item answered right, last seen `ago` ms before now. */
export function studied(sectionId: string, at: number): Record<string, ItemResult> {
  const section = DEMO.sections.find((s) => s.id === sectionId)!;
  return Object.fromEntries(section.items.map((it) => [it.id, { got: 3, missed: 0, lastSeen: at } as ItemResult]));
}
