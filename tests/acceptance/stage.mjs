import { spawnSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync,
  rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runCases } from './cases.mjs';

const guard = fileURLToPath(new URL('./guard.cjs', import.meta.url));
const windows = process.platform === 'win32';
const nodeDir = dirname(process.execPath);
const args = process.argv.slice(2);
const offline = args[0] === '--file';
const [source, checksum, ...flags] = offline ? args.slice(1) : args;
const selfCheck = !offline && source === '--self-check';
const maxBytes = 64 * 1024 * 1024;
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

// Do not echo assertion operands or CLI output, even on a failed privacy check.
class Failure extends Error {}
function check(ok, reason) {
  if (!ok) throw new Failure(reason);
}
function reason(err) {
  return err instanceof Failure ? err.message : `${err.name} (${err.code ?? 'unexpected result'})`;
}

function verified(bytes, expected) {
  check(sha256(bytes) === expected.toLowerCase(), 'SHA-256 mismatch; not installing');
  return bytes;
}

function localArchive(path, expected) {
  check(!/^[\\/]{2}/.test(path) && /\.tgz$/i.test(path), 'expected a local .tgz file');
  const info = lstatSync(path);
  check(info.isFile() && info.size <= maxBytes, 'expected a regular local archive up to 64 MiB');
  return verified(readFileSync(path), expected);
}

async function download(url, expected) {
  const parsed = new URL(url);
  check(['http:', 'https:'].includes(parsed.protocol) &&
    ['127.0.0.1', '[::1]', 'localhost'].includes(parsed.hostname) &&
    !parsed.username && !parsed.password, 'only loopback staging links are allowed');
  const response = await fetch(parsed, { redirect: 'error', signal: AbortSignal.timeout(30_000) });
  check(response.status === 200, `download returned HTTP ${response.status}`);
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.length;
    check(size <= maxBytes, 'staging archive exceeds 64 MiB');
    chunks.push(chunk);
  }
  return verified(Buffer.concat(chunks), expected);
}

