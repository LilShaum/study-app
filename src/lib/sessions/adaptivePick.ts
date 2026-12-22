import type { ItemResult } from '@/store/progress';
import { isDueFor, missedThisSitting, retrievability } from '../scheduling/memory';
import { answerPoints } from '../grading/answerPoints';
import { cardSeconds } from '../scheduling/today';
import { phaseOfItem } from './learnSteps';
import type { SessionItem } from './buildSessionItems';

/**
 * The adaptive quiz's engine (docs/proposals/adaptive-score.md). A quiz on
 * any part of any lecture, studied or not: it never teaches first, and the
 * why and the passage come after each answer.
 *
 * After every answer, every card gets ONE score, and the best is asked:
 *
 *     how much more the student is likely to know if this is asked now
 *       x how much it matters
 *       x how well it fits here (not the idea or slide just asked, not one lecture on and on)
 *       x how far the student turned its lecture up or down (TUNE)
 *       / the time it takes
 *
 * The first part comes from two running estimates, both moved by each answer:
 *
 * - KNOWN: the chance the student has it for good. For a card never asked,
 *   judged from its neighbours: its idea first, then the ideas it is linked
 *   to, its section, then everything (`judge`). For one asked, from how it
 *   went: right or wrong, sure or not, quick or slow, and how likely a guess
 *   was. Right on a topic going badly is more likely luck, so it is checked.
 * - FRESH: how much of a right answer now would only be the answer just
 *   seen. It fades with the minutes that pass, at a rate each card earns
 *   (longer after every right answer, longer when quick and sure) and each
 *   student sets (`pace`: returns answered right stretch every gap, returns
 *   missed shrink them).
 *
 * So nothing here says "four questions later" or "one in four". A miss comes
 * back when asking it would teach something again, which is sooner for a
 * student who keeps losing them and later for one who does not; a weak
 * topic's cards score higher until it stops being weak.
 *
 * It replaced a ladder of rules, each with its own fixed count, that twelve
 * changes had grown one complaint at a time. On the owner's nutrition final
 * (2026-12-22) a lecture he was weak in drew 17% of the new cards against 13%
 * for one he was not, and the plan's key ideas were reached later than by
 * chance. The numbers below are modelling choices, not findings; they were
 * set on one simulated student and checked on others (sim/FINDINGS.md).
 */

/* ---- what an answer says ---- */

/** Chance of a right answer without knowing: picked from options, or produced. */
const guessOf = (item: SessionItem): number => {
  if (item.type === 'mcq') return 1 / Math.max(2, item.options?.length ?? 4);
  if (item.type === 'multi') return 0.12;
  return 0.05;
};
/** A right answer marked unsure is this likely to come from someone who does not know it. */
const UNSURE_GUESS = 0.6;
/** Chance the why shown after an answer sticks: from here at nothing known around it, up by STICKS_MORE at everything. */
const STICKS = 0.35;
const STICKS_MORE = 0.3;
/** Missed and put right by a retry minutes later: this much as likely to be known as one right first time. */
const PUT_RIGHT = 0.85;
/** How far a topic known well brings back what has faded in it. */
const RELEARNS = 0.35;
/** Wrong and sure of it is a misconception: this much less likely to be put right by reading the why once. */
const SURE_AND_WRONG = 0.85;
/** What a right answer brought back from memory adds, of what was missing. */
const RETRIEVAL = 0.6;

/* ---- how long before a card is worth asking again ---- */

/** Minutes for an answer just seen to fade by about two thirds, after a miss. */
const FRESH_MIN = 3;
/** ...times this after a right answer, sure, at the first try. */
const FRESH_RIGHT = 6;
/** ...times this after a right answer marked unsure. */
const FRESH_UNSURE = 2.2;
/** Each right return stretches the card's own gap by this. */
const FRESH_GROWTH = 2.8;
/** How far one return moves the student's own pace, and how far it may go. */
const PACE_STEP = 0.35;
const PACE_MIN = 0.45;
const PACE_MAX = 2.5;
/** A question not timed (an older sitting) counts as this long. */
const UNTIMED_SECS = 35;
/** Even a card tapped through takes this long once its answer is read. */
const QUICKEST_SECS = 12;
/** Longer than this on one card is time away from it. */
const AWAY_SECS = 180;

/* ---- what matters ---- */

/** The plan's own weights (schema/course Idea): a key idea is worth more than an aside. */
const WORTH = { key: 1.6, supporting: 1, background: 0.6, scene: 0.35 } as const;
/** A miss not yet put right twice is worth finishing. */
const UNFINISHED = 1.35;
/** What an idea passes on to the ideas it builds on, so a quiz heads for the key ones by way of what they need. */
const PASSED_DOWN = 0.7;
/** After a miss, the ideas under it count this much more, until one question on each. */
const UNDER_A_MISS = 3;

