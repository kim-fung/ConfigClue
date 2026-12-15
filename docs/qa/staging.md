# Independent staging acceptance

**Go for local, supervised alpha evaluation only. Hold public distribution.**
On 2026-12-14 all **22/22** independent case groups passed on Windows ARM64,
Node 24.22.3, npm 11.19.1. The earlier `89949e8d` README failure was corrected.
Human usability, competitor execution and license approval remain open. Four
README links require the source checkout, not just the installed package.

`0.1.0-alpha.1`, 212,903 bytes, [source 710d60a](https://github.com/kimttfung/agentlens/commit/710d60ac0d5aca0224e04698069b4db53cff4bb6).
Independently downloaded SHA-256:
`b1e597f738d6e3403ad888a24b6cef052f16919fbd5728c7fd08e7c3bdf90bfc`.
These results apply to this archive; separate evidence is identified below.

## Reproduce

Use Node 24 with npm. From the checkout root, set `$url` to the staging
owner's loopback **tarball** link and `$sha` to the separately supplied digest:

```powershell
node .\tests\acceptance\stage.mjs --self-check
node .\tests\acceptance\stage.mjs $url $sha --links
```

If loopback is unavailable, use a separately supplied local `.tgz` and digest:
`node .\tests\acceptance\stage.mjs --file $archive $sha`. This checks the
artifact only and **does not** verify staging access. There is no automatic fallback.

Omit `--links` only if required and record the gap. The runner rejects redirects
and digest mismatches, installs offline with scripts disabled, runs the installed
CLI under Node permissions with synthetic homes, then uninstalls, restores and
cleans up. Exit 1 means failure; `RISK` calls for evidence outside the runner.

## Evidence against the [baseline](../acceptance.md)

| Gate | Status | Observation and remaining risk |
| --- | --- | --- |
| AC01 | Pass | AL1001 JSON 2:12 and TOML 2:9; partial, independent AGENTS.md present. Repairs changed exits 1, 1, 0. |
| AC02 | Pass | Local opus selected; shared sonnet shadowed, both 1:2. Official link and policy caveat; malformed local removed certainty. |
| AC03 | Pass | Five categories, distinct instructions, conditional Claude 2.1.277 fallback. Guarded F11: one disabled MCP source, zero eligible per provider; absent control had no sources. |
| AC04 | Pass | Nested cwd selected override; target alone retained root. Blank override did not assert certain fallback. |
| AC05 | Pass | 18/18 catalog IDs observed. Invalid, duplicate, nonportable and user-disabled skills distinguished; cross-agent names did not collide. |
| AC06 | Pass | Guard reported no subprocess, worker, network or forbidden reads. Offline demo repeated identically. Node API checks, not OS-wide tracing. |
| AC07 | Pass | Zero canary hits in stdout, stderr, verbose, JSON or file reports. Private value change preserved AL1001 fingerprint. |
| AC08 | Pass | Opt-in home only; traversal refused. Junction and 512 KiB + 1 skipped without opening. 40 x 500 KiB and 1,000 file stops; entry limit and four Claude hops enforced. |
| AC09 | Pass | Project snapshot unchanged. Existing report preserved until explicit overwrite; input, directory, missing and linked parents refused. |
| AC10 | Pass | V1 shape, references and process exits checked against packaged contract. Stable order and fingerprints; empty 0, strict empty/partial 2, warning threshold 1, invalid usage 2. |
| AC11 | Pass | All five commands locally. Separate [CI matrix](https://github.com/kimttfung/agentlens/actions/runs/49426369410): 9/9 tests and smoke jobs passed, Node 22/24/26 on Linux/macOS/Windows; same source, native repacks. |
| AC12 | Pass | Landing page, transcript, four JSON links and package returned HTTP 200. Digest matched handoff. No HTML report export or public sharing; deferred. |
| AC13 | Pass with caveat | Followed README: offline install, demo (both model locations 2:3), eight examples and removal succeeded. Security and schemas ship. [Compatibility](../compatibility.md), architecture, acceptance and contributing links resolve only in the checkout. |
| AC14 | Unknown | [Separate research](../research/comparison.md): 16 fixtures, 20 AgentLens reports; four competitors reviewed statically only. No competitor runs or human study. |
| AC15 | Pass | Private npm package, UNLICENSED, 299 files, declared layout; jsonc-parser, smol-toml and yaml pinned and bundled. Scripts disabled. No publication. |
| AC16 | Pass | Five commands, max line 60/79/91/91 at 60/80/120/160 columns, plain labels. Staging load samples below. Screen-reader operation unverified. |
| AC17 | Pass | HTTP download, checksum and clean install repeated. After repair, removed package and shims, reverified archive, restored in empty slot, reproduced demo JSON and uninstalled. No older release tested. |

**Access and monitoring.** Verified loopback only, no per-user authentication:
use a trusted single-user host. No cookies, scripts or external page resources.
No-store, nosniff and CSP present. GitHub private reporting enabled. Monitor
manually: verify `/`, `/evidence.json`, archive digest and CLI exits. No automated
alerts. On mismatch or leakage, [withdraw the preview and isolated install](../release/staging.md#withdraw-and-recover-ac17).

**Accessibility.** Text/link contrast 14.87:1 / 7.93:1, visible focus CSS.
Staging owner separately reported Edge keyboard navigation and narrow reflow.

**Load.** Recomputed from the matching staging evidence, not a second benchmark:
20 cold runs each. At 100 files/1 MiB, p50 599 ms, p95 645 ms, peak 63.4 MiB;
at 1,000 files/1,024,000 bytes, p95 2,547 ms, peak 74.9 MiB. Both meet baseline.
