import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { request } from 'node:http';
import { test } from 'node:test';
import { loadBundle, stagingServer } from './serve.mjs';

test('only fixed in-memory resources on the exact loopback host are readable', async t => {
  const files = new Map([['configclue.tgz', Buffer.from('test bytes')], ['private', Buffer.from('not served')]]);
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
  assert.match(home.body, /href="\/configclue\.tgz"/);
  assert.match(home.body, /npm exec --offline -- configclue demo/);
  assert.equal((await get('/report.html')).status, 404);
  const archive = await get('/configclue.tgz');
  assert.equal(archive.body, 'test bytes');
  assert.equal(archive.headers['content-disposition'], 'attachment; filename="configclue.tgz"');
  const head = await get('/configclue.tgz', 'HEAD');
  assert.equal(head.status, 200);
  assert.equal(head.body, '');
  assert.equal((await get('/', 'POST')).status, 405);
  assert.equal((await get('/', 'GET', { Host: 'example.invalid' })).status, 404);
  for (const path of ['/private', '/..', '/%2e%2e/private', '//configclue.tgz', '/?input=x']) {
    assert.equal((await get(path)).status, 404);
  }
  assert.throws(() => loadBundle('../'), assert.AssertionError);
});

test('only the full RC report may run its hash-matched filter script', async t => {
  const hash = createHash('sha256').update('void 0').digest('base64');
  const report = Buffer.from(`<meta content="script-src 'sha256-${hash}'"><script>void 0</script>`);
  const files = new Map([['configclue.tgz', Buffer.from('test bytes')], ['report.html', report],
    ['share.html', Buffer.from('<title>Summary</title>')]]);
  assert.throws(() => stagingServer(new Map([...files, ['report.html', Buffer.from('<script>void 1</script>')]])),
    /differs from the CLI content policy/);
  const server = stagingServer(files).listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}`;
  assert.match(await (await fetch(base)).text(), /href="\/report\.html"/);
  const response = await fetch(`${base}/report.html`);
  assert.equal(response.headers.get('content-type'), 'text/html; charset=utf-8');
  assert.match(response.headers.get('content-security-policy'), /^default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none';/);
  assert(response.headers.get('content-security-policy').endsWith(`script-src 'sha256-${hash}'`));
  const summary = await fetch(`${base}/share.html`);
  assert.doesNotMatch(summary.headers.get('content-security-policy'), /script-src/);
  assert.equal(await response.text(), report.toString());
  assert.equal((await fetch(`${base}/report.html?file=other`)).status, 404);
});
