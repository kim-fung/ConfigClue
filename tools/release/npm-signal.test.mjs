import assert from 'node:assert/strict';
import { test } from 'node:test';
import { npmNameSignal } from './npm-signal.mjs';

const control = () => Response.json({ name: 'npm', version: '11.0.0' });
const missing = () => Response.json({ error: 'Not found' }, { status: 404 });

test('only two fixed anonymous GETs, no redirects, and a known control before a missing record', async t => {
  const responses = [control(), missing()];
  const mock = t.mock.method(globalThis, 'fetch', async () => responses.shift());
  assert.match(await npmNameSignal(), /no public record observed; not ownership\/clearance/);
  assert.deepEqual(mock.mock.calls.map(c => c.arguments[0]), [
    'https://registry.npmjs.org/npm/latest', 'https://registry.npmjs.org/configclue',
  ]);
  for (const { arguments: [, options] } of mock.mock.calls) {
    assert.deepEqual(options, { method: 'GET', credentials: 'omit', redirect: 'error', signal: options.signal });
    assert.ok(options.signal instanceof AbortSignal);
  }
  assert.equal(mock.mock.calls[0].arguments[1].signal, mock.mock.calls[1].arguments[1].signal);
});

test('a matching public record reports existence, never registry authority or response data', async t => {
  const responses = [control(), Response.json({ name: 'configclue', description: 'private marker' })];
  t.mock.method(globalThis, 'fetch', async () => responses.shift());
  assert.equal(await npmNameSignal(), 'configclue: record exists, verify rights.');
});

test('invalid control, mismatched names, malformed bodies, redirects and outages stay unverified', async t => {
  let responses;
  t.mock.method(globalThis, 'fetch', async () => {
    const next = responses.shift();
    if (next instanceof Error) throw next;
    return next;
  });
  for (const pair of [
    [missing(), missing()], [Response.json({ name: 'npm', version: 'bad' }), missing()],
    [Response.json({ name: 'npm', version: '11.0.0', error: 'unexpected' }), missing()],
    [control(), Response.json({ name: 'other' })], [control(), Response.json({ error: 'denied' }, { status: 404 })],
    [control(), Response.json({ error: 'Not found' }, { status: 503 })],
    [control(), new Response('{', { status: 404, headers: { 'Content-Type': 'application/json' } })],
    [control(), new Response('{"error":"Not found"}', { status: 404 })],
    [control(), Response.redirect('https://example.invalid')], [control(), new DOMException('private marker', 'TimeoutError')],
    [control(), Response.json({ name: 'configclue', text: 'x'.repeat(1024 * 1024) })],
  ]) {
    responses = pair;
    const result = await npmNameSignal();
    assert.match(result, /^::warning::Public npm metadata unverified/);
    assert.doesNotMatch(result, /private marker|available|record exists|no public record/);
  }
});
