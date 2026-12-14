import assert from 'node:assert/strict';
import { ServerResponse } from 'node:http';
import { test } from 'node:test';
import { loadBundle, stagingServer } from './serve.mjs';

test('only fixed in-memory resources on the exact loopback host are readable', () => {
  const files = new Map([['agentlens.tgz', Buffer.from('test bytes')], ['private', Buffer.from('not served')]]);
  const server = stagingServer(files);
  const get = (url, method = 'GET', host = '127.0.0.1:1234') => {
    const req = { url, method, headers: { host }, socket: { localPort: 1234 } };
    const res = new ServerResponse(req);
    let response;
    res.end = body => { response = { status: res.statusCode, headers: res.getHeaders(), body: body?.toString() }; };
    server.emit('request', req, res);
    return response;
  };
  const home = get('/');
  assert.equal(home.status, 200);
  assert.match(home.body, /<main>/);
  assert.equal(home.headers['cache-control'], 'no-store');
  assert.equal(home.headers['access-control-allow-origin'], undefined);
  assert.match(home.headers['content-security-policy'], /default-src 'none'/);
  assert.equal(get('/agentlens.tgz').body, 'test bytes');
  const head = get('/agentlens.tgz', 'HEAD');
  assert.equal(head.status, 200);
  assert.equal(head.body, undefined);
  assert.equal(get('/', 'POST').status, 405);
  assert.equal(get('/', 'GET', 'example.invalid').status, 404);
  for (const path of ['/private', '/..', '/%2e%2e/private', '//agentlens.tgz', '/?input=x']) {
    assert.equal(get(path).status, 404);
  }
  assert.throws(() => loadBundle('../'), assert.AssertionError);
});
