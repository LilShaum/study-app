/**
 * The living documents and what each describes: shared by the keeper's
 * freshness sweep (scripts/freshness.mjs) and the pull request check
 * (scripts/pr-rules.mjs), so a document added here is watched by both.
 */

/**
 * Each living document, and what it describes. `watch` is where a change
 * means the document may be out of date; empty means it is only dated.
 */
export const DOCS = [
  { key: 'goals', doc: ['docs/EXPECTATIONS.md'], watch: ['src/routes', 'src/components', 'src/lib/sessions', 'src/lib/scheduling', 'src/lib/figures', 'src/lib/data/whatsNew.ts'] },
  { key: 'rubric', doc: ['docs/rubric.md', 'src/lib/checks/rubric.ts'], watch: ['prompts/generator.md', 'src/lib/checks', 'src/schema/course.ts'] },
  { key: 'sim', doc: ['sim/baseline.json'], watch: ['src/lib/scheduling', 'src/lib/sessions', 'src/lib/progress', 'src/store/session.ts', 'sim/engine.ts', 'sim/scenarios.ts', 'sim/course.ts', 'sim/student.ts'] },
  { key: 'sim-skill', doc: ['.claude/skills/simulate/SKILL.md'], watch: ['sim'] },
  { key: 'grading-brief', doc: ['docs/archive/prompts/grade-the-app.md'], watch: [] }, // superseded 2026-12-20; a run's own brief is checked before it starts,
  { key: 'vision', doc: ['CLAUDE.md'], watch: ['docs/LESSONS.md', 'docs/REVIEW.md', 'docs/WORKFLOW.md', '.claude/rules'] },
  { key: 'app-vision', doc: ['.claude/rules/app-vision.md'], watch: ['docs/LESSONS.md'] },
  { key: 'handoff', doc: ['docs/HANDOFF.md'], watch: ['CLAUDE.md', 'docs/WORKFLOW.md', '.claude/rules'] },
  { key: 'readme', doc: ['README.md'], watch: ['package.json', 'scripts'] },
  { key: 'ripples', doc: ['docs/RIPPLES.md'], watch: ['src/lib/checks/courseHealth.ts', 'prompts/generator.md', '.claude/skills'] },
  { key: 'lessons', doc: ['docs/LESSONS.md'], watch: [] },
  { key: 'asks', doc: ['docs/ASKS.md'], watch: [] },
  { key: 'feedback', doc: ['docs/FEEDBACK.md'], watch: [] },
];
