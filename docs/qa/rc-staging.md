# Historical acceptance: AgentLens 0.2.0-rc.1

This record describes the original RC1 name, license and bytes. It is not
evidence for ConfigClue RC2. Use the linked revision for historical reproduction.

**Go for supervised local evaluation. Hold public distribution.** On 2026-12-14
the verified HTTP archive passed **41/41** groups on Windows ARM64, Node 24.22.3,
npm 11.19.1, including isolated Edge 159. No open failure in the exercised flows.
Agent readers are not people or screen readers. Human usability, retention and
real assistive technology remain unverified. The npm name is unrelated; project
name, license and owner authorization remain [release blockers](../release/controls.md).

## Tested bytes and scope

- [Source 963e227](https://github.com/kimttfung/ConfigClue/commit/963e227c4b74b324adf63cf908aed2afcb8df87e),
  230,367 bytes, 304 archive entries. Repeated downloads matched the separate
  SHA-256 `d99dc4f55df963ea06fd7870f547b611faa4b43ca6c7dc63e03ed53b82030a5f`.
- Archive integrity `sha512-wJqZTuVoDkyMYmMoSjfhTsINpHy5gvLbXiJnncO7zovlnnGSvNYWFhQQGyJm1/TVCD9qRqWUQ8ba7k/u93guQA==`.
  Lock SHA-256 `9ad590721af710ea83009600f75b835023f959701e33876274c0a713fb1acc14`.
- Follow the [historical commands](https://github.com/kimttfung/ConfigClue/blob/963e227c4b74b324adf63cf908aed2afcb8df87e/docs/qa/rc-criteria.md#reproduce) using the live
  tarball and `--links --rc --browser`. Synthetic homes and inputs only.
  The [previous alpha record](staging.md) and its archive are separate.

The [CI job](https://github.com/kimttfung/ConfigClue/actions/runs/49434623448)
at this revision passed types, lint, 29 regressions, two preview-server tests
and **42/42 Linux installed groups**. Its native repack (`f727910c`) included the
FIFO test, not browser testing. The advisory check reported zero at run time.
These runs supersede the `4c88b5b` pre-handoff evidence.

## [Acceptance baseline](../acceptance.md) with [RC additions](rc-criteria.md)

| Gate | Result | Observation |
| --- | --- | --- |
| AC01 | Pass | JSON and TOML AL1001 at 2:12 and 2:9; partial with AGENTS.md retained. Sequential repairs gave exits 1, 1, 0. |
| AC02 | Pass | Local opus selected, shared sonnet shadowed at the exact fixture keys. Official docs and override caveat present; invalid higher layer removed certainty. |
| AC03 | Pass | Five comparison categories, distinct instructions, conditional Claude 2.1.277 fallback, runtime unknown. |
| AC04 | Pass | Nested cwd chose Codex override. Target alone kept root selection. Blank override did not establish a certain fallback. |
| AC05 | Pass | 18/18 catalog IDs observed. Same name across providers did not collide. Invalid, duplicate, nonportable, disabled and missing skills distinguished. |
| AC06 | Pass | No guard signal for subprocess, worker, network or forbidden reads. Deterministic demo. Node API observation, not OS-wide tracing. |
| AC07 | Pass | No synthetic markers in observed streams, errors or exports. Private value change kept the fingerprint stable. |
| AC08 | Pass | Home opt-in only. Traversal refused. Junction and oversized input skipped before open. 512 KiB inclusive, 40 x 500 KiB under 20 MiB, 1,000-file/entry bounds, four Claude hops; no Codex expansion. |
| AC09 | Pass | Input snapshots unchanged. Refused existing output until explicit overwrite; protected inputs, linked parents and non-regular destinations. |
| AC10 | Pass | Ajv 8.20 validated all five command samples against the shipped report schema. Stable ordering, empty 0, strict empty/partial 2, warning 1, invalid usage 2. |
| AC11 | Pass | [9/9 smoke jobs](https://github.com/kimttfung/ConfigClue/actions/runs/49434651150) ran npm tests and package checks: Linux, macOS and Windows x Node 22, 24, 26. Native repacks, not identical archives. |
| AC12 | Pass | Index and 11 linked downloads returned HTTP 200, including full and share HTML. No remote sharing service. |
| AC13 | Pass | Followed shipped offline npm install, demo, 13 project/CI commands and removal. README, security and three schemas matched the pin; five online doc links returned 200. |
| AC14 | Partial | [Agent study](../research/proxy-study.md): 10/10 alpha pairs attributed correctly; two later compact-output readers identified the changed file. No human trial. Four [competitor reviews](../research/comparison.md) were static, not runtime comparisons. |
| AC15 | Pass locally | Private package, offline install, scripts disabled. All three CycloneDX runtime versions and SHA-512 entries matched the lock. No publishing or signed provenance. |
| AC16 | Pass in scope | Five CLI commands: maximum 60/79/91/91 characters at 60/80/120/160 columns. Text labels and plain streams. Both cold loads passed below. |
| AC17 | Pass | Live checksum, clean install, malformed input, repairs, uninstall to no shims, same-pin restore and separate cross-version rollback all exercised. |
| RC01 | Pass | Five sources: first two, two omitted, nearest; verbose in full order. Opaque missing-skill AL1004 recovered on adding SKILL.md. |
| RC02 | Pass | Fixed local finding retained identity after earlier source and line changes. Same-rule findings distinct; original selector still resolved. |
| RC03 | Pass | Existing fixed findings did not gate, new ones did. Losing one provider despite complete coverage exited 2. Replacing a missing skill inherited neither baseline nor waiver. |
| RC04 | Pass | Explicit policy only, CLI priority, exact and expired waivers, CI rejection, invalid scope and prohibited downgrade checked. |
| RC05 | Pass | SARIF 2.1.0 matched fixed repo URI, location, rule, level and fingerprint. Private result unlocated, not dropped. Staging owner separately validated served two-result SARIF against OASIS Draft 4. No upload or display claim. |
| RC06 | Pass in scope | Ten untouched files and repeat agreed. Long Unicode path, invalid bytes, deep JSON, YAML aliases, hard links, Windows junctions, Linux FIFO and deterministic pre-open size changes covered. No hostile-mount or parent-swap claim. |
| RC07 | Pass | Local trace and script-free aggregate generated for demo and audit. No marker, fixture markup or private source/model details in share. Explicit output and overwrite required. |
| RC08 | Pass in scope | Offline Edge: native navigation with JS disabled, visible focus, named filters, live count/reset, print media, reduced motion and 320/1280 px reflow. Minimum sampled solid-text contrast 7.59:1. No external requests observed. Not real AT or print hardware. |
| RC09 | Pass | Guard controls, artifact installation, previous regressions, failure and restoration reproduced with the supplied digest. |

## Operations and rollback

**Access.** Listener bound only to loopback, not per-user authenticated. Use a
trusted single-user host; never forward it. No cookies or CORS grants observed.
No-store and nosniff present. Verified the full report's one inline script
against the CSP hash; index and share had none. Headless Edge exercised all
11 index links by Tab and the served filter/reset without external requests.

**Load.** Recomputed nearest ranks and peak RSS from the staging owner's 20
cold samples per workload, one invocation at a time, not another benchmark.
100 files/1 MiB: p50 619 ms, p95 637 ms, peak 66.2 MiB. 1,000 files/1,024,000
bytes: p95 2,342 ms, peak 77.6 MiB. No concurrency or service SLA claim.

**Monitor manually** using index, evidence digest, actual download, schema,
exit and coverage checks. No continuous telemetry or alerting. Withdraw on a
mismatch or leak. I ran the [rollback procedure](../release/staging.md#rehearse-a-failed-upgrade-and-recover)
with the HTTP download and retained `eb67044b` alpha. Wrong digest rejected;
failed readiness exited 2 without displacing alpha. The RC then promoted and a
fresh verified alpha restored byte-identical demo JSON. Temporary slots only;
the live preview was not stopped. No registry action, production rollback or
recovery-time guarantee.
