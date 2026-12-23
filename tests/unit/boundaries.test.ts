import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

// Proves that the import check really catches violations: it writes small
// files that break the rules into a temporary folder and lints them.
let folder: string;

beforeAll(() => {
  folder = mkdtempSync(path.join(tmpdir(), 'boundaries-'));
});
afterAll(() => {
  rmSync(folder, { recursive: true, force: true });
});

function lint(area: string, code: string): string {
  const directory = path.join(folder, 'src', area);
  mkdirSync(directory, { recursive: true });
  const file = path.join(directory, 'example.ts');
  writeFileSync(file, code);
  const oxlint = path.resolve('node_modules/oxlint/bin/oxlint');
  try {
    // On GitHub the checker would choose a shorter report without our explanations.
    const options = ['--format', 'default', '-c', path.resolve('.oxlintrc.json')];
    execFileSync(process.execPath, [oxlint, ...options, file], {
      encoding: 'utf8',
      stdio: 'pipe',
    });
    return 'clean';
  } catch (error) {
    return String((error as { stdout: string }).stdout);
  }
}

describe('import check', () => {
  for (const area of ['sim', 'game']) {
    for (const target of ['render', 'ui', 'state']) {
      it(`stops ${area} from importing ${target}`, () => {
        const result = lint(area, `import { x } from '../${target}/x.ts';\nexport const y = x;\n`);
        expect(result).toContain('must not depend on the interface');
      });
    }
    it(`stops ${area} from importing packages`, () => {
      const result = lint(area, `import { Vector3 } from 'three';\nexport const y = Vector3;\n`);
      expect(result).toContain('use no packages');
    });
  }

  it('stops sim from using the clock or unseeded randomness', () => {
    expect(lint('sim', 'export const t = Date.now();\n')).toContain('simulation time');
    expect(lint('sim', 'export const r = Math.random();\n')).toContain('seeded generator');
  });

  it('allows game to import sim, and ui to import game', () => {
    expect(lint('game', `import { x } from '../sim/x.ts';\nexport const y = x;\n`)).toBe('clean');
    expect(lint('ui', `import { x } from '../game/x.ts';\nexport const y = x;\n`)).toBe('clean');
  });
});
