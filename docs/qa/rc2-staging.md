# ConfigClue 0.2.0-rc.2: independent staging acceptance

**Go for source review and supervised local use. Hold registry publication.**
On 2026-12-14 the live HTTP archive passed **43/43** Windows ARM64 groups,
including offline Edge. The Linux repack passed **44/44** including FIFO;
all nine native smoke jobs passed. The package remains private. npm publishing
authority, 2FA, signed release provenance and approval for the exact release
are not verified. Human usability, retention and real screen-reader operation
are unverified. See [release controls](../release/controls.md).

## What was tested

- [Review #2](https://github.com/kimttfung/ConfigClue/pull/2), source
  [`2204da897f0583dffe31190ed4c86fc721130969`](https://github.com/kimttfung/ConfigClue/commit/2204da897f0583dffe31190ed4c86fc721130969).
  Repeated downloads matched the independent handoff: 234,942 bytes, 306 files.
- SHA-256 `41013d772fd72ad662545544c7c8544dc2cf9fdb11d4a077107c4b3fae4fc5dc`.
  npm integrity `sha512-gCWCheWFR2H0QuUuSs7AWo2byfbCrG9bEqDFnm7C7SpHsvSUuzzZkMbethg9Xo5tIQpyYKGCZg6vq/A9bmxv0g==`.
  Lock SHA-256 `e26c25b991abe5e85260c6ce3e4918ebda3214421427103f8b5a3f80aec5b3cc`.
- Node 24.22.3, npm 11.19.1, Edge 159. Use the [independent commands](rc-criteria.md#reproduce)
  with the stage's `/configclue.tgz`, that digest and `--links --rc --browser`.
  Use a new synthetic home. The archive, not a registry package, is the input.
- [PR verification](https://github.com/kimttfung/ConfigClue/actions/runs/49442752479)
  at this head passed type checks, lint, 30 regressions, two server tests,
  and 44 installed groups including guard and restoration. The advisory check
  reported zero at run time. Linux used its own 234,948-byte repack (`b9a00b6a`),
  not the Windows tarball. No claim of byte parity, hosted Edge or hosted AT.

## [Original gates](../acceptance.md) and [RC additions](rc-criteria.md)

| Gate | Decision | Evidence and limits |
| --- | --- | --- |
| AC01 | Pass | AL1001 JSON 2:12 and TOML 2:9; partial with separate AGENTS.md retained. Repair exits 1, 1, 0. |
| AC02 | Pass | Local opus selected and shared sonnet shadowed, at 2:3 in the demo. Primary docs and unseen overrides stated; invalid higher layer removed certainty. |
| AC03 | Pass | Separate instruction roots, five provider comparison categories, runtime unknown. AGENTS-only fallback conditional at Claude 2.1.277. |
| AC04 | Pass | Nested cwd chose the Codex override. Target alone retained root selection. No certain fallback for blank override. |
| AC05 | Pass | All 18 stable AL IDs observed. Invalid, nonportable, duplicate, disabled and missing skills distinguished; no cross-provider collision. |
| AC06 | Pass | Offline demo repeated. No subprocess, worker, network or forbidden-read guard signal in scanner cases. Standard Node APIs, not OS-wide tracing. |
| AC07 | Pass | Zero synthetic markers in observed streams, errors or exports. Private value change preserved identity. Redaction is not anonymity. |
| AC08 | Pass | Synthetic home opt-in only. Traversal refused. Junction and oversize skipped before open. 512 KiB inclusive, 40 x 500 KiB below 20 MiB, 1,000-file/entry limits, four Claude hops; no Codex expansion. |
| AC09 | Pass | Input snapshot unchanged. Refused existing output until explicit overwrite; inputs, linked parents and non-regular destinations protected. |
| AC10 | Pass | Ajv 8.20 checked all five JSON command samples, baseline and README policy against shipped schemas. Stable order. Empty 0, malformed 1, strict gap or invalid invocation 2; warning threshold 1. |
| AC11 | Pass | [9/9 native smoke jobs](https://github.com/kimttfung/ConfigClue/actions/runs/49442752492) actually ran both npm tests and package smoke: Linux, macOS, Windows x Node 22, 24, 26. |
| AC12 | Pass | Index and all 11 downloads returned HTTP 200. Interactive full and script-free aggregate reports worked locally; no remote sharing. |
| AC13 | Pass with premerge caveat | Ran the shipped offline install, npm demo, 10 project and three CI examples, checked output files, then uninstalled. Local targets matched the source pin. The five online links are branch-relative; see below. |
| AC14 | Partial | [Separate research](../research/comparison.md#configclue-rc2-replay): 16 synthetic cases, 20 local RC2 reports. Four static competitor reviews, no competitor executions. [Proxy trials](../research/proxy-study.md) predate RC2, not human tests. |
| AC15 | Pass locally | `private: true`, offline with scripts disabled. CycloneDX root `configclue`; versions and SHA-512 for jsonc-parser 3.3.1, smol-toml 1.9.1 and yaml 2.9.1 matched the lock. No publish attempt. |
| AC16 | Pass in scope | Plain text and severity labels. Five commands peaked at 60/79/91/91 characters for 60/80/120/160 columns. Both cold gates passed. |
| AC17 | Pass | HTTP checksum, clean install, repair, shim removal, same-version reinstall and cross-name rollback exercised. No production action. |
| RC01 | Pass | Five names: first two, two omitted, nearest; verbose restored full order. Missing manifest produced opaque AL1004 and recovered on adding SKILL.md. |
| RC02 | Pass | Earlier unrelated source and line drift preserved the local finding and selector. Same-rule neighbors stayed distinct. |
| RC03 | Pass | Only new fixed findings gated. Losing a provider despite complete scope exited 2. A replacement missing skill inherited neither baseline nor waiver. |
| RC04 | Pass | Explicit policy and CLI precedence, expiry, fingerprint-only scope, CI denial, invalid discovery settings and prohibited downgrade exercised. |
| RC05 | Pass | SARIF 2.1.0 fixed relative URI, 1-based region, level and `configclue/v1` fingerprint matched. Private finding retained without location. Staging owner separately reported OASIS validation of the two-result output. No upload or GitHub display claim. |
| RC06 | Pass in scope | Ten untouched files matched repeat. Long Unicode paths, bad encoding, deep JSON, YAML aliases, hard links, Windows junction, Linux FIFO and pre-open size changes covered. No concurrent parent replacement or hostile-mount claim. |
| RC07 | Pass | Demo and audit HTML enforced explicit output and overwrite. Aggregate had no scripts, private source/model detail, marker or fixture markup. |
| RC08 | Pass in scope | Offline Edge: no-JS anchors, visible Tab focus, labeled filters, live count/reset, print media, reduced motion and 320/1280 px reflow. Lowest sampled solid-text contrast 7.59:1. No external requests observed. Not a screen-reader or print hardware test. |
| RC09 | Pass | Guard self-tests and clean-slot restore passed for the actual HTTP download. No customer fixtures, personal configuration or provider runtime used. |
| RC10 | Pass | Human ConfigClue, npm shim and machine `configclue`. Display, help, text, JSON, HTML/share, SARIF and baseline identifiers checked. Shipped Apache-2.0 LICENSE matched the [official text](https://api.github.com/licenses/apache-2.0), 11,357 bytes. |
| RC11 | Pass | Archived [RC1](rc-staging.md) audit, compare, explain and baseline validated under RC2 schemas. Its actual baseline was accepted unchanged with no new findings; new output used `configclue-baseline`. Reports, missing or duplicate provider fields and scan-only waivers were rejected as baselines. |

**Documentation pin.** At review, [main at 0a180f8](https://github.com/kimttfung/ConfigClue/tree/0a180f8404e27fc8550d4f88886ef5880ff9695b)
still packaged RC1. All five README `blob/main` links and their pinned equivalents
returned 200 but every target differed. Before merge, use the
[RC2 source tree](https://github.com/kimttfung/ConfigClue/tree/2204da897f0583dffe31190ed4c86fc721130969)
for compatibility, architecture, acceptance, staging and contributing. The
installed README, logo, manifest, license, security and three schemas matched that pin.

**Access and monitoring.** Loopback only, not per-user authenticated: use a
trusted single-user host and do not forward. No cookies or CORS grants observed;
no-store and nosniff present. Verified the full page's one script against its
CSP hash. Edge tabbed to 11 distinct index links and operated live filters and
reset with no external requests or page errors. Monitor manually via the
[runbook](../release/staging.md): verify digest, download, schema, coverage and
exits; withdraw on mismatch or disclosure. No automated alerting verified.

**Load.** Recomputed nearest ranks and peak RSS from the served 20 cold samples
per workload, serial CLI runs, not HTTP concurrency. At 100 files/1 MiB:
p50 621 ms, p95 657 ms, peak 65.9 MiB. At 1,000 files/1,024,000 bytes:
p50 2,341 ms, p95 3,162 ms, peak 77.5 MiB. Both below thresholds; the larger
workload's p95 rose 35% from RC1's 2,342 ms. Its p90 was 2,443 ms and only
the two slowest samples exceeded three seconds. Keep the staging owner's
sequential comparison separate from these original samples. The cause is unknown.

**Recovery.** Replayed the [cross-name procedure](../release/staging.md#rehearse-a-failed-upgrade-and-recover)
using independently downloaded RC2 and retained RC1 (`d99dc4f5`). Wrong digest
rejected and failed readiness returned 2 without displacing RC1. Promoted
`configclue@0.2.0-rc.2`, then restored the historical `agentlens@0.2.0-rc.1`
in a fresh slot with byte-identical demo JSON. Temporary slots only; no service
cutover, registry rollback or recovery-time guarantee.