function sandbox(base) {
  const home = join(base, 'home');
  const install = join(base, 'install');
  const temp = join(base, 'temp');
  const archive = join(base, 'configclue.tgz');
  const marker = `QA_PRIVATE_${randomUUID().replaceAll('-', '')}`;
  for (const dir of [home, install, temp]) mkdirSync(dir);
  const env = {
    PATH: nodeDir, HOME: home, USERPROFILE: home, XDG_CONFIG_HOME: join(home, '.config'),
    TMP: temp, TEMP: temp, TMPDIR: temp, LANG: 'C.UTF-8', TZ: 'UTC',
    APPDATA: join(home, 'Roaming'), LOCALAPPDATA: join(home, 'Local'),
    ...(windows && { SystemRoot: process.env.SystemRoot, ComSpec: process.env.ComSpec }),
  };
  const npmCli = [join(nodeDir, 'node_modules', 'npm', 'bin', 'npm-cli.js'),
    join(nodeDir, '..', 'lib', 'node_modules', 'npm', 'bin', 'npm-cli.js'),
    ...(!windows ? [join(nodeDir, 'npm')] : [])].find((path) => existsSync(path));
  check(npmCli, 'npm CLI not found beside Node');
  const npmEnv = {
    ...env, npm_config_cache: join(temp, 'npm-cache'), npm_config_userconfig: join(home, '.npmrc'),
    PATH: windows ? `${nodeDir};${join(process.env.SystemRoot, 'System32')}` : `${nodeDir}:/usr/bin:/bin`,
    npm_config_globalconfig: join(home, 'global.npmrc'), npm_config_offline: 'true',
    npm_config_ignore_scripts: 'true', npm_config_update_notifier: 'false',
    npm_config_audit: 'false', npm_config_fund: 'false',
  };
  function npm(args, cwd = install) {
    const result = spawnSync(process.execPath, [realpathSync(npmCli), ...args], {
      cwd, env: npmEnv, timeout: 60_000, windowsHide: true, encoding: 'utf8',
    });
    const code = result.error?.code ?? result.stderr?.match(/npm (?:error|ERR!) code (\w+)/i)?.[1];
    check(result.status === 0, `offline npm ${args[0]} failed (${code ?? result.status})`);
    return result.stdout;
  }

  function privateOutput(data) {
    const text = data.toString().replaceAll('\\\\', '\\').replaceAll('/', '\\').toLowerCase();
    check(!text.includes('agentlens'), 'unexpected historical name in current output');
    for (const value of [marker, base, process.env.USERPROFILE, process.env.HOME]) {
      if (value && value.length > 3) {
        check(!text.includes(value.replaceAll('/', '\\').toLowerCase()), 'AC07 private marker or path in output');
      }
    }
  }

  function guarded(root, args, { forbidden = [], columns = 80, changeOnOpen, readOnly = false } = {}) {
    const result = spawnSync(process.execPath, [
      '--permission', `--allow-fs-read=${base}`, ...(readOnly ? [] : [`--allow-fs-write=${base}`]),
      `--allow-fs-read=${guard}`, '--require', guard, ...args,
    ], {
      env: { ...env, COLUMNS: String(columns), CONFIGCLUE_QA_VALUE: marker,
        CONFIGCLUE_QA_GUARD: JSON.stringify({ root, forbidden, changeOnOpen }) },
      cwd: root, encoding: 'utf8', timeout: 30_000, maxBuffer: 16 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'pipe', 'pipe'], windowsHide: true,
    });
    check(!result.error, `CLI could not finish (${result.error?.code})`);
    const events = result.output[3].trim().split('\n');
    check(events[0] === 'ready' && /^reads:\d+$/.test(events.at(-1)), 'guard did not complete');
    const changes = events.filter((e) => e === 'fixture-changed').length;
    check(changes === (changeOnOpen ? 1 : 0), 'file change probe did not run exactly once');
    return { ...result, violations: events.slice(1, -1).filter((e) => e !== 'fixture-changed'),
      reads: Number(events.at(-1).slice(6)) };
  }

  const modules = join(install, 'node_modules');
  const shim = join(modules, '.bin', windows ? 'configclue.cmd' : 'configclue');
  function installCli() {
    writeFileSync(join(install, 'package.json'), '{"name":"qa-consumer","private":true}');
    npm(['install', '--no-package-lock', archive]);
    const deps = JSON.parse(readFileSync(join(install, 'package.json'))).dependencies;
    check(Object.keys(deps).length === 1, 'expected one installed CLI');
    const name = Object.keys(deps)[0];
    check(name === (selfCheck ? 'qa-sentinel' : 'configclue'), 'unexpected installed package name');
    const pkg = join(modules, name);
    const manifest = JSON.parse(readFileSync(join(pkg, 'package.json')));
    const bin = manifest.bin?.configclue;
    check(bin && Object.keys(manifest.bin).length === 1 && existsSync(shim),
      'expected only the configclue executable and npm shim');
    if (!selfCheck) {
      check(manifest.name === name && manifest.version === '0.2.0-rc.2' && manifest.private === true &&
        manifest.license === 'Apache-2.0' && bin.replace(/^\.\//, '') === 'dist/cli.js',
      'expected private Apache-2.0 configclue@0.2.0-rc.2');
    }
    const entry = realpathSync(resolve(pkg, bin));
    const rel = relative(realpathSync(pkg), entry);
    check(!isAbsolute(rel) && !rel.startsWith(`..${sep}`) && lstatSync(entry).isFile(),
      'installed CLI entry is not a regular package file');
    function run(root, args, options) {
      const result = guarded(root, [entry, ...args], options);
      privateOutput(result.stdout);
      privateOutput(result.stderr);
      check(!result.violations.length, `guard observed ${result.violations[0]}`);
      check(!/[\x1b\r\b]/.test((result.stdout + result.stderr).replaceAll('\r\n', '\n')),
        'ANSI or terminal controls on redirected streams');
      check([0, 1, 2].includes(result.status), `unexpected exit ${result.status}`);
      return result;
    }
    function uninstall() {
      npm(['uninstall', '--no-package-lock', name]);
      const shims = ['', '.cmd', '.ps1'].map((ext) => join(modules, '.bin', `configclue${ext}`));
      check(!existsSync(pkg) && !shims.some(existsSync), 'package or shim survived uninstall');
    }
    function installedDemo() {
      const text = npm(['exec', '--offline', '--', 'configclue', 'demo', '--format', 'json']);
      privateOutput(text);
      return JSON.parse(text);
    }
    return { run, uninstall, manifest, pkg, installedDemo };
  }
  return { base, home, archive, marker, npm, guarded, privateOutput, installCli };
}