/* ---- how it fits here ---- */

/** Never one of the last few asked: with nothing between, a re-ask is the answer just seen. */
const NOT_THE_LAST = 3;
/** New cards wait, where others are left, until this many questions have passed since one from their slide. */
export const SLIDE_SPACING = 6;
/** The same idea within the last few questions: not barred, but it has to be worth much more. */
const SAME_IDEA_WITHIN = 4;
const SAME_IDEA = 0.35;
/**
 * How far a section's score, or a kind of card's, drops as it fills the last MIX_WINDOW questions past its fair share.
 * Mixed practice holds better than a run of one topic, and a weak lecture is
 * not the only one on the exam: it leads, it does not take over.
 */
const MIX = 0.85;
const MIX_WINDOW = 10;
/** ...and how far it rises when it had none of them: a part whose first answers happened to go well is not forgotten. */
const LEFT_BEHIND = 0.4;
/**
 * The student's own say (store/quizTune): a lecture or section turned up or
 * down. It scales the score and the fair share alike, so the mixing above
 * does not undo it, and everything still adapts inside it: a part turned up
 * but known soon gives way, and one turned down still asks its best cards.
 * Every part turned the same way is every part left alone.
 */
export type Tune = 'off' | 'less' | 'normal' | 'more';
export const TUNES: readonly Tune[] = ['off', 'less', 'normal', 'more'];
const TUNE: Record<Tune, number> = { off: 0, less: 0.65, normal: 1, more: 1.6 };
/** A section hardly asked about yet is worth a look: that is how a weak one is found. */
const UNTRIED = 0.6;
/** A card missed this many times in one sitting is left for a later day, as in Learn (store/session AGAIN_MAX). */
const MISSES_PER_SITTING = 3;
/** With no new card left and nothing above this, everything is known as well as this sitting can make it: go round again, oldest first. */
const NOTHING_TO_GAIN = 0.012;
/** Among cards scoring within this share of the best, chance decides, so no two sittings run alike. */
const NEAR_BEST = 0.9;

/** A card the quiz may ask: its identity in the sitting, the card, and its record before the sitting. */
export interface Candidate {
  key: string;
  item: SessionItem;
  record?: ItemResult;
  /** The exam it counts toward, as a time, or null. */
  examAt: number | null;
}

/** A question already put this sitting, in order: its answer, or null while it is on screen. */
export interface Asked {
  key: string;
  got: boolean | null;
  /** Marked Not sure, right or wrong. */
  unsure: boolean;
  /** Answered without a doubt where the card asks (multiple choice). Absent for I don't know, and where it does not ask. */
  sure?: boolean;
  /** Seconds from the card appearing to the answer. */
  secs?: number;
}

/** Where a card stands, as the bar shows it. */
export type Standing = 'new' | 'shaky' | 'solid';

/** What is believed about one card now. */
interface Belief {
  /** Chance it is known for good. */
  known: number;
  /** When its answer was last seen, on the sitting's own clock, and the minutes that sight takes to fade. */
  at: number;
  fade: number;
  asks: number;
  misses: number;
  /** Right answers since the last miss, counting only ones with a gap before them. */
  streak: number;
  everMissed: boolean;
  lastGot: boolean;
  lastUnsure: boolean;
  /** Its only answer was right: how likely that was without knowing it. Read again as the topic goes well or badly. */
  luck?: number;
}

/** The answers so far, read once: what is believed about each card asked, and about its topic. */
interface Reading {
  beliefs: Map<string, Belief>;
  /** Minutes into the sitting. */
  clock: number;
  judge: Judge;
}

/**
 * Whether a miss can be asked again minutes later. A problem's whole
 * solution was just shown, and a written answer of several points would be
 * a list memorised on the spot (as Learn's re-ask, store/session requeue):
 * those wait for a later day.
 */
function retestable(item: SessionItem): boolean {
  if (item.type === 'problem') return false;
  if (item.type === 'flashcard' && (answerPoints(item)?.points.length ?? 0) >= 2) return false;
  return true;
}

/** Its latest answer was wrong (as store/progress isMissed, kept here so the engine needs no store). */
function isMissed(r: ItemResult | undefined): boolean {
  if (!r || r.got + r.missed === 0) return false;
  return r.lastGot != null ? !r.lastGot : r.missed > r.got;
}

