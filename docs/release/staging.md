# ConfigClue local staging and recovery

This runbook covers the CLI, not a hosted product. A public source repository
does not make staging public. **Hold release until the [acceptance gates](../acceptance.md)
have evidence for the exact package**, including [independent QA](../qa/rc-criteria.md).
An absent result is a release risk, not a pass.

![Installed demo: Claude's local opus overrides shared sonnet at line 2, column 3 of each file. Runtime selection is unknown.](demo.svg)

This colorized excerpt groups the two declarations from `configclue demo --verbose`
and shows their shared explanation once. The original 80-column run used
the [RC2 rehearsal package](controls.md#configclue-rc2-rehearsal).
The synthetic scenario has nine sources and two findings. The local
`.claude/settings.local.json` selects `opus` over `sonnet` in
`.claude/settings.json` among inspected files only. Use the live stage's
plain-text transcript or run the command for the complete context.

## Produce a candidate

Use a clean checkout, current Node.js LTS (22, 24 or 26) and its npm. Start
without old build output. The dependency restore needs an approved registry or
a populated cache. Everything after restore uses local tools and synthetic data.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run typecheck
npm run lint
npm run build
npm test
node --test tools/staging/serve.test.mjs tools/release/review.test.mjs
node tools/staging/check.mjs --guarded
node tools/staging/check.mjs --stage
```

`check.mjs` without flags is the disposable package smoke and rollback check.
`--guarded` on Node 24 runs the independent harness self-check and installed
RC2 acceptance with link tests. It intentionally rejects other versions.
The file-only run does not cover HTTP. Repeat against the live URL for release evidence.
`--bench` adds load measurements; `--stage` also saves the actual archive,
transcript, JSON and evidence in a new `configclue-stage-*` directory under
the operating system's temporary directory. Nothing is published. This is
not [npm registry staging](controls.md#local-staging-is-not-npm-staging),
which can immediately publish a public placeholder. Review exit
status and every `load[].pass` before sign-off. A performance miss returns 1
and retains the measurements for diagnosis. Failed integrity or installation
checks stop before producing a candidate.

The harness compares dry-run and actual pack manifests and SHA-512 integrity,
checks the official Apache-2.0 license, bundled file sets, dependency notices,
schemas, lockfile, SBOM metadata and pinned versions,
then uses an empty offline npm cache, disabled lifecycle scripts,
a new install slot and a synthetic home. It invokes the installed npm shim for
audit, explain, compare, rules and demo in text and JSON, exercises malformed
input and strict coverage, and checks content, names, modes and modification
times before and after inspection. These checks are not an OS-level write or
network audit. No vendor runtime, customer project or real agent home is used.

Use the printed `node tools/staging/serve.mjs ...` command in the same OS
account. It verifies the bundle digest, reads only the fixed files into memory
once, binds only `127.0.0.1` on an OS-assigned port and prints the URL and PID.
Do not forward the port. Send the package's **SHA-256** from the harness
separately from the `/configclue.tgz` link. The last argument to the server is
the **bundle** digest, not the package digest. A null revision means the
checkout was dirty or changed: do not claim a commit identifies those bytes.
Rebuild from clean source before release.

## Installed payload parity

Every run checks the first clean install and the empty-slot recovery install
against the validated `npm pack --json` file list. `payloadSha256` is SHA-256
of compact UTF-8 `JSON.stringify` output for pairs
`[relativeName, lowercaseSha256OfFileBytes]`, sorted by name in JavaScript
string order. Names are relative to the installed `configclue` package,
joined with `/` on every OS. File bytes are read as binary: no newline,
encoding, case, whitespace or Unicode normalization. The check covers the
CLI, demo, documentation, schemas, license, manifests and bundled dependencies.
Missing, additional, unreadable, linked or non-regular payload files fail.

The surrounding install slot (including npm's consumer metadata and
top-level bin shims) is not part of the package. Inside it, the only
non-manifest exceptions are npm's generated `node_modules/.bin/yaml`
link to `../yaml/bin.mjs` on POSIX, or ordinary `yaml`, `yaml.cmd` and
`yaml.ps1` shims in that directory on Windows. The actual bundled YAML
entry point is included. Separately, the smoke test runs the installed
ConfigClue shim. File modes, timestamps, archive order and compression are
not content; the raw `.tgz` `sha256` and npm `integrity` still identify
and protect the exact distribution bytes. The preview bundle digest also
covers its other files. None of the three scopes substitutes for another.

To compare an independent build of the **same revision**, set
`CONFIGCLUE_EXPECTED_PAYLOAD_SHA256` to its trusted reference's
`payloadSha256`, then run `node tools/staging/check.mjs --compare`.
The check requires exactly 64 lowercase hexadecimal characters. A missing,
invalid or different digest fails the run. Stop promotion and investigate;
never rewrite a candidate or normalize its files to make it pass.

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
  transcript and `evidence.json`. RC bundles add `/report.html` (the demo with
  one hash-authorized inline filter), `/share.html` (script-free, aggregate
  project summary), `/baseline.json`, `/issues.sarif` and `/sbom.json`.
  Start historical bundles with their matching release tools, not this server.
  Check headings, link names, Tab focus and narrow
  reflow, and separately exercise terminal widths 60 through 160. Manual
  assistive-technology testing is not implied by semantic HTML.
- For a demo capture, use the verified live preview and the actual synthetic
  HTML or transcript, not a hand-authored sample. Capture after digest checks,
  exclude browser chrome and private paths, and keep binary screenshots outside Git.
  Supply alt text describing the observed selection, source and scope caveat;
  link the plain transcript as a text alternative.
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
- The release maintainer owns initial triage, withdrawal and recovery. Record
  only version, digest, OS/Node major, workload, exit status and aggregated
  timings with consent. The repository owner decides whether to resume.
  Escalate suspected exposure privately per [SECURITY.md](../../SECURITY.md).

## Load gate (AC16)

The expected use is **one local cold CLI invocation at a time**, not an HTTP
concurrency target. Generate distinct Codex `.agents/skills/bench-NNNN/SKILL.md`
files with valid frontmatter and ASCII bodies. Use exactly 100 files / 1 MiB
and 1,000 files / 1,024,000 bytes. Each run must report the expected count of
distinct, read skill paths and the entire byte count, with no limit finding.
Skill bodies are on demand: this measures supported discovery and metadata,
not execution or maximum parse complexity.

Each corpus uses 20 fresh `configclue audit . --format json` processes. Measure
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

Run both workloads before promotion and after changes to parsing, rendering
or discovery. Compare like-for-like machine and runtime samples with the
last approved pin. Investigate worse p95 or peak RSS on a quiet repeat; any
gate miss blocks promotion even when a prior version passed. Do not mix
concurrent CI timings with controlled local trials.

## Withdraw and recover (AC17)

1. Stop the specific preview process (Ctrl+C in its terminal, or stop its
   recorded process ID). Verify the old link no longer serves the package.
   Never kill processes by executable name.
2. In the dedicated, disposable install folder only, run
   `npm uninstall --offline --ignore-scripts --no-audit --no-fund configclue`.
   Check that `node_modules/configclue` and all `node_modules/.bin/configclue`
   shims (including `.cmd` and `.ps1`) are absent. Remove only that disposable
   slot. Do not remove or edit the inspected project, home, or global tools.
3. To restore a **known-good** copy, independently verify the retained tarball
   against its trusted digest, then install in a new empty slot:
   `npm install --offline --ignore-scripts --no-audit --no-fund ./configclue.tgz`.
   Run the installed CLI against the original synthetic inputs. Compare audit
   and explain JSON byte-for-byte and check the inputs remained unchanged.
   Use the original verified bundle and a new loopback link if serving again.
4. Remove the specific retained staging directory after review and retention
   needs end. A digest identifies bytes, not an approval or signature. Do not
   restore untrusted bytes. This check tests uninstall to absence and
   reinstall of the same pin. Test a version change separately below.

## Rehearse a failed upgrade and recover

Retain the actual [RC1](https://github.com/kimttfung/ConfigClue/commit/963e227c4b74b324adf63cf908aed2afcb8df87e)
`agentlens@0.2.0-rc.1` tarball outside the checkout with SHA-256
`d99dc4f55df963ea06fd7870f547b611faa4b43ca6c7dc63e03ed53b82030a5f`.
Do not regenerate it from a branch: even documentation line endings can change
the digest. Obtain the new archive and its pin by separate trusted channels.

```sh
node tools/release/rollback.mjs "$verifiedRc1" "$configClueRc2" "$trustedRc2Sha256"
```

The tool installs RC1 offline in a disposable slot and records its demo.
It rejects a bad pin before installation. It then installs `configclue@0.2.0-rc.2`
in another slot and deliberately fails its readiness command (invalid option,
exit 2), verifying the previous demo remains byte-identical. A successful
upgrade and a fresh reinstall of the reverified RC1 each change the active
slot by same-directory pointer rename. Each probe verifies the package name,
version, executable mapping and shim. The restored demo must match the
original. Only temporary slots are deleted; the input tarballs and any
running preview are untouched. This is a local rehearsal, not a production
deployment, a guarantee of atomic host changes or an RTO measurement.

## Automatic public checks

Require **`ConfigClue verification`** (GitHub Actions, [CI](../../.github/workflows/ci.yml))
on `main` after the renamed check passes. This is the single non-matrix job
for public PRs targeting main and pushes to main. Use the ordinary
`pull_request` event even for forks, never
`pull_request_target`. Keep fork approvals, review of workflow changes and
branch protections under the owner's control. The job has read-only contents,
no persisted credentials, secrets, caching, uploads or publishing rights, and
a ten-minute limit on a standard Linux runner. It checks advisories, types,
scanner import boundaries, formatting, regressions, runtime/schema agreement
and guarded offline packaging. Inline staging is not exposed in CI.

The [consumer example](../../examples/consumer.yml) builds a separately pinned
ConfigClue source checkout, **not** the PR's code. `--ci` disallows policy
suppressions and personal scope. Review the full source SHA
before copying it to a public project's workflow. It never installs
`configclue` from a registry. Strict coverage intentionally blocks empty
or partial scans. Use only synthetic repositories for rehearsal.

See [release controls](controls.md) for dependency review, ownership, approval
and the mandatory stop before any external distribution.

## Hosted compatibility matrix (AC11, AC15)

The [smoke workflow](../../.github/workflows/release-smoke.yml) accepts manual
dispatch only from the owner on `main`. Before merge it also runs on public
`release/*` pull requests targeting `main` in this repository. The original
actor and rerun actor must both be the owner. The PR author must match the
owner login and ID, and both base and head repository IDs must match the
pinned repository ID `1497025641`. Fork, private and non-release PRs do
not run the matrix. No push, schedule, tag or publication trigger.

The matrix uses standard GitHub-hosted runners. A private manual run also
requires the owner to verify sufficient included
minutes and a zero-spend limit and explicitly confirm that gate. The checkbox
does not enforce billing settings. If uncertain, **do not dispatch**.

The owner-gated Ubuntu/Node 24 reference job builds and tests an offline
install from the same workflow revision. Only its installed payload digest
passes to the nine Node 22/24/26 cells on Linux, Windows and macOS. Each
cell independently builds and installs, requires an exact payload match and
retains its own raw archive hash in the log. At most three cells run at
once; timeout is ten minutes per job. No cache, artifact
upload, publishing, user credentials or secrets. The built-in checkout token
has only `contents: read` and is not persisted. No token is passed to Node
setup. Reviewed the official release refs, verified commit signatures and
action input/runtime declarations for
[checkout v7.0.1](https://github.com/actions/checkout/commit/3d3c42e5aac5ba805825da76410c181273ba90b1)
and [setup-node v7.2.0](https://github.com/actions/setup-node/commit/8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce).
Recheck official tag targets, signatures, permissions and caching defaults
before updating either full SHA. This is not a source audit of those actions.
