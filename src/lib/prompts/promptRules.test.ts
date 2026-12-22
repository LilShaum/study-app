import { describe, it, expect } from 'vitest';
import { generatorSpec } from './generatorSpec';

/**
 * Each rule of the generator prompt has one home (the owner's efficiency ask,
 * 2026-12-20: the prompt had grown by stating 30 rules two to seven times,
 * a sixth of its length, and a fix to one copy left the others saying
 * something else). Each rule is found by a phrase that only its home uses:
 * if a second copy appears, or the home is cut, this fails. Point to a rule
 * from elsewhere ("Quality bar, part 3") rather than restating it.
 */
const RULES: [string, RegExp][] = [
  ['the quote proves the card', /Every card is proved by a quote/],
  ['the order a card is written in', /Write each card in this order/],
  ['the card says no more than its quote', /hold the card\s+against its quote/],
  ['quoting is no reason for fewer cards', /Quoting is\s+cheap and never a reason for fewer cards/],
  ['nothing from outside the source', /Never invent a fact/],
  ['the size follows the plan', /size\s+answers to that plan/],
  ['narration comes on top of the cards', /on top of the cards/],
  ['the map goes into the file', /The map goes into the file/],
  ['handwritten notes reach the file', /What is written beside a slide is the narration itself/],
  ['an idea is the latest one a card relies on', /latest idea, in\s+the plan's order/],
  ['builds_on points back only', /Never a later one/],
  ['key ideas carry a recap', /Key ideas deck shows/],
  ['slide numbers, never PDF pages', /Slide numbers, never PDF pages/],
  ['stacked slides are upper and lower', /upper and the\s+lower/],
  ['compact JSON', /written compact/],
  ['a figure nobody can read is not tested', /A figure you cannot read is not a figure you can test/],
  ['example questions set the style', /Example questions from the student set the style/],
  ['answer keys count from 0', /\*\*0-based\*\*/],
  ['one reason per option', /exactly one entry per option/],
  ['a list of names tests the category', /test the category/],
  ['the questions-first student', /read it here first, or questions/],
  ['every definition is already a question', /never spend an MCQ or flashcard on it/],
  ['every card makes sense alone', /makes sense alone/],
  ['two cards on one fact are kept apart', /Two cards on one fact are kept apart/],
  ['a key idea is asked from different sides', /each from a different side/],
  ['why gives a reason', /because it\s+grows\s+faster/],
  ['parts of one system', /Parts of one system are taught together/],
  ['the easy share', /At most one in four/],
  ['hard questions come from the plan', /built hard, never labelled/],
  ['a hard question is a real join', /cover each quote in turn/],
  ['the course\'s own terms', /The course's own terms, all of them, every time/],
  ['every term searched before output', /take your `terms` list one term at a time/],
  ['ask the subject, not the document', /Ask about the subject, never about the document/],
  ['facts are asked as rules', /asked as a rule/],
  ['nothing a stranger could answer', /Nothing a stranger could answer/],
  ['what is taught versus how it was illustrated', /Illustration is\s+not tested/],
  ['wrong options are false by the source', /never invented, absurd or a trick/],
  ['one question per stem', /One question per stem/],
  ['the length giveaway', /shape of an option give the answer away/],
  ['nor the wording', /Nor the wording/],
  ['every section applies something', /every section needs at least one gradable item/],
  ['an explanation comes before its cards', /Put it in the section before the cards/],
  ['the study tag', /study:<first author> \(<year>\)/],
];

describe('the generator prompt states each rule once', () => {
  const spec = generatorSpec(true);
  for (const [rule, find] of RULES) {
    it(rule, () => {
      expect(spec.match(new RegExp(find.source, 'g'))?.length ?? 0).toBe(1);
    });
  }
});