const answeredBefore = (c: Candidate) => !!c.record && c.record.got + c.record.missed > 0;
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

/* ------------------- judging what was never asked ------------------- */

const DIFFICULTY_SHIFT: Record<string, number> = { easy: 0.8, medium: 0, hard: -0.8 };
const logit = (p: number) => Math.log(p / (1 - p));
const squash = (x: number) => 1 / (1 + Math.exp(-x));

/** A running average that starts from what is believed one level up. */
class Tally {
  sum = 0;
  n = 0;
  add(y: number, weight = 1) {
    this.sum += y * weight;
    this.n += weight;
  }
  from(prior: number, trust: number) {
    return (this.sum + prior * trust) / (this.n + trust);
  }
}

/** How often a card coming back is right, before this student has shown otherwise. */
const HOLDS = 0.7;

/** With nothing answered yet: neither strong nor weak. */
const START = 0.55;

/**
 * How likely a card never asked is known, from the cards around it. Each
 * level leans on the one above until it has evidence of its own: everything,
 * then its section, then its idea and the ideas linked to it.
 */
class Judge {
  private all = new Tally();
  private sections = new Map<string, Tally>();
  /** Cards coming back, by section: did what the why taught hold? */
  private returns = new Map<string, Tally>();
  private ideas = new Map<string, Tally>();
  /** Ideas linked to each idea: what it builds on, and what builds on it. */
  private linked = new Map<string, Set<string>>();

  constructor(cands: readonly Candidate[]) {
    for (const c of cands) {
      const idea = ideaKeyOf(c);
      for (const n of c.item._needs ?? []) {
        const under = ideaKey(c, n);
        this.link(idea, under);
        this.link(under, idea);
      }
    }
  }
  private link(a: string, b: string) {
    this.linked.set(a, (this.linked.get(a) ?? new Set()).add(b));
  }
  private at(map: Map<string, Tally>, key: string) {
    let t = map.get(key);
    if (!t) map.set(key, (t = new Tally()));
    return t;
  }
  /** One card's evidence: 1 known, 0 not. A hard card known says more than an easy one, and the other way for a miss. */
  learn(c: Candidate, y: number, weight = 1) {
    const d = DIFFICULTY_SHIFT[difficultyOf(c.item)] ?? 0;
    const says = weight * (y > 0.5 ? 1 - d * 0.3 : 1 + d * 0.3);
    this.all.add(y, says);
    this.at(this.sections, sectionOf(c)).add(y, says);
    this.at(this.ideas, ideaKeyOf(c)).add(y, says);
  }
  returned(c: Candidate, held: boolean) {
    this.at(this.returns, sectionOf(c)).add(held ? 1 : 0);
  }
  /**
   * How likely the why just shown is to stick, by how much is known around
   * it and by whether it has been sticking in this section. Where it keeps
   * not sticking, asking again is worth little: that section wants Learn.
   */
  sticks(c: Candidate) {
    const holding = this.returns.get(sectionOf(c))?.from(HOLDS, 3) ?? HOLDS;
    return (STICKS + STICKS_MORE * this.idea(c)) * Math.min(1.15, holding / HOLDS);
  }
  overall() {
    return this.all.from(START, 4);
  }
  section(c: Candidate) {
    return this.sections.get(sectionOf(c))?.from(this.overall(), 3) ?? this.overall();
  }
  /** How much is known about how this section is going. */
  tried(c: Candidate) {
    return this.sections.get(sectionOf(c))?.n ?? 0;
  }
  idea(c: Candidate) {
    const near = new Tally();
    for (const other of this.linked.get(ideaKeyOf(c)) ?? []) {
      const t = this.ideas.get(other);
      if (t) near.add(t.sum / t.n, 0.4 * Math.min(2, t.n));
    }
    const around = near.from(this.section(c), 2);
    return this.ideas.get(ideaKeyOf(c))?.from(around, 1.5) ?? around;
  }
  card(c: Candidate) {
    return squash(logit(clamp(this.idea(c), 0.04, 0.96)) + (DIFFICULTY_SHIFT[difficultyOf(c.item)] ?? 0));
  }
}

const difficultyOf = (item: SessionItem) => ('difficulty' in item && typeof item.difficulty === 'string' ? item.difficulty : 'medium');

/* ------------------- reading the answers so far ------------------- */

/** Words a card puts on screen before it is answered: a long question is not a slow answer. */
function wordsOf(item: SessionItem): number {
  const i = item as unknown as { question?: string; front?: string; options?: string[]; target?: { definition?: string } };
  const text = [i.question, i.front, ...(i.options ?? []), i.target?.definition].filter(Boolean).join(' ');
  return text ? text.split(/\s+/).length : 0;
}

