import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { candidate, sha256 } from './review.mjs';

const [oldFile, newFile, digest] = process.argv.slice(2);
assert(process.argv.length === 5 && /^[a-f0-9]{64}$/.test(digest),
  'Usage: node tools/release/rollback.mjs <verified-rc1.tgz> <configclue.tgz> <trusted-rc2-sha256>');
const old = {
  file: oldFile, name: 'agentlens', version: '0.2.0-rc.1',
  sha256: 'd99dc4f55df963ea06fd7870f547b611faa4b43ca6c7dc63e03ed53b82030a5f',
};
const next = { file: newFile, name: 'configclue', version: candidate, sha256: digest };
const base = mkdtempSync(join(realpathSync(tmpdir()), 'configclue-recovery-'));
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

function probe(slot, { name, version }, fail = false) {
  const modules = join(base, slot, 'node_modules');
  const pkg = JSON.parse(readFileSync(join(modules, name, 'package.json')));
  assert.equal(pkg.name, name);
  assert.equal(pkg.version, version);
  assert.deepEqual(pkg.bin, { [name]: 'dist/cli.js' });
  assert(existsSync(join(modules, '.bin', process.platform === 'win32' ? `${name}.cmd` : name)));
  assert(!existsSync(join(modules, name === next.name ? old.name : next.name)));
  const cli = join(modules, name, pkg.bin[name]);
  const args = [cli, 'demo', '--format', 'json'];
  if (fail) args.push('--invalid-readiness-probe');
  const result = spawnSync(process.execPath, args, { cwd: base, env, encoding: 'utf8', timeout: 15_000 });
  if (result.error) throw result.error;
  assert.equal(result.status, fail ? 2 : 0, 'Unexpected readiness result');
  if (fail) return false;
  const demo = JSON.parse(result.stdout);
  assert.equal(demo.tool.name, name);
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
  if (!probe(slot, release, fail)) return false;
  const pointer = join(base, 'next');
  writeFileSync(pointer, slot, { flag: 'wx' });
  renameSync(pointer, active);
  return true;
}

function current(release) {
  return probe(readFileSync(active, 'utf8'), release);
}

try {
  mkdirSync(home);
  assert(promote('original', old));
  const before = current(old);
  assert.throws(() => promote('wrong-digest', { ...next, sha256: '0'.repeat(64) }), /Untrusted archive/);
  assert.equal(promote('failed-upgrade', next, true), false);
  assert.equal(current(old), before, 'Failed upgrade displaced the known-good install');
  assert(promote('upgrade', next));
  current(next);
  assert(promote('restored', old));
  assert.equal(current(old), before, 'Restored demo differs from known-good output');
  console.log(JSON.stringify({
    old: old.sha256, candidate: digest, badDigestRejected: true, failedProbeExit: 2,
    originalPreserved: true, upgradedTo: `${next.name}@${next.version}`,
    restoredTo: `${old.name}@${old.version}`, identicalDemo: true,
  }));
} finally {
  rmSync(base, { recursive: true, force: true, maxRetries: 3 });
}
