// Loaded only in the installed CLI process. Descriptor 3 is separate from both
// user-visible streams, so even a caught violation reaches the test runner.
const fs = require('node:fs');
const path = require('node:path');
const { fileURLToPath } = require('node:url');
const { syncBuiltinESMExports } = require('node:module');

const { root, forbidden, changeOnOpen } = JSON.parse(process.env.CONFIGCLUE_QA_GUARD);
delete process.env.CONFIGCLUE_QA_GUARD;
const signal = (event) => fs.writeSync(3, `${event}\n`);
const reject = (kind) => {
  signal(kind);
  throw new Error(`QA blocked ${kind}`);
};

function block(object, methods, kind) {
  for (const method of methods) {
    if (typeof object[method] === 'function') object[method] = () => reject(kind);
  }
}

block(require('node:child_process'), ['spawn', 'spawnSync', 'fork', 'exec', 'execSync',
  'execFile', 'execFileSync'], 'subprocess');
block(require('node:child_process').ChildProcess.prototype, ['spawn'], 'subprocess');
block(require('node:worker_threads'), ['Worker'], 'worker');
block(globalThis, ['fetch', 'WebSocket'], 'network');
block(require('node:net'), ['connect', 'createConnection'], 'network');
block(require('node:net').Socket.prototype, ['connect'], 'network');
block(require('node:tls'), ['connect'], 'network');
block(require('node:http2'), ['connect'], 'network');
block(require('node:dgram'), ['createSocket'], 'network');
for (const mod of ['node:http', 'node:https']) {
  block(require(mod), ['get', 'request'], 'network');
}
for (const dns of [require('node:dns'), require('node:dns/promises')]) {
  const queries = Object.keys(dns).filter((name) => /^(lookup|resolve|reverse)/.test(name));
  block(dns, queries, 'network');
  block(dns.Resolver.prototype, queries, 'network');
}

const normalize = (file) => {
  const absolute = path.resolve(file instanceof URL ? fileURLToPath(file) : String(file));
  return process.platform === 'win32' ? absolute.toLowerCase() : absolute;
};
const denied = forbidden.map(normalize);
const folder = normalize(root) + path.sep;
let change = changeOnOpen && normalize(changeOnOpen);
const reads = new Set();
for (const api of [fs, fs.promises]) {
  for (const name of ['open', 'readFile', 'createReadStream', 'openAsBlob', 'opendir', 'readdir']) {
    for (const method of [name, `${name}Sync`]) {
      const original = api[method];
      if (typeof original !== 'function') continue;
      api[method] = function (file, ...rest) {
        if (typeof file !== 'number') {
          const absolute = normalize(file);
          if (denied.some((d) => absolute === d || absolute.startsWith(d + path.sep))) {
            reject('forbidden-read');
          }
          // One deterministic size change in the synthetic file, not a timed race.
          if (name === 'open' && change === absolute && absolute.startsWith(folder)) {
            change = undefined;
            fs.appendFileSync(file, ' ');
            signal('fixture-changed');
          }
          if (absolute.startsWith(folder) && !['opendir', 'readdir'].includes(name)) {
            reads.add(absolute);
          }
        }
        return original.call(this, file, ...rest);
      };
    }
  }
}
syncBuiltinESMExports();
signal('ready');
process.on('exit', () => signal(`reads:${reads.size}`));