/** How slow each timed answer was, against this student's own usual for a card of its length: 1 usual, 2 twice as long. */
function slownessOf(asked: readonly Asked[], byKey: ReadonlyMap<string, Candidate>): (number | null)[] {
  const perWord = asked.map((a) => {
    const item = byKey.get(a.key)?.item;
    if (a.got == null || !item || !a.secs || a.secs > AWAY_SECS) return null;
    return a.secs / (5 + 0.3 * wordsOf(item));
  });
  const seen: number[] = [];
  return perWord.map((x) => {
    if (x == null) return null;
    seen.push(x);
    // Too few answers to know what is usual for them.
    if (seen.length < 6) return null;
    const usual = [...seen].sort((a, b) => a - b)[Math.floor(seen.length / 2)];
    return x / usual;
  });
}

/** How much of an answer now would only be the one just seen. */
const freshness = (b: Belief, clock: number) => Math.exp(-Math.max(0, clock - b.at) / b.fade);

/** What was believed about a card answered before this sitting: the memory model's estimate for the exam, or for now. */
function beliefFromRecord(c: Candidate, now: number, clock: number, judge: Judge): Belief {
  const r = c.record!;
  const at = c.examAt != null && c.examAt > now ? c.examAt : now;
  const missed = isMissed(r);
  // A miss had its answer shown; put right within the hour is a little better.
  // Faded is not gone: what was once known and sits among things still known comes back easily.
  const kept = retrievability(r, at) ?? 0.5;
  const held = missed ? judge.sticks(c) : (kept + (1 - kept) * RELEARNS * judge.idea(c)) * (missedThisSitting(r) ? PUT_RIGHT : 1);
  return {
    known: clamp(held, 0.05, 0.99),
    at: clock - Math.max(0, now - (r.lastSeen ?? 0)) / 60_000,
    fade: missed ? FRESH_MIN : FRESH_MIN * FRESH_RIGHT,
    asks: 0,
    misses: 0,
    streak: 0,
    everMissed: missed,
    lastGot: !missed,
    lastUnsure: false,
  };
}

/** One answer's effect on what is believed about its card. */
function update(was: Belief | null, known: number, a: Asked, item: SessionItem, around: number, sticks: number, slow: number | null, clock: number, pace: number): Belief {
  const next: Belief = was ? { ...was, luck: undefined } : { known, at: clock, fade: FRESH_MIN, asks: 0, misses: 0, streak: 0, everMissed: false, lastGot: false, lastUnsure: false };
  const fresh = was ? freshness(was, clock) : 0;
  next.asks++;
  next.at = clock;
  next.lastGot = !!a.got;
  next.lastUnsure = a.unsure;
  if (!a.got) {
    next.known = sticks * (a.sure ? SURE_AND_WRONG : 1);
    next.fade = FRESH_MIN * pace;
    next.misses++;
    next.streak = 0;
    next.everMissed = true;
    return next;
  }
  // Right: how likely would that be without knowing it? A guess, said to be one, or the answer still fresh.
  const guess = a.unsure ? UNSURE_GUESS : guessOf(item) * (slow != null ? clamp(slow, 0.6, 1.8) : 1);
  const luck = fresh + (1 - fresh) * guess;
  const sureNow = known / (known + (1 - known) * luck);
  next.known = clamp(sureNow + (1 - sureNow) * (was ? (1 - fresh) * RETRIEVAL : sticks), 0.02, 0.99);
  // One marked unsure is left as it is: the student asked for it back.
  if (!was && !a.unsure) next.luck = luck;
  // Quick and sure holds longer; slow or unsure, less.
  const ease = (a.unsure ? 0.5 : 1) * (slow != null ? clamp(1.35 - 0.35 * slow, 0.55, 1.15) : 1);
  if (was) {
    next.fade = was.fade * (1 + (FRESH_GROWTH - 1) * (1 - fresh) * ease + (1 - ease) * -0.2);
    if (!a.unsure) next.streak++;
  } else {
    next.fade = FRESH_MIN * pace * (a.unsure ? FRESH_UNSURE : FRESH_RIGHT * ease) * (0.5 + 0.9 * around);
    next.streak = a.unsure ? 0 : 1;
  }
  return next;
}

