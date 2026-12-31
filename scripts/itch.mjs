/**
 * Makes the version for itch.io: `npm run itch`, then upload `itch/mission-horizon-itch.zip`.
 * It has no older game in it, and the files that only the older game needs are left out. It stops
 * when something breaks a rule of itch.io: https://itch.io/docs/creators/html5
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const [OUT, ZIP] = ['itch/game', 'mission-horizon-itch.zip'];
/** Only the older game asks for these, and the landing trial for the last two. */
const OLD = [
  'film/',
  'craft.glb',
  'parts.glb',
  'hall.webp',
  'stars.bin',
  'mars/',
  'audio/mars.mp3',
];
const RULES = { files: 1000, all: 500e6, one: 200e6, path: 240 };

rmSync('itch', { recursive: true, force: true });
execFileSync('npx', ['vite', 'build', '--outDir', OUT, '--emptyOutDir'], {
  stdio: 'inherit',
  env: { ...process.env, VITE_ITCH: '1' },
});

const filesIn = (folder) =>
  readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((one) => one.isFile())
    .map((one) => relative(OUT, join(one.parentPath, one.name)));
const code = filesIn(OUT)
  .filter((name) => /\.(js|css|html)$/.test(name))
  .map((name) => readFileSync(join(OUT, name), 'utf8'))
  .join('\n');
for (const name of OLD) {
  const asked = new RegExp(`["'\`/]${name.replaceAll('.', '\\.')}`);
  if (asked.test(code)) throw new Error(`The new game asks for ${name}`);
  rmSync(join(OUT, name), { recursive: true, force: true });
}

const files = filesIn(OUT);
const sizes = files.map((name) => statSync(join(OUT, name)).size);
const all = sizes.reduce((sum, size) => sum + size, 0);
if (!existsSync(join(OUT, 'index.html'))) throw new Error('No index.html');
if (files.length > RULES.files) throw new Error(`${files.length} files`);
if (all > RULES.all || Math.max(...sizes) > RULES.one) throw new Error('Too large');
if (files.some((name) => name.length > RULES.path)) throw new Error('A path is too long');
if (/(src|href)="\//.test(readFileSync(join(OUT, 'index.html'), 'utf8')))
  throw new Error('An address starts at the root');

execFileSync('zip', ['-q', '-r', '-9', `../${ZIP}`, '.'], { cwd: OUT });
const zipped = statSync(join('itch', ZIP)).size;
console.log(
  `itch/${ZIP}: ${files.length} files, ${(all / 1e6).toFixed(0)} MB, zipped ${(zipped / 1e6).toFixed(0)} MB`,
);
