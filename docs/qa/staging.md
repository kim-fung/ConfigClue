# Independent staging acceptance

**Hold.** On 2026-12-14 the pre-documentation `0.1.0-alpha.1` candidate passed
21/22 independent case groups on Windows ARM64, Node 24.22.3, npm 11.19.1.
**AC13 failed:** the packaged README has no setup or usage instructions.
Repack, supply a new digest and rerun. Unknowns below remain release risks.

Tested 209,858-byte archive (no source revision in staging evidence), SHA-256:
`89949e8d96af2b3884bb70cbc576802d065c69d35f4e0fd59a69a0ebfa45c0c7`.
Results apply only to these bytes, not a branch or subsequent package.

## Reproduce

Use Node 24 with its bundled npm. From the checkout root, set `$url` to the
staging owner's loopback **tarball** link and `$sha` to the separately supplied
SHA-256, then run in PowerShell:

```powershell
node .\tests\acceptance\stage.mjs --self-check
node .\tests\acceptance\stage.mjs $url $sha --links
```

If loopback is unavailable, use a separately supplied local `.tgz` and digest:
`node .\tests\acceptance\stage.mjs --file $archive $sha`. This checks the
artifact only and **does not** verify staging access. There is no automatic fallback.

Omit `--links` only on hosts that cannot create directory links; record the gap. The runner
rejects redirects and digest mismatches, installs offline with scripts disabled
in a fresh temporary consumer, runs the installed entry point under Node's
permission model with synthetic homes, then uninstalls, restores and cleans up.
It prints case outcomes, not raw reports. Exit 1 means failure; `RISK` or a
missing evidence row still blocks sign-off even when the process exits 0.

## Evidence against the [baseline](../acceptance.md)

| Gate | Status | Evidence required / outstanding risk |
| --- | --- | --- |
| AC01 | Pass | AL1001 JSON 2:12 and TOML 2:9; partial, independent AGENTS.md present. Repairs changed exits 1, 1, 0. |
| AC02 | Pass | Local opus selected; shared sonnet shadowed, both 1:2. Official link and policy caveat; malformed local removed certainty. |
| AC03 | Pass | Distinct instruction sources, five comparison categories, runtime unknown; AGENTS-only fallback conditional at Claude 2.1.277. |
| AC04 | Pass | Nested cwd selected override; target alone retained root. Blank override did not assert certain fallback. |
| AC05 | Pass | 18/18 catalog IDs observed. Invalid, duplicate, nonportable and user-disabled skills distinguished; cross-agent names did not collide. |
| AC06 | Pass | Guard reported no subprocess, worker, network or forbidden reads. Offline demo repeated identically. Node API checks, not OS-wide tracing. |
| AC07 | Pass | Zero canary hits in stdout, stderr, verbose, JSON or file reports. Private value change preserved AL1001 fingerprint. |
| AC08 | Pass | Opt-in home only; traversal refused. Junction and 512 KiB + 1 skipped without opening. 40 x 500 KiB and 1,000 file stops; entry limit and four Claude hops enforced. |
| AC09 | Pass | Project snapshot unchanged. Existing report preserved until explicit overwrite; input, directory, missing and linked parents refused. |
| AC10 | Pass | V1 shape, references and process exits checked against packaged contract. Stable order and fingerprints; empty 0, strict empty/partial 2, warning threshold 1, invalid usage 2. |
| AC11 | Unknown | All five commands passed after offline install here; macOS, Linux and other Node versions not exercised by this run. |
| AC12 | Pass | Landing page, transcript, four JSON links and package returned HTTP 200. Digest matched handoff. Public sharing deferred. |
| AC13 | **Fail** | Landing-page install and npm exec demo worked from an empty directory. Archive README only title/description; SECURITY.md present; license UNLICENSED. |
| AC14 | Unknown | Competitor comparison and independent user study require separate evidence. |
| AC15 | Pass | Private package, 299 files, declared layout; jsonc-parser, smol-toml and yaml pinned and bundled. Scripts disabled. No publishing tested or requested. |
| AC16 | Pass | Five commands, max line 60/79/91/91 at 60/80/120/160 columns, plain labels. Staging load samples below. Screen-reader operation unverified. |
| AC17 | Pass | HTTP download, checksum and clean install repeated. After repair, removed package and shims, reverified archive, restored in empty slot, reproduced demo JSON and uninstalled. No older release tested. |

**Access and monitoring.** Verified loopback-only listener; unauthenticated to local
callers. No cookies, scripts or external page resources. No-store, nosniff and CSP
present. Text/link contrast 14.87:1 / 7.93:1 with visible focus CSS. Check `/`
and `/evidence.json` against the handoff digest before use. No continuous alerting
verified. To withdraw this local alpha, stop serving and remove the isolated install.

**Load.** Recomputed from the matching staging evidence, not a second benchmark:
20 cold runs each. At 100 files/1 MiB, p50 649 ms, p95 666 ms, peak 63.1 MiB;
at 1,000 files/1,024,000 bytes, p95 2,748 ms, peak 74.7 MiB. Both meet baseline.