function read(cands: readonly Candidate[], asked: readonly Asked[], now: number): Reading {
  const byKey = new Map(cands.map((c) => [c.key, c]));
  const judge = new Judge(cands);
  // What was answered on earlier days, or in Learn an hour ago, already says where the student is weak.
  // A card missed and then put right says the topic was not known when it was met: only its own answer was learned.
  // Counted as known, it made the quiz pass over that topic's unseen cards (the owner, 2026-12-22).
  for (const c of cands) if (answeredBefore(c)) judge.learn(c, isMissed(c.record) ? 0.15 : (0.95 * c.record!.got) / (c.record!.got + c.record!.missed), 0.7);
  const beliefs = new Map<string, Belief>();
  const slow = slownessOf(asked, byKey);
  let clock = 0;
  let pace = 1;
  asked.forEach((a, i) => {
    clock += clamp(a.secs ?? UNTIMED_SECS, QUICKEST_SECS, AWAY_SECS) / 60;
    const c = byKey.get(a.key);
    if (!c || a.got == null) return;
    const around = judge.idea(c);
    const was = beliefs.get(a.key) ?? (answeredBefore(c) ? beliefFromRecord(c, now, clock, judge) : null);
    const known = was?.known ?? judge.card(c);
    // The student's own pace, from cards coming back: did the last gap hold?
    if (was && was.asks > 0) {
      const fresh = freshness(was, clock);
      const expected = known + (1 - known) * (fresh + (1 - fresh) * guessOf(c.item));
      judge.returned(c, a.got);
      pace = clamp(pace * Math.exp(PACE_STEP * ((a.got ? 1 : 0) - expected)), PACE_MIN, PACE_MAX);
    }
    beliefs.set(a.key, update(was, known, a, c.item, around, judge.sticks(c), slow[i], clock, pace));
    // Evidence about the topic: a first answer in full; a return says only what stuck.
    const first = !was || was.asks === 0;
    if (first) judge.learn(c, a.got ? (a.unsure ? 0.5 : 0.95) : 0.05);
    else judge.learn(c, a.got ? 0.85 : 0.05, 0.4);
  });
  // A lone right answer means less once the rest of its topic has gone badly, and more once it has gone well.
  for (const [key, b] of beliefs) {
    if (b.luck == null) continue;
    const c = byKey.get(key)!;
    const around = judge.card(c);
    const sureNow = around / (around + (1 - around) * b.luck);
    b.known = clamp(sureNow + (1 - sureNow) * judge.sticks(c), 0.02, 0.99);
  }
  return { beliefs, clock, judge };
}

/* ------------------- where things stand ------------------- */

/** Where a card stands now: this sitting's answers if it has any, else its record. */
function standing(c: Candidate, b: Belief | undefined, now: number): Standing {
  if (b && b.asks > 0) {
    if (!b.lastGot || b.lastUnsure) return 'shaky';
    // Missed, or a standing mistake from before: put right only when right twice, apart (successive relearning, Rawson & Dunlosky).
    return b.misses > 0 && b.streak < 2 ? 'shaky' : 'solid';
  }
  if (!answeredBefore(c)) return 'new';
  // Missed and put right only by a retry in the same sitting is still to revisit, from the start:
  // it used to count as known and turn on its own three hours later, when its catch-up fell due.
  if (isMissed(c.record) || missedThisSitting(c.record) || isDueFor(c.record, now, c.examAt)) return 'shaky';
  return 'solid';
}

/** How the chosen scope stands: cards not asked yet, shaky (missed, unsure or fading) and solid. */
export function coverage(cands: readonly Candidate[], asked: readonly Asked[], now: number): Record<Standing, number> {
  const { beliefs } = read(cands, asked, now);
  const out: Record<Standing, number> = { new: 0, shaky: 0, solid: 0 };
  for (const c of cands) out[standing(c, beliefs.get(c.key), now)]++;
  return out;
}

/** Why a card is on screen, in the student's words. */
export type Reason = 'new' | 'missed' | 'put right' | 'unsure' | 'fading' | 'checking';

/**
 * Why this card, given what was asked before it. A card that comes back with
 * no word of why looks like a mistake (the owner, 2026-12-22: "shit i got
 * right in the lectures come up").
 */
export function reasonFor(c: Candidate, before: readonly Asked[], now: number): Reason {
  const here = before.filter((a) => a.key === c.key && a.got != null);
  const last = here.at(-1);
  if (last) return !last.got ? 'missed' : last.unsure ? 'unsure' : here.some((a) => !a.got) ? 'put right' : 'checking';
  if (!answeredBefore(c)) return 'new';
  if (isMissed(c.record)) return 'missed';
  if (missedThisSitting(c.record)) return 'put right';
  return isDueFor(c.record, now, c.examAt) ? 'fading' : 'checking';
}

