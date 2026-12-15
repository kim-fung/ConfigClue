import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { copyFileSync, lstatSync, mkdirSync, readdirSync, readFileSync, readlinkSync } from 'node:fs';
import { join } from 'node:path';

export const candidate = '0.2.0-rc.2';
const apacheLicense = 'c71d239df91726fc519c6eb72d318ec65820627232b2f796219e87dcf35d0ab4';
const runtime = {
  'jsonc-parser': ['3.3.1', 'MIT', 'LICENSE.md', 'c3a24c02d678e5f0711623dcf3ab3f243b273c2633f638a1fa8e35fb7c7f8e4d'],
  'smol-toml': ['1.9.1', 'BSD-3-Clause', 'LICENSE', 'fa5659948374d4f555594f47f6da073b40dc503e921aeeece30df4362b3051a5'],
  yaml: ['2.9.1', 'ISC', 'LICENSE', '5bba27375d93e9119f76c1015f7672cf9ad5f70952296e0842fb2243d6376869'],
};
// SHA-256 over the sorted, LF-separated npm pack paths for each reviewed bundle.
const allowedPaths = {
  'jsonc-parser': '8511960ce42fb9d14da3ec4740938414a7aefe29e424df098abb49f5f27b0fc2',
  'smol-toml': '9ae6ebe973a1389e581bda502aec9baf829fc9ac72e543176b7cca8e24003fa6',
  yaml: '4d05638f29e974ceb7e85f7cd4e09ace288a771eb0886d9d58f6feab9faa9e1a',
};

export const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

// npm generates these shims for the bundled YAML executable, not from tar entries.
const yamlShims = new Set(process.platform === 'win32'
  ? ['node_modules/.bin/yaml', 'node_modules/.bin/yaml.cmd', 'node_modules/.bin/yaml.ps1']
  : ['node_modules/.bin/yaml']);

export function installedPayload(base, paths) {
  const expected = new Set(paths);
  assert(expected.size > 0 && expected.size === paths.length, 'Empty or duplicate package manifest');
  const directories = new Set();
  for (const path of expected) {
    const parts = path.split('/');
    assert(parts.every(s => s && s !== '.' && s !== '..' && !/[\\:\0]/.test(s)), 'Invalid package manifest path');
    for (let i = 1; i < parts.length; i++) directories.add(parts.slice(0, i).join('/'));
  }
  const bundledYaml = expected.has('node_modules/yaml/bin.mjs');
  if (bundledYaml) directories.add('node_modules/.bin');
  const files = new Map();
  function walk(dir, prefix) {
    for (const name of readdirSync(dir)) {
      const relative = prefix + name;
      const path = join(dir, name);
      const stat = lstatSync(path);
      if (bundledYaml && !expected.has(relative) && yamlShims.has(relative)) {
        const shim = process.platform === 'win32'
          ? stat.isFile() && stat.nlink === 1
          : stat.isSymbolicLink() && readlinkSync(path) === '../yaml/bin.mjs';
        assert(shim, 'Unexpected YAML shim type or target');
        continue;
      }
      if (stat.isDirectory()) {
        assert(directories.has(relative), 'Unexpected installed package directory');
        walk(path, `${relative}/`);
        continue;
      }
      assert(stat.isFile() && stat.nlink === 1, 'Package contains a link or non-regular entry');
      assert(expected.has(relative), 'Unexpected installed package file');
      files.set(relative, sha256(readFileSync(path)));
    }
  }
  try {
    assert(lstatSync(base).isDirectory(), 'Expected a regular package directory');
    walk(base, '');
  } catch (error) {
    if (error instanceof assert.AssertionError) throw error;
    throw new Error('Cannot read installed package inventory');
  }
  assert.equal(files.size, expected.size, 'Missing installed package file');
  const pairs = [...files.keys()].sort().map(name => [name, files.get(name)]);
  return sha256(JSON.stringify(pairs));
}

export function verifyPayload(actual, expected) {
  assert(typeof expected === 'string' && /^[a-f0-9]{64}$/.test(expected), 'Invalid reference payload SHA-256');
  assert(actual === expected, 'Installed payload SHA-256 differs from reference');
}

