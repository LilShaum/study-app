import { describe, it, expect } from 'vitest';
import { ESLint } from 'eslint';

// The repo's own lint rules (eslint.config.js), run on snippets so a rule
// that stops catching anything fails here, not silently in CI.
const lint = async (code: string) => {
  const eslint = new ESLint();
  const [r] = await eslint.lintText(code, { filePath: 'src/__lint_probe__.ts' });
  return r.messages.map((m) => m.ruleId ?? m.message);
};

describe('a lint skip must say why', () => {
  it('fails a bare skip', async () => {
    expect(await lint('// eslint-disable-next-line no-console\nconsole.log(1);\n')).toContain('local/disable-needs-reason');
  });

  it('passes a skip with its reason', async () => {
    expect(await lint('// eslint-disable-next-line no-debugger -- probe: the reason is given\ndebugger;\n')).not.toContain('local/disable-needs-reason');
  });

  it('fails a skip that no longer skips anything', async () => {
    const ids = await lint('// eslint-disable-next-line no-debugger -- probe: nothing to skip here\nexport const x = 1;\n');
    expect(ids.some((m) => /Unused eslint-disable directive/.test(String(m)))).toBe(true);
  });
});
