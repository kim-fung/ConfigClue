import assert from 'node:assert/strict';
import { once } from 'node:events';
import { request } from 'node:http';
import { test } from 'node:test';
import { loadBundle, stagingServer } from './serve.mjs';

test('only fixed in-memory resources on the exact loopback host are readable', async t => {
  const files = new Map([['agentlens.tgz', Buffer.from('test bytes')], ['private', Buffer.from('not served')]]);
  const server = stagingServer(files).listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const { address: host, port } = server.address();
  const get = async (path, method = 'GET', headers = {}) => {
    const req = request({ host, port, path, method, headers, agent: false, signal: AbortSignal.timeout(5000) });
    req.end();
    const [res] = await once(req, 'response');
    let body = '';
    for await (const chunk of res) body += chunk;
    return { status: res.statusCode, headers: res.headers, body };
  };
  const home = await get('/');
  assert.equal(home.status, 200);
  assert.match(home.body, /<main>/);
  assert.equal(home.headers['cache-control'], 'no-store');
  assert.equal(home.headers['access-control-allow-origin'], undefined);
  assert.match(home.headers['content-security-policy'], /default-src 'none'/);
  assert.equal((await get('/agentlens.tgz')).body, 'test bytes');
  const head = await get('/agentlens.tgz', 'HEAD');
  assert.equal(head.status, 200);
  assert.equal(head.body, '');
  assert.equal((await get('/', 'POST')).status, 405);
  assert.equal((await get('/', 'GET', { Host: 'example.invalid' })).status, 404);
  for (const path of ['/private', '/..', '/%2e%2e/private', '//agentlens.tgz', '/?input=x']) {
    assert.equal((await get(path)).status, 404);
  }
  assert.throws(() => loadBundle('../'), assert.AssertionError);
});
