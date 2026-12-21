import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';

/**
 * A lint skip must say why (`// eslint-disable-next-line rule -- reason`).
 * A bare skip hides a real fault as easily as a false alarm, and the next
 * session cannot tell which it was, so it keeps the skip and copies it
 * (2026-12-21: rules that kept being broken became checks, after Lauren
 * Tan's "All Code Is Slop": change the tooling, not the instructions).
 */
const local = {
  rules: {
    'disable-needs-reason': {
      meta: { type: 'suggestion', messages: { bare: 'Say why this lint rule is skipped: add " -- <reason>" to the comment.' } },
      create(context) {
        return {
          Program() {
            for (const c of context.sourceCode.getAllComments()) {
              const text = c.value.trim();
              if (!/^eslint-disable(-next-line|-line)?\b/.test(text)) continue;
              const reason = text.split(/\s--\s/)[1];
              // Eight characters at least: "-- ok" or "-- fine" is not a reason.
              if (!reason || reason.trim().length < 8) context.report({ loc: c.loc, messageId: 'bare' });
            }
          },
        };
      },
    },
  },
};

export default tseslint.config(
  { ignores: ['dist', 'dev-dist', 'node_modules', 'coverage'] },

  // A skip that no longer skips anything is an error, so the list only shrinks.
  { linterOptions: { reportUnusedDisableDirectives: 'error' } },

  // Application + test sources.
  {
    files: ['**/*.{ts,tsx}'],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    languageOptions: {
      ecmaVersion: 2022,
      globals: { ...globals.browser, ...globals.es2022 },
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
      local,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,

      'local/disable-needs-reason': 'error',

      // Fast Refresh only works when a module exports components and nothing
      // else. Constant exports (TYPE_LABELS, MODES, …) are fine and common
      // here, so allow them rather than splitting files to satisfy the rule.
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],

      // The codebase uses a leading underscore for deliberately-unused
      // bindings and for store internals (_hydrateFromLegacy), so honour that
      // convention instead of flagging them.
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none' },
      ],
    },
  },

  // The service worker runs in a worker scope, not the browser window.
  {
    files: ['src/sw.ts'],
    languageOptions: { globals: { ...globals.serviceworker } },
  },

  // Config files run in Node.
  {
    files: ['*.config.{ts,js}', 'vitest.config.ts', 'vite.config.ts'],
    languageOptions: { globals: { ...globals.node } },
  },
);
