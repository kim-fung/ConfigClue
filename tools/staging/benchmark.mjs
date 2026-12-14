import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const repetitions = 20;
const quantile = (values, p) => values.toSorted((a, b) => a - b)[Math.ceil(values.length * p) - 1];

export function benchmark(work, run, snapshot) {
  // A preload reads the CLI process's high-water mark, not the parent's or the shell's.
  writeFileSync(join(work, 'peak.cjs'), `
    const fs = require('node:fs');
    process.on('exit', () => fs.writeSync(2, 'peakKiB=' + process.resourceUsage().maxRSS));
  `);
  const results = [];
  for (const count of [100, 1000]) {
    const root = join(work, `load-${count}`);
    const bytes = count === 100 ? 1024 ** 2 : count * 1024;
    for (let i = 0; i < count; i++) {
      const name = `bench-${String(i).padStart(4, '0')}`;
      const dir = join(root, '.agents', 'skills', name);
      mkdirSync(dir, { recursive: true });
      const size = Math.floor(bytes / count) + Number(i < bytes % count);
      const text = `---\nname: ${name}\ndescription: Synthetic task ${i}\n---\n`;
      writeFileSync(join(dir, 'SKILL.md'), text.padEnd(size - 1, 'x') + '\n');
    }
    const before = snapshot(root);
    const samples = [];
    for (let i = 0; i < repetitions; i++) {
      const { stdout, stderr, ms } = run(root, ['audit', '.', '--format', 'json'], 0, {
        NODE_OPTIONS: '--require=../peak.cjs',
      });
      const { sources, findings, exitCode } = JSON.parse(stdout);
      assert.equal(exitCode, 0);
      assert.equal(sources.length, count);
      assert.equal(new Set(sources.map(s => s.path)).size, count);
      assert(sources.every(s => s.kind === 'skill' && s.agent === 'codex' && s.state === 'read'));
      assert.equal(sources.reduce((sum, s) => sum + s.bytes, 0), bytes);
      assert(!findings.some(f => f.id === 'AL1004'), 'Truncated corpus');
      assert.match(stderr, /^peakKiB=[1-9]\d*$/);
      samples.push({ ms, peakKiB: Number(stderr.split('=')[1]) });
    }
    assert.equal(snapshot(root), before, 'Benchmark tree changed');
    const times = samples.map(s => s.ms);
    const p50ms = quantile(times, 0.5);
    const p95ms = quantile(times, 0.95);
    const peakMiB = Math.max(...samples.map(s => s.peakKiB)) / 1024;
    const pass = count === 100
      ? p50ms < 1000 && p95ms < 2000 && peakMiB < 150
      : p95ms < 5000 && peakMiB < 300;
    results.push({ count, bytes, p50ms, p95ms, peakMiB, pass, samples });
  }
  return results;
}
