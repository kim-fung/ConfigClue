import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs, { linkSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { installedPayload, verifyPayload } from './review.mjs';

function fixture(t) {
  const base = mkdtempSync(join(tmpdir(), 'configclue-parity-'));
  t.after(() => rmSync(base, { recursive: true, force: true }));
  const files = new Map([
    ['node_modules/yaml/bin.mjs', Buffer.from([0, 255, 1, 128])],
    ['LICENSE', Buffer.from('license\r\n')],
    ['dist/cli.js', Buffer.from('cli\n')],
  ]);
  for (const [name, bytes] of files) {
    mkdirSync(dirname(join(base, name)), { recursive: true });
    writeFileSync(join(base, name), bytes);
  }
  return { base, files, paths: [...files.keys()] };
}

test('payload uses portable sorted paths, untouched binary bytes and unambiguous framing', t => {
  const { base, files, paths } = fixture(t);
  const digest = data => createHash('sha256').update(data).digest('hex');
  const expected = digest(JSON.stringify([
    ['LICENSE', digest(files.get('LICENSE'))],
    ['dist/cli.js', digest(files.get('dist/cli.js'))],
    ['node_modules/yaml/bin.mjs', digest(files.get('node_modules/yaml/bin.mjs'))],
  ]));
  verifyPayload(installedPayload(base, paths.toReversed()), expected);
  writeFileSync(join(base, paths[0]), Buffer.from([0, 254, 1, 128]));
  assert.throws(() => verifyPayload(installedPayload(base, paths), expected), /differs/);
  writeFileSync(join(base, paths[0]), files.get(paths[0]));
  writeFileSync(join(base, 'LICENSE'), 'license\n');
  assert.notEqual(installedPayload(base, paths), expected);
});

test('missing, extra, unsafe and duplicate inventory entries fail without echoing paths', t => {
  const { base, paths } = fixture(t);
  assert.throws(() => installedPayload(base, [...paths, 'private-missing']), /Missing installed/);
  assert.throws(() => installedPayload(base, [...paths, paths[0]]), /duplicate/);
  assert.throws(() => installedPayload(base, [...paths, '../outside']), /Invalid package/);
  assert.throws(() => installedPayload(join(base, 'private-missing'), paths), { message: 'Cannot read installed package inventory' });
  writeFileSync(join(base, 'private-extra'), 'not declared');
  assert.throws(() => installedPayload(base, paths), { message: 'Unexpected installed package file' });
});

test('only npm-generated shims for the declared YAML bin are outside the payload', t => {
  const { base, paths } = fixture(t);
  const before = installedPayload(base, paths);
  const dir = join(base, 'node_modules', '.bin');
  mkdirSync(dir);
  if (process.platform === 'win32') {
    for (const suffix of ['', '.cmd', '.ps1']) writeFileSync(join(dir, `yaml${suffix}`), 'shim');
  } else {
    symlinkSync('../yaml/bin.mjs', join(dir, 'yaml'));
  }
  assert.equal(installedPayload(base, paths), before);
  writeFileSync(join(dir, 'other'), 'unexpected');
  assert.throws(() => installedPayload(base, paths), /Unexpected installed/);
});

test('a failed read stops verification without disclosing private filesystem details', t => {
  const { base, paths } = fixture(t);
  const mock = t.mock.method(fs, 'readFileSync', () => { throw new Error('private file details'); });
  syncBuiltinESMExports();
  try {
    assert.throws(() => installedPayload(base, paths), { message: 'Cannot read installed package inventory' });
  } finally {
    mock.mock.restore();
    syncBuiltinESMExports();
  }
});

test('reject non-ordinary files, links and missing or malformed reference digests', t => {
  const { base, paths } = fixture(t);
  const digest = installedPayload(base, paths);
  for (const value of [undefined, '', 'a'.repeat(63), 'g'.repeat(64), digest + '\n', digest.toUpperCase()]) {
    assert.throws(() => verifyPayload(digest, value), /Invalid reference/);
  }
  linkSync(join(base, 'LICENSE'), join(base, 'duplicate'));
  assert.throws(() => installedPayload(base, [...paths, 'duplicate']), /non-regular/);
});
