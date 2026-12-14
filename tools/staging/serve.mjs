import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { lstatSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const types = new Map([
  ['agentlens.tgz', 'application/gzip'],
  ['transcript.txt', 'text/plain; charset=utf-8'],
  ['audit.json', 'application/json'],
  ['compare.json', 'application/json'],
  ['explain.json', 'application/json'],
  ['evidence.json', 'application/json'],
]);

export const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

export function loadBundle(id) {
  assert.match(id, /^agentlens-stage-[A-Za-z0-9]{6}$/);
  const dir = join(tmpdir(), id);
  assert(lstatSync(dir).isDirectory());
  const files = new Map();
  for (const name of types.keys()) {
    const path = join(dir, name);
    const stat = lstatSync(path);
    assert(stat.isFile() && stat.nlink === 1 && stat.size > 0);
    files.set(name, readFileSync(path));
  }
  const digest = sha256([...files.values()].map(sha256).join(''));
  return { files, digest };
}

function index(hash) {
  return Buffer.from(`<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>AgentLens | Private staging</title>
<style>
  body { font: 1.1rem/1.55 system-ui, sans-serif; margin: 2rem auto; padding: 0 1rem;
         max-width: 40rem; background: #fafbf9; color: #172820; overflow-wrap: anywhere }
  a { color: #07594f; text-underline-offset: .18em }
  a:focus-visible { outline: .2rem solid currentColor; outline-offset: .2rem }
  h1 { margin: 0; line-height: 1.2; font-size: 2.5rem }
  h2 { margin-bottom: .3rem; font-size: 1.25rem }
  ul { margin: 0; padding-left: 1.3rem }
  li { padding-block: .2rem }
  code { font-size: .95em }
</style></head>
<body><main>
<p>Private alpha &middot; Local staging</p>
<h1>AgentLens</h1>
<p>Inspect which settings and instructions Claude Code and Codex can see.
These results come from the installed CLI on a synthetic project, not a live agent session.</p>
<h2>Read the results</h2>
<p><a href="/transcript.txt">Plain-text transcript of all five commands</a></p>
<ul>
<li><a href="/explain.json">Explain the Claude model selection (JSON)</a></li>
<li><a href="/compare.json">Compare Claude Code and Codex (JSON)</a></li>
<li><a href="/audit.json">Inspect the project audit (JSON)</a></li>
<li><a href="/evidence.json">Review package, rollback and load evidence (JSON)</a></li>
</ul>
<h2>Try the CLI</h2>
<p><a href="/agentlens.tgz" download>Download the npm package (.tgz)</a><br>
SHA-256: <code>${hash}</code></p>
<p>Verify the digest against the release handoff. From an empty folder with Node.js 22, 24 or 26:</p>
<code>npm install --offline --ignore-scripts --no-audit --no-fund ./agentlens.tgz</code><br>
<code>npm exec --offline -- agentlens demo</code>
<p>Only available on this machine. No uploads, cookies or analytics.</p>
</main></body></html>`);
}

export function stagingServer(files) {
  const page = index(sha256(files.get('agentlens.tgz')));
  const server = createServer((req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'");
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    res.setHeader('Referrer-Policy', 'no-referrer');
    const name = req.url.slice(1);
    const home = req.url === '/';
    if (req.headers.host !== `127.0.0.1:${req.socket.localPort}` ||
        !req.url.startsWith('/') || (!home && !types.has(name))) {
      return res.writeHead(404).end();
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return res.writeHead(405, { Allow: 'GET, HEAD' }).end();
    }
    const body = home ? page : files.get(name);
    res.setHeader('Content-Type', home ? 'text/html; charset=utf-8' : types.get(name));
    res.setHeader('Content-Length', body.length);
    if (name === 'agentlens.tgz') res.setHeader('Content-Disposition', 'attachment; filename="agentlens.tgz"');
    res.end(req.method === 'GET' ? body : undefined);
  });
  return server;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { files, digest } = loadBundle(process.argv[2]);
  assert.equal(digest, process.argv[3], 'Staged file digest mismatch; do not serve');
  const server = stagingServer(files);
  server.listen(0, '127.0.0.1', () => {
    console.log(`http://127.0.0.1:${server.address().port}/ (PID ${process.pid})`);
  });
}