/** One part of the scope, a section or a whole lecture, as the quiz sees it now. */
export interface PartStanding extends Record<Standing, number> {
  courseId: string | undefined;
  /** Null when the part is a whole lecture. */
  sectionId: string | null;
  title: string;
  /** Share of it the student is likely to know, 0 to 1, each card counted by what it is worth. */
  known: number;
  /** Cards in it answered at least once, here or before: with too few, `known` is a guess. */
  answered: number;
}

/** Whether the scope's parts are whole lectures (several chosen) or one lecture's sections. */
const partsAreLectures = (items: readonly SessionItem[]) => new Set(items.map((i) => i._courseId)).size > 1;

/**
 * Every part of the scope, each with how it stands: what the quiz is
 * steering by, for the student to see. Sections of one lecture, or lectures
 * when several were chosen.
 */
export function standingByPart(cands: readonly Candidate[], asked: readonly Asked[], now: number): PartStanding[] {
  const { beliefs, clock, judge } = read(cands, asked, now);
  const several = partsAreLectures(cands.map((c) => c.item));
  const parts = new Map<string, { p: PartStanding; worth: number }>();
  for (const c of cands) {
    const key = several ? (c.item._courseId ?? '') : c.item._sectionId;
    let e = parts.get(key);
    if (!e) {
      const p: PartStanding = {
        courseId: c.item._courseId,
        sectionId: several ? null : c.item._sectionId,
        title: several ? '' : (c.item._sectionTitle ?? ''),
        known: 0,
        answered: 0,
        new: 0,
        shaky: 0,
        solid: 0,
      };
      parts.set(key, (e = { p, worth: 0 }));
    }
    const b = beliefs.get(c.key) ?? (answeredBefore(c) ? beliefFromRecord(c, now, clock, judge) : undefined);
    const w = worthOf(c);
    e.p[standing(c, beliefs.get(c.key), now)]++;
    e.p.known += w * (b?.known ?? judge.card(c));
    e.worth += w;
    if (b) e.p.answered++;
  }
  return [...parts.values()].map(({ p, worth }) => ({ ...p, known: worth ? p.known / worth : 0 }));
}

/* ------------------- the pick ------------------- */

const worthOf = (c: Candidate): number => WORTH[c.item._weight ?? 'supporting'];

/** How much more the student is likely to know after being asked this now. */
function gainOf(known: number, fresh: number, guess: number, sticks: number, asked: boolean): number {
  const right = known + (1 - known) * (fresh + (1 - fresh) * guess);
  const luck = fresh + (1 - fresh) * guess;
  const sureNow = known / (known + (1 - known) * luck);
  const afterRight = sureNow + (1 - sureNow) * (asked ? (1 - fresh) * RETRIEVAL : sticks);
  return Math.max(0, right * afterRight + (1 - right) * sticks - known) * (1 - fresh * 0.9);
}

/**
 * The next question, or null when the scope holds nothing to ask. `rand`
 * is injectable so tests can pin it.
 */