export function reviewBundles(paths) {
  for (const [name, digest] of Object.entries(allowedPaths)) {
    const files = paths.filter(path => path.startsWith(`node_modules/${name}/`)).sort();
    assert.equal(sha256(files.join('\n')), digest, `Unreviewed package contents: ${name}`);
  }
}

export function reviewPackage(root, work, pkg, npm) {
  const lock = JSON.parse(readFileSync(join(root, 'package-lock.json')));
  assert.equal(lock.lockfileVersion, 3);
  assert.equal(lock.name, pkg.name);
  assert.equal(lock.version, candidate);
  assert.equal(lock.packages[''].name, pkg.name);
  assert.equal(lock.packages[''].license, pkg.license);
  assert.deepEqual(lock.packages[''].bin, pkg.bin);
  assert.equal(lock.packages[''].version, pkg.version);
  for (const group of ['dependencies', 'devDependencies']) {
    assert.deepEqual(lock.packages[''][group], pkg[group]);
    for (const [name, version] of Object.entries(pkg[group])) {
      assert.match(version, /^\d+\.\d+\.\d+$/);
      assert.equal(lock.packages[`node_modules/${name}`].version, version);
    }
  }
  for (const [name, dep] of Object.entries(lock.packages)) {
    if (!name) continue;
    assert.match(dep.integrity, /^sha512-[A-Za-z0-9+/]{86}==$/, `Missing SHA-512: ${name}`);
  }
  // npm uses the checkout directory name for the CycloneDX root component.
  const inventory = join(work, pkg.name);
  mkdirSync(inventory);
  for (const file of ['package.json', 'package-lock.json']) {
    copyFileSync(join(root, file), join(inventory, file));
  }
  const sbom = JSON.parse(npm(inventory, 'sbom-cache', 'sbom', '--offline', '--package-lock-only',
    '--sbom-format', 'cyclonedx', '--omit=dev'));
  assert.equal(sbom.bomFormat, 'CycloneDX');
  assert.equal(sbom.metadata.component.name, pkg.name);
  assert.equal(sbom.metadata.component.version, pkg.version);
  assert.equal(sbom.metadata.component.purl, `pkg:npm/${pkg.name}@${pkg.version}`);
  assert.equal(sbom.metadata.component.licenses[0].license.id, pkg.license);
  assert.deepEqual(sbom.components.map(c => c.name).sort(), Object.keys(runtime));
  for (const [name, [version, license]] of Object.entries(runtime)) {
    const component = sbom.components.find(c => c.name === name);
    assert.equal(component.version, version);
    assert.equal(component.licenses[0].license.id, license);
    const hash = component.hashes.find(h => h.alg === 'SHA-512');
    assert.equal('sha512-' + Buffer.from(hash.content, 'hex').toString('base64'),
      lock.packages[`node_modules/${name}`].integrity, `SBOM hash mismatch: ${name}`);
    assert.equal(pkg.dependencies[name], version);
  }
  return sbom;
}

export function reviewInstall(slot, pkg, licenseBytes) {
  const base = join(slot, 'node_modules', pkg.name);
  const manifest = JSON.parse(readFileSync(join(base, 'package.json')));
  assert.equal(manifest.name, pkg.name);
  assert.equal(manifest.version, candidate);
  assert.equal(manifest.private, true);
  assert.equal(manifest.license, pkg.license);
  assert.deepEqual(manifest.bin, pkg.bin);
  assert(readFileSync(join(base, 'LICENSE')).equals(licenseBytes), 'Installed project license differs');
  assert.equal(sha256(licenseBytes), apacheLicense, 'Review changes to the Apache-2.0 license text');
  for (const [name, [version, license, notice, digest]] of Object.entries(runtime)) {
    const dir = join(base, 'node_modules', name);
    const installed = JSON.parse(readFileSync(join(dir, 'package.json')));
    assert.equal(installed.version, version);
    assert.equal(installed.license, license);
    assert.equal(sha256(readFileSync(join(dir, notice))), digest, `Review ${name} notice before shipping`);
  }
}
