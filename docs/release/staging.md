# Private staging and first-release rollback

This runbook covers the CLI, not a hosted product. A public source repository
does not make staging public. **Hold release until the [acceptance gates](../acceptance.md)
have evidence for the exact package**, including [independent QA](../qa/staging.md).
An absent result is a release risk, not a pass.

## Produce a candidate

Use a clean checkout, current Node.js LTS (22, 24 or 26) and its npm. Start
without old build output. The dependency restore needs an approved registry or
a populated cache. Everything after restore uses local tools and synthetic data.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run build
npm test
node --test tools/staging/serve.test.mjs
node tools/staging/check.mjs --stage
```

`check.mjs` without flags is the disposable package smoke and rollback check.
`--bench` adds load measurements; `--stage` also saves the actual archive,
transcript, JSON and evidence in a new `agentlens-stage-*` directory under
the operating system's temporary directory. Nothing is published. Review exit
status and every `load[].pass` before sign-off. A performance miss returns 1
and retains the measurements for diagnosis. Failed integrity or installation
checks stop before producing a candidate.

The harness checks the package file list, bundled dependencies and pinned
versions, then uses an empty offline npm cache, disabled lifecycle scripts,
a new install slot and a synthetic home. It invokes the installed npm shim for
audit, explain, compare, rules and demo in text and JSON, exercises malformed
input and strict coverage, and checks content, names, modes and modification
times before and after inspection. These checks are not an OS-level write or
network audit. No vendor runtime, customer project or real agent home is used.

Use the printed `node tools/staging/serve.mjs ...` command in the same OS
account. It verifies the bundle digest, reads six fixed files into memory
once, binds only `127.0.0.1` on an OS-assigned port and prints the URL and PID.
Do not forward the port. Send the package's **SHA-256** from the harness
separately from the `/agentlens.tgz` link. The last argument to the server is
the **bundle** digest, not the package digest. A null revision means the
checkout was dirty or changed: do not claim a commit identifies those bytes.
Rebuild from clean source before release.

## Access, privacy and operations

- Loopback only, **not per-user authentication**. Other users and processes on
  this machine may be able to read this preview. Use only a trusted, single-user
  host. Never expose it over a tunnel, LAN or shared hosting.
- Exact Host, route and method checks; GET/HEAD only. No directory serving,
  uploads, request-driven CLI runs, CORS grants, tracking, cookies, persistent
  request logs, remote scripts or fonts. The package necessarily includes the
  runnable JavaScript and bundled dependencies, not a checkout or source maps
  from the project's build. Review packaged docs and demo before sharing.
- The root page links to the archive, three JSON outputs, a plain-text
  transcript and `evidence.json`. The transcript is redirected CLI text, not
  an HTML export feature. Check headings, link names, Tab focus and narrow
  reflow, and separately exercise terminal widths 60 through 160. Manual
  assistive-technology testing is not implied by semantic HTML.
- Monitoring is opt-in and local: after a change, rerun the harness and compare
  exit statuses, coverage, package digest and load samples. While the preview
  is needed, check the root and download locally, validate the downloaded SHA-256
  against the separate handoff, and inspect JSON `tool`, `schemaVersion` and
  `exitCode`. No service, scheduled job, usage counter or telemetry runs.
- Exit 1 on CLI audit indicates a finding at threshold; exit 2 indicates
  usage, operational or strict-coverage failure. Investigate unexpected
  statuses, missing sources, changed inputs, malformed output or truncated
  coverage. For unavailable preview, mismatched digests, privacy leaks or
  unexpected file access, stop serving, revoke the handoff, retain only
  sanitized evidence and hold the candidate. Do not send raw user reports.

## Load gate (AC16)

The expected use is **one local cold CLI invocation at a time**, not an HTTP
concurrency target. Generate distinct Codex `.agents/skills/bench-NNNN/SKILL.md`
files with valid frontmatter and ASCII bodies. Use exactly 100 files / 1 MiB
and 1,000 files / 1,024,000 bytes. Each run must report the expected count of
distinct, read skill paths and the entire byte count, with no limit finding.
Skill bodies are on demand: this measures supported discovery and metadata,
not execution or maximum parse complexity.

Each corpus uses 20 fresh `agentlens audit . --format json` processes. Measure
wall time around synchronous spawn through exit, including the npm shim, Node
startup, a small RSS preload, scan and stdout capture, excluding generation and
parent-side JSON checks. There is no measured-process reuse or discarded
warm-up; OS file caches are not flushed. Use nearest-rank p50/p95 (10th and
19th ordered times) and the worst CLI `process.resourceUsage().maxRSS` in KiB
divided by 1,024; parent and shell memory are not counted. Evidence records
raw samples, OS, Node, architecture, CPU and RAM, not hostnames or account IDs.

| Files | p50 | p95 | Peak RSS |
| --- | --- | --- | --- |
| 100 | < 1,000 ms | < 2,000 ms | < 150 MiB |
| 1,000 | not gated | < 5,000 ms | < 300 MiB |

## Withdraw and recover (AC17)

1. Stop the specific preview process (Ctrl+C in its terminal, or stop its
   recorded process ID). Verify the old link no longer serves the package.
   Never kill processes by executable name.
2. In the dedicated, disposable install folder only, run
   `npm uninstall --offline --ignore-scripts --no-audit --no-fund agentlens`.
   Check that `node_modules/agentlens` and all `node_modules/.bin/agentlens`
   shims (including `.cmd` and `.ps1`) are absent. Remove only that disposable
   slot. Do not remove or edit the inspected project, home, or global tools.
3. To restore a **known-good** copy, independently verify the retained tarball
   against its trusted digest, then install in a new empty slot:
   `npm install --offline --ignore-scripts --no-audit --no-fund ./agentlens.tgz`.
   Run the installed CLI against the original synthetic inputs. Compare audit
   and explain JSON byte-for-byte and check the inputs remained unchanged.
   Use the original verified bundle and a new loopback link if serving again.
4. Remove the specific retained staging directory after review and retention
   needs end. A digest identifies bytes, not an approval or signature. Do not
   restore untrusted bytes. This first-release rehearsal tests uninstall to
   absence and reinstall of the same pin, **not** a cross-version downgrade,
   an atomic deployment switch or a production recovery-time guarantee.

## Optional hosted compatibility check (AC11, AC15)

The [manual workflow](../../.github/workflows/release-smoke.yml) accepts only
owner dispatch and owner reruns on this repository's `main`. No push, PR,
schedule or release trigger. Public repositories use standard GitHub-hosted
runners. A private run also requires the owner to verify sufficient included
minutes and a zero-spend limit and explicitly confirm that gate. The checkbox
does not enforce billing settings. If uncertain, **do not dispatch**.

Nine cells cover Node 22/24/26 on Linux, Windows and macOS. At most three run
at once; timeout is ten minutes per job. Each builds and tests its own
package; do not assume byte equality between platforms. No cache, artifact
upload, publishing, user credentials or secrets. The built-in checkout token
has only `contents: read` and is not persisted. No token is passed to Node
setup. Reviewed the official release refs, verified commit signatures and
action input/runtime declarations for
[checkout v7.0.1](https://github.com/actions/checkout/commit/3d3c42e5aac5ba805825da76410c181273ba90b1)
and [setup-node v7.2.0](https://github.com/actions/setup-node/commit/8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce).
Recheck official tag targets, signatures, permissions and caching defaults
before updating either full SHA. This is not a source audit of those actions.
