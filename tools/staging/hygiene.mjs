import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { isBuiltin } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = new URL('../../', import.meta.url);
const files = ['package.json', 'package-lock.json', 'tsconfig.json'];
for (const dir of ['src', 'test', 'tests', 'tools', 'schemas', '.github/workflows']) {
  for (const name of readdirSync(new URL(`${dir}/`, root), { recursive: true })) {
    if (/\.(?:ts|[cm]?js|json|ya?ml)$/.test(name)) files.push(`${dir}/${name.replaceAll('\\', '/')}`);
  }
}

const allowed = new Set(['node:crypto', 'node:os', 'node:path', 'node:url', 'node:util']);
for (const file of files.sort()) {
  const path = fileURLToPath(new URL(file, root));
  const text = new TextDecoder('utf-8', { fatal: true }).decode(readFileSync(path)).replaceAll('\r\n', '\n');
  if (!text.endsWith('\n') || /[\t\r]| +$/m.test(text)) {
    throw new Error(`${file}: use spaces, a final newline and no trailing whitespace`);
  }
  if (file.endsWith('.json')) JSON.parse(text);
  if (/\.[cm]?js$/.test(file)) execFileSync(process.execPath, ['--check', path]);
  if (!file.startsWith('src/') || !file.endsWith('.ts')) continue;
  // Early review signal only; installed acceptance also guards runtime I/O.
  for (const [, name] of text.matchAll(/\b(?:from|import)\s*["']([^"']+)["']/g)) {
    if (isBuiltin(name) && !allowed.has(name) && !(file === 'src/fs.ts' && name === 'node:fs')) {
      throw new Error(`${file}: review new builtin dependency ${name}; keep discovery in SafeFS`);
    }
  }
  if (/\b(?:import|require|eval|fetch)\s*\(/.test(text)) {
    throw new Error(`${file}: unexpected dynamic load, evaluation or fetch`);
  }
}
console.log(`Checked formatting, JS syntax, JSON and scanner import boundaries in ${files.length} files.`);
