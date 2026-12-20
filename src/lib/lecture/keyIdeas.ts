import type { FlashcardItem, Section } from '@/schema/course';

/**
 * The Key ideas deck: one card for each idea the lecture is about, the
 * owner's "key items" deck (2026-12-07: "front = item, back = all its key
 * traits together", made "regardless of ticks"). The generator writes each
 * key idea's `recap` into the plan (prompts/generator.md, Pass 3), which is
 * always written, so the deck is there whatever kinds the student chose.
 *
 * The cards are made here, when a sitting is built, like the questions the
 * app asks on a figure: the file holds the recap once, in the plan. Each is
 * asked as a written answer (lib/grading/answerPoints): recall what makes the
 * idea up, in writing or in your head, then tick each point you had. Learn
 * never asks one: it teaches the idea's pieces first, and naming them all
 * straight after is the read-then-name the owner rules out (CLAUDE.md, Learn).
 */
const KEY_IDEA_TAG = 'key-idea';

/** The id a key idea's card is stored under: never one the generator writes. */
const keyIdeaId = (ideaId: string) => `${ideaId}~key`;

export const isKeyIdeaCard = (item: { type: string; tags?: readonly string[] }) =>
  item.type === 'flashcard' && !!item.tags?.includes(KEY_IDEA_TAG);

export function keyIdeaCards(section: Pick<Section, 'ideas' | 'items'>): FlashcardItem[] {
  const taken = new Set(section.items.map((i) => i.id));
  return (section.ideas ?? [])
    .filter((idea) => idea.weight === 'key' && idea.recap && !taken.has(keyIdeaId(idea.id)))
    .map((idea) => {
      const points = idea.recap!.points;
      const slides = idea.slides?.trim();
      // "From your notes" quotes the slide: the first card written for the idea carries its passage.
      const quoted = section.items.find((i) => i.idea === idea.id && i.source_excerpt?.trim());
      return {
        id: keyIdeaId(idea.id),
        type: 'flashcard',
        idea: idea.id,
        front: idea.recap!.name,
        // One point is a card to flip; two or more are ticked one by one.
        back: points.length === 1 ? points[0] : points.map((p, k) => `(${k + 1}) ${p}`).join(' '),
        tags: [KEY_IDEA_TAG],
        source_excerpt: quoted?.source_excerpt ?? idea.title,
        ...(quoted?.source_page || slides ? { source_page: quoted?.source_page ?? slides } : {}),
      } as FlashcardItem;
    });
}