export function pickNext(
  cands: readonly Candidate[],
  asked: readonly Asked[],
  { now, rand = Math.random, tune }: { now: number; rand?: () => number; tune?: (courseId: string | undefined, sectionId: string | null) => Tune },
): Candidate | null {
  if (!cands.length) return null;
  const lectures = partsAreLectures(cands.map((c) => c.item));
  const turned = (c: Candidate) => (tune ? TUNE[tune(c.item._courseId, lectures ? null : c.item._sectionId)] : 1);
  // Off is never asked, unless that would leave nothing; its answers still say what the student knows.
  const kept = cands.filter((c) => turned(c) > 0);
  const pool = kept.length ? kept : cands;
  const byKey = new Map(cands.map((c) => [c.key, c]));
  const { beliefs, clock, judge } = read(cands, asked, now);
  const last = asked.at(-1)?.key;
  const barred = new Set(asked.slice(-Math.min(NOT_THE_LAST, Math.max(1, pool.length - 1))).map((a) => a.key));
  // A skipped card has no answer: not back while its question is still in mind.
  asked.slice(-SLIDE_SPACING * 2).forEach((a) => a.got == null && barred.add(a.key));

  const isNew = (c: Candidate) => !beliefs.has(c.key) && !answeredBefore(c);
  const open = pool.filter((c) => {
    if (barred.has(c.key)) return false;
    const b = beliefs.get(c.key);
    // Hammering one card more than this in a sitting teaches nothing more.
    return !b || (b.misses < MISSES_PER_SITTING && (b.misses === 0 || retestable(c.item)));
  });

  // What may be asked for the first time: an idea's easier cards before it is applied,
  // and what an idea builds on before the idea, where the lecture says so.
  const met = new Set(cands.filter((c) => !isNew(c)).map(ideaKeyOf));
  const present = new Set(pool.map(ideaKeyOf));
  const fresh = open.filter(isNew);
  const easier = new Set(fresh.filter((c) => phaseOfItem(c.item) !== 'apply').map(ideaKeyOf));
  const needsOf = (c: Candidate) => (c.item._needs ?? []).map((n) => ideaKey(c, n)).filter((n) => present.has(n));
  const inTurn = (c: Candidate) =>
    (phaseOfItem(c.item) !== 'apply' || met.has(ideaKeyOf(c)) || !easier.has(ideaKeyOf(c))) && needsOf(c).every((n) => met.has(n));
  let first = fresh.filter(inTurn);
  // A plan that waits on itself: ask anyway.
  if (!first.length) first = fresh;

  const nearSlides = new Set(asked.slice(-SLIDE_SPACING).flatMap((a) => slidesOf(byKey.get(a.key))));
  const spaced = first.filter((c) => !slidesOf(c).some((s) => nearSlides.has(s)));
  if (spaced.length) first = spaced;

  const nearIdeas = new Set(asked.slice(-SAME_IDEA_WITHIN).map((a) => byKey.get(a.key)).filter((c): c is Candidate => !!c).map(ideaKeyOf));
  // Only a nudge toward another idea: with none left to go to, nothing is held back.
  const elsewhere = first.some((c) => !nearIdeas.has(ideaKeyOf(c)));
  const under = ideasUnderMisses(asked, byKey, beliefs);
  const lift = liftOf(pool, isNew, needsOf, judge);

  // Its fair share is the part of the scope it makes up: only past that does it give way.
  const recent = asked.slice(-MIX_WINDOW).map((a) => byKey.get(a.key)).filter((c): c is Candidate => !!c);
  const mixedBy = (group: (c: Candidate) => string) => {
    const sizes = new Map<string, number>();
    let size = 0;
    for (const c of pool) {
      const t = turned(c) || 1;
      sizes.set(group(c), (sizes.get(group(c)) ?? 0) + t);
      size += t;
    }
    const factor = new Map<string, number>();
    for (const [g, n] of sizes) {
      const fair = n / size;
      const share = recent.filter((c) => group(c) === g).length / MIX_WINDOW;
      factor.set(g, share <= fair ? 1 + LEFT_BEHIND * (1 - share / fair) * (recent.length / MIX_WINDOW) : 1 - (MIX * (share - fair)) / Math.max(0.5, 1 - fair));
    }
    return (c: Candidate) => factor.get(group(c))!;
  };
  // Kinds too: a flashcard cannot be guessed, so on gain alone it would crowd out the multiple choice an exam is made of.
  const [bySection, byKind] = [mixedBy(sectionOf), mixedBy((c) => c.item.type)];
  const mixed = (c: Candidate) => bySection(c) * byKind(c);

  const scored: { c: Candidate; score: number }[] = [];
  const pace = (c: Candidate) => Math.sqrt(30 / Math.max(10, cardSeconds(c.item)));
  for (const c of first) {
    const idea = ideaKeyOf(c);
    const gain = gainOf(judge.card(c), 0, guessOf(c.item), judge.sticks(c), false);
    const worth = Math.max(worthOf(c), lift.get(idea) ?? 0) * (under.has(idea) ? UNDER_A_MISS : 1);
    const look = 1 + UNTRIED / (1 + judge.tried(c));
    scored.push({ c, score: gain * worth * look * pace(c) * mixed(c) * (turned(c) || 1) * (elsewhere && nearIdeas.has(idea) && !under.has(idea) ? SAME_IDEA : 1) });
  }
  for (const c of open) {
    if (isNew(c)) continue;
    const b = beliefs.get(c.key) ?? beliefFromRecord(c, now, clock, judge);
    const idea = ideaKeyOf(c);
    const gain = gainOf(b.known, freshness(b, clock), guessOf(c.item), judge.sticks(c), true);
    const unfinished = (b.everMissed && b.streak < 2) || b.lastUnsure ? UNFINISHED : 1;
    scored.push({ c, score: gain * worthOf(c) * unfinished * pace(c) * mixed(c) * (turned(c) || 1) * (under.has(idea) ? UNDER_A_MISS : 1) });
  }

  const best = scored.reduce((m, e) => Math.max(m, e.score), 0);
  if (best > 0 && (first.length || best > NOTHING_TO_GAIN)) {
    const close = scored.filter((e) => e.score >= best * NEAR_BEST);
    return close[Math.min(close.length - 1, Math.floor(rand() * close.length))].c;
  }
  // Nothing left to gain: the card asked longest ago, so the questions keep coming.
  const lastAsked = new Map(asked.map((a, i) => [a.key, i]));
  const rest = pool.filter((c) => c.key !== last && !barred.has(c.key));
  return [...(rest.length ? rest : pool.filter((c) => c.key !== last))].sort((a, b) => (lastAsked.get(a.key) ?? -1) - (lastAsked.get(b.key) ?? -1))[0] ?? pool[0];
}

