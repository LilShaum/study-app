/**
 * What's new, as Help shows it: only what a student would notice. How the
 * app teaches, what the prompt makes, a new way to study, a screen that
 * works differently. Not fixes nobody saw, refactors or checks.
 *
 * The owner, 2026-11-10: "really concise and only really things that the
 * user would care about or notice like prompt changes or improvements to
 * the actually teaching system". One plain sentence an item, newest date
 * first; whatsNew.test.ts holds both. A change to the prompt says it is for
 * lectures made from now, since lectures already made keep what they have.
 *
 * Add the line in the commit that ships the change (CLAUDE.md).
 */
export interface Change {
  /** The day it went live, YYYY-MM-DD. */
  date: string;
  items: string[];
}

export const WHATS_NEW: Change[] = [
  {
    date: '2026-12-22',
    items: [
      'The adaptive quiz now adapts: each question is the one likely to teach you the most, so weak lectures and big ideas come up more.',
      'In the adaptive quiz, open Lectures or Sections to see your weakest first, and press − or + to have one come up less or more.',
      'Adaptive quiz: each card says why it is there, and what you missed at first in Learn no longer hides that topic\'s unseen cards.',
      'Leaving a sitting syncs it to your other devices right away, and an answer given while a sync runs is kept.',
      'Practice and quiz setup: lectures fold to one line each and open to pick sections. "Picked up where you left off" closes; the count brings it back.',
    ],
  },
  {
    date: '2026-12-21',
    items: [
      'Home opens on one Start, each exam says what your daily time reaches, and your page shows each class held, all your trees and milestones.',
      'Figures: switching cases keeps the graph\'s scale, inputs sit beside what they act on, and a figure that asks you something holds its answer.',
      'Lectures made from now on are planned first: hard questions join two slides, and a Key ideas deck in Practice recalls each big idea.',
      'The lecture check finds a key idea asked too little, a card on something taught later, everyday words for your slides\' terms, and skipped slides.',
      'Review asks you to tell two look-alike terms apart once you have met both, before you mix them up.',
    ],
  },
  {
    date: '2026-12-20',
    items: [
      'The adaptive quiz carries on after a reload, misses kept, until Stop here; Practice and quiz setup have "only" beside each kind.',
      'Figures: New lecture asks the same chat for its key figures, which move (or later, from Finish this lecture); loops play out; pathways cross sides.',
      'Flashcards on the lecture and Practice pages open the deck again: Got it takes a card out, Missed it sends it to the back.',
      'A right answer grows a few leaves on its branch, and sync and backups now carry every answer you have given.',
      'Tables come back to fill in: the rows your slides stress, dragged in Learn and written later, with why each differs. For lectures made from now.',
    ],
  },
  {
    date: '2026-12-18',
    items: [
      'Practice in order and the adaptive quiz follow the order Learn teaches in; the quiz adds fewer new cards where you are strong, more where you miss.',
      'A lecture with no definitions of its own now has a glossary, from the terms its class\'s other lectures define; mixed practice has one too.',
      'Upload takes several lecture files at once, and arranging on a phone keeps folded classes folded, with Done at the foot of the screen.',
      'Figures: things that travel play step by step; cut or push a part, find where a cycle gets stuck; textbook mechanisms; arrows go round names.',
      'Figures can be drawn after the lecture: the few a lecture builds on most, from your slides, to step through and be asked on.',
    ],
  },
  {
    date: '2026-12-17',
    items: [
      'Learn opens where you left it, not back at the first question you skipped, even after a round of flashcards in between.',
      'Learn no longer skips a step\'s reading when its questions moved to a later step: every term is shown before it is asked about.',
      'Adaptive quiz: questions from the same slide are spread apart instead of coming back to back.',
      'The same question in two of your lectures (a lecture and its review file) is answered once: getting it right in one counts for both.',
      'Answering, syncing and opening a big lecture all stay quick, however many lectures and answers you have.',
    ],
  },
  {
    date: '2026-12-16',
    items: [
      'Lectures now say how much you have studied ("41% studied") on the library, the class page and the lecture itself, not an unlabelled score.',
      'A flashcard you missed and then marked Hard comes back sooner than one you marked Got it.',
      'A figure above a question keeps its title and the notes under it hidden until you answer, since they can give the answer away.',
      'Lectures made from now use your slides\' own terms (sigmoid, not "S curve") and point to slide numbers, not PDF pages.',
    ],
  },
  {
    date: '2026-12-15',
    items: [
      'The quiz follows how you are doing: on a roll it moves on faster; struggling, it asks more of your weak parts.',
      'Adaptive quiz: what you get right comes back at most once in a sitting, 25 or more questions later; unsure then right, not again.',
      'Adaptive quiz: new questions keep coming while you have a few misses open, so you move through the material faster.',
      'Adaptive quiz: a miss you have since got right twice comes back once more, later, not again and again.',
      'Adaptive quiz: a miss is followed by another question from the same slide, so you meet the idea from a new side.',
    ],
  },
  {
    date: '2026-12-14',
    items: [
      'The adaptive quiz, rebuilt: any lecture or class, studied or not, each question picked from how you answer.',
      'In the quiz, misses come back until right twice, what you know gets checked, and you tick the kinds and lectures.',
    ],
  },
  {
    date: '2026-12-13',
    items: [
      'Lectures made from now ask questions in your real test\'s format, and each wrong answer\'s note says what is actually true.',
      'Flashcards made from now ask one clear thing, with no cards on scene-setting slides.',
      'No more questions that ask you to recall one cell of a table.',
      'Hand-made interactive figures, where you send a signal or run a cycle yourself, now work inside Learn and Diagrams.',
    ],
  },
  {
    date: '2026-12-10',
    items: [
      'A cleaner look: one solid button for the next step, other actions as underlined words, flashcards on a soft rounded card, answers that open in place.',
      'One way forward on each card (Skip until you answer, then Next), and no running tally of ticks and crosses at the top.',
      'Flashcards mode is a deck: Got it takes a card out, Hard and Missed it send it to the back until you get it.',
      'Arrange: one list, classes over their lectures; drag a lecture under another class to move it. On a phone, hold one and drag.',
      'The glossary stays closed until you open it, with the card\'s own terms at the top.',
    ],
  },
  {
    date: '2026-12-09',
    items: [
      'Enter checks your answer, and Enter again goes to the next question, so you can study without the mouse.',
      'Pathways come back with names to put back in place; graphs over time, to sketch before the real line is drawn over yours.',
      'A question about a figure now shows the figure, in lectures made from now.',
      'New lectures draw only their most illustrative figures, the ones many ideas rest on; the rest point you to the slide.',
    ],
  },
  {
    date: '2026-12-08',
    items: [
      'In lectures made from now, move a formula\'s inputs and watch its graph change, or drag along a process over time and read it at that moment.',
      'Diagrams come back as questions asked on the figure, in Learn, Review, Practice and the test, and play the case once you answer.',
      'Where a lecture links figures across slides, follow the chain step by step; in a mechanism, push the arrows and each step is checked.',
      'Graphs over time put their lines on one scale, each named with how much it changed; mechanism drawings no longer overlap.',
      'In lectures made from now, a study\'s results chart is redrawn with what it found and means; predict the pattern before the bars appear.',
    ],
  },
  {
    date: '2026-12-01',
    items: [
      'On a computer, the figures on a lecture\'s Diagrams page work where they sit: drag a curve\'s cutoff or tap a pathway without opening it first.',
      'Arrange on the library: drag classes and lectures into your order, rename them, move them between classes, put finished ones away.',
    ],
  },
  {
    date: '2026-11-30',
    items: [
      'A sitting picks up where you were after a reload and keeps its score, and a lecture\'s Continue is no longer lost when you open another.',
      'The AI\'s notes on a new lecture come as one short line with a Read button, not a screenful.',
      'Back from a lecture in a class goes to the class, and a sitting started on a class page or the Library goes back there.',
      'A lecture made from several files opens even when a section lists every file it came from.',
      'Lectures made from now give each wrong "because" answer a reason as believable as the right one.',
    ],
  },
  {
    date: '2026-11-29',
    items: [
      'Diagrams has its own row on a lecture page; its tables sit side by side, and trees and pathways fit a phone without crossing lines.',
      'On a normal or T curve, drag the cut and watch the shaded probability change.',
      'A figure the app can\'t draw now gives its point first, with what the picture shows folded under it.',
      'Diagrams in lectures made from now are drawn by the app: step through a pathway, tap a part, and see each "what if".',
      'Learn puts a question between reading a term and naming it, in sections where it used to ask for the name straight away.',
    ],
  },
  {
    date: '2026-11-27',
    items: [
      'A lecture leads with Today: what it holds, a 10, 15 or 30 minute choice that sizes the sitting, and one Start.',
      'Learn and Today count within the part you are in, like Review 2 of 5, and a section opens on Start reading.',
      'Progress says what needs you first, lists the sections not started, and keeps Review at your thumb.',
      'Clicking a branch opens its section, as its number does, and pointing at a branch’s leaves picks it.',
      'Lectures made from now name each card’s slide, answer notes you marked unsure, and spell out abbreviations.',
    ],
  },
  {
    date: '2026-11-25',
    items: [
      'A new first run: grow a tree by studying its branches, watch a section fade, and pick your daily time.',
      'Opening a lecture, its tree grows and the leaves you have let fade fall. Sweeping a finger over it names a section.',
      'On a phone, Prev and Next sit at the bottom, a swipe turns the page, and Diagrams shows which section you are in.',
      'Settings, at the foot of every page: your name, light or dark, reminders, your account, backups and Help.',
      'New lecture: let the AI choose the kinds of card, or pick Only these. On a computer, a lecture opens as two facing pages.',
    ],
  },
  {
    date: '2026-11-24',
    items: [
      'Adaptive quiz: questions keep coming, picked from what is fading, what you missed and what you have not answered yet.','New lecture can ask the AI to explain more than your slides do: more context where they are thin, labelled as not from your notes.'],
  },
  {
    date: '2026-11-22',
    items: [
      'The library folds each class under its name, its lectures numbered from I, and class codes always read like BIOL 365.',
      'Each section in Learn starts by asking: Read it here first, or Questions first. Change it partway on the step line.',
      'For lectures made from now: up to five options, None or All of the other options, explanations that say why, and the AI\'s notes to you.',
      'Fewer words on the screens: the lines that explained what a button already says are gone.',
      'Options are shuffled every time a question appears; All of the above and None of the above stay last.',
    ],
  },
  {
    date: '2026-11-20',
    items: [
      'Going back with Prev shows a card as you left it, and the pause between steps has Back too.',
      'Enter checks your answer and never skips ahead: use → or Next to move on.',
      'I wasn\'t sure, under the verdict, for a right answer that was a guess: it opens the why.',
      'A wrong answer set aside as not on your exam stops coming back, and the glossary is shut while a question is asked.',
      'For lectures made from now: hard questions join ideas taught apart, and select-all questions can ask which do NOT apply.',
    ],
  },
  {
    date: '2026-11-16',
    items: [
      'On a computer, Glossary beside a sitting opens the lecture\'s terms next to the card, to check a meaning without leaving.',
      'Clearer names on New lecture: Step-by-step examples, and Problem sets (any method to work out, not only math: code, reactions, proofs).',
    ],
  },
  {
    date: '2026-11-11',
    items: [
      'Your own page, at the foot of every page: your days of study as leaves, your streaks and total time, and time by class.',
      'Time on a lecture you remove still counts, under its class.',
    ],
  },
  {
    date: '2026-11-10',
    items: [
      'A lecture opens at the top, with its tree in view.',
      'Share Arborous with a friend: Help has a code to scan with a phone camera.',
      'A phone turned sideways uses its width: a lecture in two columns, and a card on the first screen.',
    ],
  },
  {
    date: '2026-11-07',
    items: [
      'The tree has a new look: fewer, larger leaves with veins, uneven limbs and fallen leaves along the ground.',
      'Touch the tree to number its branches, and sweep across it to bring one section to the front with its name.',
    ],
  },
  {
    date: '2026-11-06',
    items: [
      'Learn gives the teacher’s narration: what each section builds to, the thread through the lecture, and why each figure is there.',
      'A lecture made before this gets the narration with Add explanations on its page, and keeps its progress.',
      'One Start on the library for the whole day, across every lecture.',
      'Progress opens with what is fading, each with its Review.',
      'A lecture’s first screen is for studying; its details fold under About this lecture.',
    ],
  },
  {
    date: '2026-11-05',
    items: [
      'A new kind of question for new lectures, Select all that apply: each statement is marked with why it is true or false.',
    ],
  },
  {
    date: '2026-11-03',
    items: [
      'Flashcards have Got it, Hard and Missed it, and each button says when the card comes back.',
      'After a miss, Why explains the idea behind the question. Tap Not sure before checking to see it when you get one right.',
      'Practice lets you tick the kinds of question and the sections you want, or start a ready-made Flashcards sitting.',
      'The practice test works like a paper one: marked at the end, a timer if you want it, and every question a tap away, with marks to come back to.',
      'For new lectures, questions that need two ideas together, and wrong options that are right but for one detail.',
    ],
  },
  {
    date: '2026-10-29',
    items: [
      'Choose what a lecture gets: tick only flashcards, for example, and the prompt makes only those.',
      'Problems to work out, for math, code and classes like them.',
      'Making a lecture is three short steps.',
    ],
  },
  {
    date: '2026-10-26',
    items: [
      'Learn goes in order in each part: read, then easy questions and flashcards, then harder questions, with written answers last.',
      'Short explanations teach each key idea before its questions, for when you missed the lecture.',
      'I don’t know on every question shows the answer and why, and brings the question back.',
      'Leave Learn partway and it picks up where you were.',
      'A new practice test asks first what you missed on the last one.',
    ],
  },
  {
    date: '2026-10-21',
    items: [
      'Multiple-choice options are shuffled every time you see them.',
      'A wrong pick tells you why it is wrong.',
      'Short and long written answers, where a class’s exam asks for them.',
    ],
  },
];

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

/** "10 November", with the year only when it is not this year's. */
export function changeDate(iso: string, now: Date = new Date()): string {
  const [y, m, d] = iso.split('-').map(Number);
  const day = `${d} ${MONTHS[m - 1]}`;
  return y === now.getFullYear() ? day : `${day} ${y}`;
}
