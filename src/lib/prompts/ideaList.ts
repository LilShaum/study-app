import type { Course } from '@/schema/course';

/**
 * The lecture's plan, for a prompt that writes more items into it (Fix, More
 * practice, Add material, Explain more): each section's ideas, so a new card
 * names the idea it serves and lands where that idea is taught
 * (prompts/generator.md, Pass 3). Nothing for a lecture made without a plan.
 */
export function ideaListBlock(course: Course): string {
  const sections = course.sections.filter((s) => s.ideas?.length);
  if (!sections.length) return '';
  const lines = sections.map((s) =>
    [`Section "${s.id}" — ${s.title}`, ...(s.ideas ?? []).map((i) => `  - ${i.id}${i.weight ? ` (${i.weight})` : ''}: ${i.title}`)].join('\n'),
  );
  return `════════ THE LECTURE'S PLAN ════════

Each section's ideas, in the order they are taught. Give every new item an
\`idea\`: the id of the latest idea it relies on, its wrong options included,
and put the item in that idea's section. An idea that is not listed goes in
its section's \`ideas\` first, with a short name of its own and its weight.

${lines.join('\n\n')}

`;
}
