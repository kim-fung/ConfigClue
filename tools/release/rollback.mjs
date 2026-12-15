import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { candidate, sha256 } from './review.mjs';

const [oldFile, newFile, digest] = process.argv.slice(2);
assert(process.argv.length === 5 && /^[a-f0-9]{64}$/.test(digest),
  'Usage: node tools/release/rollback.mjs <1dea79f.tgz> <candidate.tgz> <trusted-candidate-sha256>');
const old = {
  file: oldFile, version: '0.1.0-alpha.1',
  sha256: 'eb67044bc206c17adb111e81cbf81189b3bc07cad94caa2e6bb646f0ede13030',
};
const next = { file: newFile, version: candidate, sha256: digest };
const base = mkdtempSync(join(realpathSync(tmpdir()), 'agentlens-recovery-'));
const home = join(base, 'home');
const bin = dirname(process.execPath);
const env = {
  HOME: home, USERPROFILE: home, APPDATA: home, LOCALAPPDATA: home, PATH: bin,
  TEMP: base, TMP: base, TMPDIR: base, NO_COLOR: '1',
  ...(process.platform === 'win32' && { SystemRoot: process.env.SystemRoot, ComSpec: process.env.ComSpec }),
  npm_config_userconfig: join(home, '.npmrc'), npm_config_globalconfig: join(home, 'global.npmrc'),
  npm_config_update_notifier: 'false',
};
const npm = process.platform === 'win32' ? join(bin, 'node_modules', 'npm', 'bin', 'npm-cli.js') : join(bin, 'npm');
const active = join(base, 'active');

function probe(slot, version, fail = false) {
  const cli = join(base, slot, 'node_modules', 'agentlens', 'dist', 'cli.js');
  const args = [cli, 'demo', '--format', 'json'];
  if (fail) args.push('--invalid-readiness-probe');
  const result = spawnSync(process.execPath, args, { cwd: base, env, encoding: 'utf8', timeout: 15_000 });
  if (result.error) throw result.error;
  assert.equal(result.status, fail ? 2 : 0, 'Unexpected readiness result');
  if (fail) return false;
  const demo = JSON.parse(result.stdout);
  assert.equal(demo.tool.version, version);
  assert.equal(demo.command, 'demo');
  assert.equal(demo.exitCode, 0);
  return result.stdout;
}

function promote(slot, release, fail = false) {
  const bytes = readFileSync(release.file);
  assert.equal(sha256(bytes), release.sha256, 'Untrusted archive; no installation attempted');
  const cwd = join(base, slot);
  mkdirSync(cwd);
  writeFileSync(join(cwd, 'package.json'), '{"private":true}\n');
  writeFileSync(join(cwd, 'local.tgz'), bytes, { flag: 'wx' });
  execFileSync(process.execPath, [realpathSync(npm), 'install', '--offline', '--ignore-scripts',
    '--no-save', '--no-audit', '--no-fund', '--cache', join(cwd, 'cache'), './local.tgz'],
  { cwd, env, timeout: 60_000, stdio: 'pipe' });
  if (!probe(slot, release.version, fail)) return false;
  const pointer = join(base, 'next');
  writeFileSync(pointer, slot, { flag: 'wx' });
  renameSync(pointer, active);
  return true;
}

function current(version) {
  return probe(readFileSync(active, 'utf8'), version);
}

try {
  mkdirSync(home);
  assert(promote('original', old));
  const before = current(old.version);
  assert.throws(() => promote('wrong-digest', { ...next, sha256: '0'.repeat(64) }), /Untrusted archive/);
  assert.equal(promote('failed-upgrade', next, true), false);
  assert.equal(current(old.version), before, 'Failed upgrade displaced the known-good install');
  assert(promote('upgrade', next));
  current(next.version);
  assert(promote('restored', old));
  assert.equal(current(old.version), before, 'Restored demo differs from known-good output');
  console.log(JSON.stringify({
    old: old.sha256, candidate: digest, badDigestRejected: true, failedProbeExit: 2,
    originalPreserved: true, upgradedTo: next.version, restoredTo: old.version, identicalDemo: true,
  }));
} finally {
  rmSync(base, { recursive: true, force: true, maxRetries: 3 });
}