/**
 * What an idea not met yet is worth to the ideas waiting on it: a key idea
 * three steps up makes the first step worth taking. Without this the quiz
 * reached a plan's key ideas later than chance would, since the key ones
 * are mostly the ones that build on others.
 */
function liftOf(cands: readonly Candidate[], isNew: (c: Candidate) => boolean, needsOf: (c: Candidate) => string[], judge: Judge): Map<string, number> {
  const worth = new Map<string, number>();
  const needs = new Map<string, string[]>();
  for (const c of cands) {
    if (!isNew(c)) continue;
    const idea = ideaKeyOf(c);
    // Worth reaching only as far as it is not known already.
    worth.set(idea, Math.max(worth.get(idea) ?? 0, worthOf(c) * Math.min(1, 2 * (1 - judge.idea(c)))));
    if (!needs.has(idea)) needs.set(idea, needsOf(c));
  }
  for (let step = 0; step < 4; step++) {
    for (const [idea, under] of needs) {
      const down = (worth.get(idea) ?? 0) * PASSED_DOWN;
      for (const n of under) if (worth.has(n) && down > worth.get(n)!) worth.set(n, down);
    }
  }
  return worth;
}

/** The ideas under a recent miss that have not been asked about since, nor been answered right and sure just before it. */
function ideasUnderMisses(asked: readonly Asked[], byKey: ReadonlyMap<string, Candidate>, beliefs: ReadonlyMap<string, Belief>): Set<string> {
  const out = new Set<string>();
  const recent = asked.map((a, at) => ({ ...a, at })).filter((a) => a.got != null).slice(-NOT_THE_LAST - 1);
  for (const miss of recent) {
    const c = byKey.get(miss.key);
    if (miss.got || !c || beliefs.get(c.key)?.lastGot) continue;
    for (const need of (c.item._needs ?? []).slice(0, 2)) {
      const idea = ideaKey(c, need);
      const on = (a: Asked) => ideaKeyOfMaybe(byKey.get(a.key)) === idea;
      if (asked.slice(miss.at + 1).some(on)) continue;
      if (asked.slice(Math.max(0, miss.at - 10), miss.at).some((a) => on(a) && a.got && !a.unsure)) continue;
      out.add(idea);
    }
  }
  return out;
}

/** The slides a card is from, within its lecture; none when the file does not say. "slides 11, 13" and "slides 11-12" both hold slide 11. */
function slidesOf(c: Candidate | undefined): string[] {
  const p = c && 'source_page' in c.item && typeof c.item.source_page === 'string' ? c.item.source_page : '';
  if (!c || !p) return [];
  const where = `${c.item._courseId ?? ''}\u0000`;
  // "Lecture 16, slides 11, 13": the lecture's own number is not a slide.
  const [, before = '', list = ''] = p.match(/^(.*?)(?:slides?|pages?|pp?\.)\s*([\d\s,;&–-]+)/i) ?? [];
  if (!list) return [`${where}${p.trim()}`];
  const out: string[] = [];
  for (const part of list.split(/[,;&]/)) {
    const [a, b] = part.split(/[–-]/).map((x) => parseInt(x, 10));
    if (!Number.isFinite(a)) continue;
    const end = Number.isFinite(b) && b >= a && b - a < 30 ? b : a;
    for (let n = a; n <= end; n++) out.push(`${where}${before.trim().toLowerCase()}|${n}`);
  }
  return out;
}

/** The idea a card serves, within its lecture (buildSessionItems withTeachingOrder), or its section. */
function ideaKeyOf(c: Candidate): string {
  return ideaKey(c, c.item._idea ?? `section:${c.item._sectionId}`);
}
const ideaKeyOfMaybe = (c: Candidate | undefined) => (c ? ideaKeyOf(c) : null);

function ideaKey(c: Candidate, idea: string): string {
  return `${c.item._courseId ?? ''}\u0000${idea}`;
}

function sectionOf(c: Candidate): string {
  return `${c.item._courseId ?? ''}\u0000${c.item._sectionId}`;
}