function preflight(ctx) {
  // This tiny disposable package only tests the harness, never a product build.
  const fixture = join(ctx.base, 'fixture');
  mkdirSync(fixture);
  writeFileSync(join(fixture, 'package.json'), JSON.stringify({
    name: 'qa-sentinel', version: '0.0.0', bin: { configclue: 'sentinel.cjs' },
  }));
  writeFileSync(join(fixture, 'sentinel.cjs'), `#!/usr/bin/env node
console.log(process.env.HOME === process.env.USERPROFILE && process.cwd() === process.env.HOME);
`);
  ctx.npm(['pack', '--silent'], fixture);
  const file = join(fixture, 'qa-sentinel-0.0.0.tgz');
  const digest = sha256(readFileSync(file));
  function mustReject(probe, message) {
    try {
      probe();
    } catch (err) {
      if (err instanceof Failure && err.message.includes(message)) return;
      throw err;
    }
    throw new Failure(`negative control failed: ${message}`);
  }
  mustReject(() => localArchive(file, '0'.repeat(64)), 'SHA-256 mismatch');
  mustReject(() => ctx.privateOutput(JSON.stringify({ value: ctx.marker })), 'AC07');
  writeFileSync(ctx.archive, localArchive(file, digest));
  const cli = ctx.installCli();
  const probe = cli.run(ctx.home, []);
  check(probe.status === 0 && probe.stdout.trim() === 'true', 'synthetic home check failed');
  const guarded = ctx.guarded(fixture, ['--input-type=module', '-e', `
    import { spawn } from 'node:child_process';
    import { readFile } from 'node:fs/promises';
    for (const probe of [() => spawn(''), () => fetch('invalid:'), () => readFile('package.json')]) {
      try { await probe(); } catch (e) { if (!e.message.startsWith('QA blocked')) throw e; }
    }
  `], { forbidden: [join(fixture, 'package.json')] });
  check(guarded.status === 0 && guarded.violations.join() === 'subprocess,network,forbidden-read',
    'guard self-check failed');
  const target = join(fixture, 'changing.txt');
  writeFileSync(target, 'test');
  const changed = ctx.guarded(fixture, ['-e', `
    const fs = require('node:fs');
    const size = fs.lstatSync('changing.txt').size;
    const fd = fs.openSync('changing.txt', 'r');
    if (fs.fstatSync(fd).size === size) process.exitCode = 1;
    fs.closeSync(fd);
  `], { changeOnOpen: target });
  check(changed.status === 0 && !changed.violations.length, 'file change control failed');
  cli.uninstall();
  console.log('Harness self-check only: checksum, privacy, isolated install, guards and uninstall OK. No product tested.');
}

async function main() {
  const browser = args.includes('--browser');
  check(selfCheck ? args.length === 1 || (args.length === 2 && browser)
    : source && checksum && flags.every((f) => ['--links', '--rc', '--browser'].includes(f)),
  'usage: stage.mjs --self-check [--browser] | (<loopback-url> | --file <file.tgz>) <sha256> [--links] [--rc] [--browser]');
  if (!selfCheck) check(/^[a-f0-9]{64}$/i.test(checksum), 'expected a SHA-256 digest from the staging owner');
  const base = mkdtempSync(join(tmpdir(), 'configclue-qa-'));
  try {
    const ctx = sandbox(base);
    if (selfCheck) {
      preflight(ctx);
      if (browser) await (await import('./browser.mjs')).browserControl(ctx.base, check);
      return;
    }
    const bytes = offline ? localArchive(source, checksum) : await download(source, checksum);
    writeFileSync(ctx.archive, bytes, { flag: 'wx' });
    if (offline) console.log('RISK AC12/17 local artifact only; HTTP staging access not verified');
    console.log(`${offline ? 'Local archive' : 'AC12/17 HTTP 200'}, ${bytes.length} bytes, SHA-256 ${sha256(bytes)}`);
    const cli = ctx.installCli();
    console.log(`AC11 installed on ${process.platform}/${process.arch}, Node ${process.version}`);
    let before;
    try {
      await runCases({ ...ctx, ...cli, check, reason, links: flags.includes('--links'), browser });
      before = cli.run(ctx.home, ['demo', '--format', 'json']);
    } finally {
      cli.uninstall();
      console.log('AC17 offline uninstall removed installed package and command shim');
    }
    const restored = sandbox(mkdtempSync(join(base, 'restore-')));
    writeFileSync(restored.archive, localArchive(ctx.archive, checksum), { flag: 'wx' });
    const second = restored.installCli();
    try {
      const after = second.run(restored.home, ['demo', '--format', 'json']);
      check(before.status === 0 && after.status === 0 && JSON.parse(after.stdout).command === 'demo' &&
        before.stdout === after.stdout, 'AC17 clean reinstallation did not reproduce demo JSON');
    } finally {
      second.uninstall();
    }
    console.log('AC17 reverified digest, restored from empty slot, reproduced demo JSON, removed second install');
  } finally {
    rmSync(base, { recursive: true, force: true, maxRetries: 3 });
  }
}

main().catch((err) => {
  console.error(`STOP ${reason(err)}`);
  process.exitCode = 1;
});
