import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import {
  existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync,
  realpathSync, rmSync, writeFileSync,
} from 'node:fs';
import { cpus, release, tmpdir, totalmem } from 'node:os';
import { basename, delimiter, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { benchmark } from './benchmark.mjs';
import { loadBundle, sha256 } from './serve.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const mode = process.argv[2];
assert(process.argv.length <= 3 && [undefined, '--bench', '--stage'].includes(mode),
  'Usage: node tools/staging/check.mjs [--bench | --stage]');
const pkg = JSON.parse(readFileSync(join(root, 'package.json')));
assert.equal(pkg.name, 'agentlens');
assert.equal(pkg.private, true);
assert.equal(pkg.bin.agentlens, 'dist/cli.js');
assert(existsSync(join(root, pkg.bin.agentlens)), 'Run npm ci and npm run build first');
const dependencies = ['jsonc-parser', 'smol-toml', 'yaml'];
assert.deepEqual(Object.keys(pkg.dependencies).sort(), dependencies);
assert(Object.values(pkg.dependencies).every(version => /^\d+\.\d+\.\d+$/.test(version)));

const windows = process.platform === 'win32';
const nodeDir = dirname(process.execPath);
const temp = realpathSync(tmpdir());
const work = mkdtempSync(join(temp, 'agentlens-check-'));
const slot = join(work, 'slot');
const home = join(work, 'home');
const fixture = join(work, 'project');
const bin = join('..', 'slot', 'node_modules', '.bin', windows ? 'agentlens.cmd' : 'agentlens');
const env = {
  HOME: home, USERPROFILE: home, TMPDIR: work, TEMP: work, TMP: work,
  APPDATA: join(home, 'Roaming'), LOCALAPPDATA: join(home, 'Local'),
  NO_COLOR: '1', LANG: 'en_US.UTF-8',
  PATH: [nodeDir, ...(windows ? [join(process.env.SystemRoot, 'System32')] : ['/usr/bin', '/bin'])].join(delimiter),
  ...(windows && { SystemRoot: process.env.SystemRoot, ComSpec: process.env.ComSpec, PATHEXT: '.EXE;.CMD' }),
};

function execute(cwd, exe, args, vars, expected = 0) {
  const start = performance.now();
  const result = spawnSync(exe, args, {
    cwd, env: { ...env, ...vars }, encoding: 'utf8', timeout: 60_000, maxBuffer: 16 * 1024 ** 2,
  });
  const ms = performance.now() - start;
  if (result.error) throw result.error;
  assert.equal(result.status, expected,
    `${basename(exe)} ${args.slice(0, 4).map(arg => basename(arg)).join(' ')} exited ${result.status ?? result.signal}`);
  return { stdout: result.stdout, stderr: result.stderr, ms };
}

function npm(cwd, cache, ...args) {
  const launcher = process.env.npm_execpath ?? join(nodeDir, 'node_modules', 'npm', 'bin', 'npm-cli.js');
  const exe = windows ? process.execPath : join(nodeDir, 'npm');
  return execute(cwd, exe, windows ? [launcher, ...args] : args, {
    npm_config_cache: join(work, cache), npm_config_offline: 'true', npm_config_ignore_scripts: 'true',
    npm_config_userconfig: join(home, '.npmrc'), npm_config_globalconfig: join(home, 'global.npmrc'),
    npm_config_audit: 'false', npm_config_fund: 'false', npm_config_update_notifier: 'false',
    npm_config_package_lock: 'false',
  }).stdout;
}

function run(cwd, args, expected = 0, vars = {}) {
  // Only fixed arguments from this harness go through the Windows npm shim.
  const result = windows
    ? execute(cwd, env.ComSpec, ['/d', '/c', bin, ...args], vars, expected)
    : execute(cwd, bin, args, vars, expected);
  for (const text of [result.stdout, result.stderr]) {
    const normalized = text.replaceAll('\\\\', '\\').replaceAll('/', '\\').toLowerCase();
    for (const value of [basename(work), 'SYNTHETIC_PRIVATE_MARKER', process.env.HOME, process.env.USERPROFILE]) {
      if (value?.length > 3) assert(!normalized.includes(value.replaceAll('/', '\\').toLowerCase()), 'Private input leaked');
    }
    assert(!text.includes('\x1b'), 'Unexpected terminal escapes in redirected output');
  }
  return result;
}

function snapshot(dir) {
  return sha256(JSON.stringify(readdirSync(dir, { recursive: true }).sort().map(name => {
    const path = join(dir, name);
    const stat = lstatSync(path);
    assert(stat.isDirectory() || stat.isFile());
    return [name, stat.mtimeMs, stat.mode, stat.isFile() && sha256(readFileSync(path))];
  })));
}

function pack() {
  const [info] = JSON.parse(npm(root, 'pack-cache', 'pack', '--json', '--pack-destination', work));
  assert.equal(info.filename, `agentlens-${pkg.version}.tgz`);
  assert.deepEqual(info.bundled.sort(), dependencies);
  const required = new Set([
    'package.json', 'README.md', 'SECURITY.md', 'dist/cli.js', 'schemas/policy-v1.json', 'schemas/report-v1.json',
    'demo/.claude/settings.json', 'demo/.claude/settings.local.json', 'demo/.codex/config.toml',
    'demo/.claude/skills/outline/SKILL.md', 'demo/.agents/skills/check/SKILL.md',
    'demo/.mcp.json', 'demo/AGENTS.md', 'demo/CLAUDE.md', 'demo/guide.md',
  ]);
  const paths = info.files.map(file => file.path);
  for (const path of required) assert(paths.includes(path), `Package missing ${path}`);
  for (const path of paths) {
    const js = /^dist\/([\w-]+)\.js$/.exec(path);
    assert(required.has(path) ||
      (js && existsSync(join(root, 'src', js[1] + '.ts'))) ||
      dependencies.some(name => path.startsWith(`node_modules/${name}/`)), `Unexpected package entry: ${path}`);
  }
  return join(work, info.filename);
}

function exercise() {
  const startRevision = mode === '--stage' ? revision() : undefined;
  const archive = pack();
  const hash = sha256(readFileSync(archive));
  const npmVersion = npm(work, 'version-cache', '--version').trim();
  const install = cache => {
    assert.equal(sha256(readFileSync(archive)), hash, 'Pinned package digest mismatch');
    mkdirSync(slot);
    writeFileSync(join(slot, 'package.json'), '{"private":true}\n');
    npm(slot, cache, 'install', '--no-save', archive);
    assert(existsSync(join(fixture, bin)), 'Missing installed executable');
  };
  mkdirSync(join(fixture, '.claude'), { recursive: true });
  mkdirSync(join(fixture, '.codex'));
  writeFileSync(join(fixture, '.claude', 'settings.json'), '{"model":"sonnet"}\n');
  writeFileSync(join(fixture, '.claude', 'settings.local.json'), '{"model":"opus"}\n');
  writeFileSync(join(fixture, '.codex', 'config.toml'), 'model = "gpt-5"\n');
  writeFileSync(join(fixture, 'CLAUDE.md'), 'Synthetic project. SYNTHETIC_PRIVATE_MARKER\n');
  writeFileSync(join(fixture, 'AGENTS.md'), 'Use the synthetic fixtures only.\n');
  const before = snapshot(fixture);
  install('first-cache');
  const commands = [
    ['explain', 'setting:model', '--agent', 'claude'],
    ['compare', '--agents', 'claude,codex'],
    ['audit', '.'], ['rules', 'AL1001'], ['demo'],
  ];
  const reports = new Map();
  const transcript = [];
  for (const args of commands) {
    const [command] = args;
    const { stdout } = run(fixture, [...args, '--format', 'json']);
    const report = JSON.parse(stdout);
    assert.equal(report.schemaVersion, '1.0');
    assert.equal(report.command, command);
    assert.equal(report.tool.version, pkg.version);
    assert.equal(report.exitCode, 0);
    if (command === 'rules') assert(report.rules.some(rule => rule.id === 'AL1001'));
    else assert(report.sources.some(s => s.state === 'read'));
    if (command === 'explain') {
      const model = report.entries.find(e => e.agent === 'claude' && e.key === 'model');
      assert(model.contributions.some(c => c.status === 'selected' && c.value === 'opus'));
      assert(model.contributions.some(c => c.status === 'shadowed' && c.value === 'sonnet'));
    }
    if (command === 'compare') assert.deepEqual(report.scenario.agents, ['claude', 'codex']);
    if (['audit', 'explain', 'compare'].includes(command)) reports.set(`${command}.json`, stdout);
    const text = run(fixture, args).stdout;
    assert(text.trim());
    transcript.push(`agentlens ${args.join(' ')}\n\n${text}`);
  }
  const invalid = join(work, 'invalid');
  mkdirSync(join(invalid, '.claude'), { recursive: true });
  writeFileSync(join(invalid, '.claude', 'settings.json'), '{"model":}\n');
  const invalidBefore = snapshot(invalid);
  const failure = JSON.parse(run(invalid, ['audit', '.', '--format', 'json'], 1).stdout);
  assert(failure.findings.some(f => f.id === 'AL1001'));
  assert.equal(failure.coverage.status, 'partial');
  run(invalid, ['audit', '.', '--strict-coverage'], 2);
  assert.equal(snapshot(invalid), invalidBefore);

  npm(slot, 'first-cache', 'uninstall', '--no-save', 'agentlens');
  assert(!existsSync(join(slot, 'node_modules', 'agentlens')));
  for (const suffix of ['', '.ps1', '.cmd']) {
    assert(!lstatSync(join(slot, 'node_modules', '.bin', `agentlens${suffix}`), { throwIfNoEntry: false }));
  }
  rmSync(slot, { recursive: true });
  assert(!existsSync(slot));
  install('recovery-cache');
  assert.equal(run(fixture, ['audit', '.', '--format', 'json']).stdout, reports.get('audit.json'));
  assert(run(fixture, ['audit', '--cwd', '.']).stdout.trim());
  assert.equal(run(fixture, ['explain', 'setting:model', '--agent', 'claude', '--format', 'json']).stdout,
    reports.get('explain.json'), 'Restored package did not reproduce the original explanation');
  assert.equal(snapshot(fixture), before, 'Synthetic inputs changed');
  const load = mode && benchmark(work, run, snapshot);
  const evidence = {
    name: pkg.name, version: pkg.version, sha256: hash, builtAt: new Date().toISOString(),
    revision: startRevision && startRevision !== revision() ? null : startRevision,
    platform: process.platform, osRelease: release(), architecture: process.arch, node: process.version, npmVersion,
    cpu: cpus()[0].model, logicalCpus: cpus().length, memoryGiB: Math.round(totalmem() / 1024 ** 3),
    commands: commands.map(args => args.join(' ')), formats: ['text', 'json'],
    malformed: { id: 'AL1001', exit: 1, strictExit: 2 }, inputsUnchanged: true,
    rollback: 'Uninstalled, verified package and shims removed, deleted isolated slot, rechecked digest, installed offline in a new slot and reproduced audit and explain JSON.',
    load,
  };
  if (mode === '--stage') {
    const dir = mkdtempSync(join(temp, 'agentlens-stage-'));
    reports.set('transcript.txt', transcript.join('\n\n'));
    reports.set('evidence.json', JSON.stringify(evidence, null, 2) + '\n');
    const bytes = readFileSync(archive);
    assert.equal(sha256(bytes), hash, 'Archive changed after verification');
    reports.set('agentlens.tgz', bytes);
    for (const [name, data] of reports) writeFileSync(join(dir, name), data, { flag: 'wx' });
    const { digest } = loadBundle(basename(dir));
    console.log(`node tools/staging/serve.mjs ${basename(dir)} ${digest}`);
  }
  console.log(JSON.stringify(evidence, null, 2));
  if (load?.some(result => !result.pass)) process.exitCode = 1;
}

function revision() {
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
  return git('status', '--porcelain', '--untracked-files=normal') ? null : git('rev-parse', 'HEAD');
}

try {
  mkdirSync(home);
  exercise();
} finally {
  rmSync(work, { recursive: true, force: true, maxRetries: 3 });
}
