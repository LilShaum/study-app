import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

// The feature map in docs/EXPECTATIONS.md: each entry's Map line names where
// the feature lives and what guards it. A map that points at a file since
// moved or deleted sends the next session to the wrong place, so every path
// in it must exist.
const ROOT = path.resolve(__dirname, '../../..');
const doc = fs.readFileSync(path.join(ROOT, 'docs/EXPECTATIONS.md'), 'utf8');
const maps = doc.split('\n').filter((l) => l.startsWith('> **Map.**'));

describe('the feature map', () => {
  it('has a Map line on the features', () => {
    expect(maps.length).toBeGreaterThanOrEqual(20);
  });

  it('points only at paths that exist', () => {
    const paths = maps.flatMap((l) => [...l.matchAll(/`([^`]+)`/g)].map((m) => m[1]));
    expect(paths.length).toBeGreaterThan(50);
    expect(paths.filter((p) => !fs.existsSync(path.join(ROOT, p)))).toEqual([]);
  });
});
