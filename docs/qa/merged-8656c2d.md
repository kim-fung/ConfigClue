# ConfigClue 0.2.0-rc.2 | Independent merged-main rehearsal

**Go for supervised local use. Hold publication.** All 43 Windows groups
passed. Both first-use fixes worked. The npm package remains private;
registry authority, 2FA, signed provenance and exact release approval
are unverified. This record applies only to
[`8656c2df8da7604420f30a26691c74ef35eb7f8f`](https://github.com/kimttfung/ConfigClue/commit/8656c2df8da7604420f30a26691c74ef35eb7f8f),
after [#5](https://github.com/kimttfung/ConfigClue/pull/5) and
[#4](https://github.com/kimttfung/ConfigClue/pull/4). Do not substitute the
older `70698abd` package even though its version string is identical.

Tested 2026-12-14 Pacific time on Windows ARM64 with Node 24.22.3, npm
11.19.1 and isolated Edge 159. To repeat, follow the [pinned instructions](https://github.com/kimttfung/ConfigClue/blob/8656c2df8da7604420f30a26691c74ef35eb7f8f/docs/qa/rc-criteria.md#reproduce)
with `--links --rc --browser`, a new local handoff and the trusted archive
digest below. A file-only rerun does not establish live HTTP access.

## Independent checks

| Identity | Verified value |
| --- | --- |
| Windows archive | 236,890 bytes; 308 entries |
| Archive SHA-256 | `57f506fc75dfa5d26c51feb874c849de7f96a11b3392344937e078b1a50f9294` |
| Installed payload SHA-256 | `7808996422180e151c4ceb8306d6d833c2bdbc3452aad12852e381b7295cbe25` |
| npm integrity | `sha512-N2Yr/Um1itF0cGlWUWhqQQh6BkVK27C/V41MyTBbgrKA9LyNTjokzYNCXySxE42Xg/Pap/bqpEAtvrnRKaRWKg==` |
| Lock SHA-256 | `e26c25b991abe5e85260c6ce3e4918ebda3214421427103f8b5a3f80aec5b3cc` |

Repeated HTTP downloads matched the trusted pin. An independent implementation
of the [payload calculation](https://github.com/kimttfung/ConfigClue/blob/8656c2df8da7604420f30a26691c74ef35eb7f8f/docs/release/staging.md#installed-payload-parity)
walked two fresh offline installs before and after use. Each matched the tar
inventory exactly after excluding three generated YAML shims. Hashing compact,
name-sorted JSON pairs of relative path and binary file SHA-256 matched the
expected payload all four times. Changing one hash in memory broke the match.

- [Main push CI](https://github.com/kimttfung/ConfigClue/actions/runs/49479892834)
  passed types, lint, 31 regression/schema tests, seven server/release tests
  and 44/44 installed Linux groups, including FIFO and restoration. Dependency
  advisories reported zero at run time.
- [Manual matrix](https://github.com/kimttfung/ConfigClue/actions/runs/49482153977)
  passed the Ubuntu reference and all nine native npm-test and installed
  comparison jobs on Linux, macOS and Windows with Node 22, 24 and 26.
  Each logged the canonical payload above. The raw native archives differed:
  `eccc07d0` on Linux/macOS and `57f506fc` on Windows. CI used native
  repacks; it did not test the separately downloaded staging file.

## First-use retests

In isolated Edge the first Tab **within the GitHub-rendered README fragment**
now exposes "ConfigClue logo". There were zero unnamed links, one H1
"ConfigClue", and three labeled images. On the signed-out pinned GitHub
page the H1 permalink and four jump links landed on their expected headings.
This is browser accessibility-tree and keyboard evidence, not speech output.
No desktop screen reader was started or host settings changed.

The source launcher, installed npm shim and guarded installed CLI agreed.
Without scope a nested selector failed safely (exit 2); a fixed-root selector
could instead resolve to the wrong project's **sonnet at 1:2**. Repeating the
printed selector with the original launcher and `--cwd` recovered the intended
**opus at 4:3**. Positional audit explicitly advised passing the path as
`--cwd`. Replaying target, agent and user scope restored all three layers.
No synthetic path values appeared in either stream. Demo pointed to
`demo --verbose` and selected the bundled **opus at 2:3**, never the consumer.

## [AC01–17](https://github.com/kimttfung/ConfigClue/blob/8656c2df8da7604420f30a26691c74ef35eb7f8f/docs/acceptance.md) and [RC01–11](https://github.com/kimttfung/ConfigClue/blob/8656c2df8da7604420f30a26691c74ef35eb7f8f/docs/qa/rc-criteria.md)

Pass applies to the named cases only. The table includes observations outside
the automated runner. All fixtures and homes were synthetic.

| Gate | Decision | Evidence |
| --- | --- | --- |
| AC01 | Pass | JSON and TOML AL1001 at 2:12 and 2:9. Independent AGENTS.md retained; repairs changed exits 1, 1, 0. |
| AC02 | Pass | Local opus displaced shared sonnet at documented positions. Policy caveat and docs present; invalid higher layer prevented certainty. |
| AC03 | Pass | Five provider categories, distinct guidance sets, conditional Claude 2.1.277 fallback. Runtime unknown. |
| AC04 | Pass | Root and nested cwd differed, target alone did not rebase. Codex override preferred; no certain blank fallback. |
| AC05 | Pass | All 18 AL IDs observed. Invalid, disabled, nonportable, duplicate and missing skills distinguished without cross-provider collision. |
| AC06 | Pass in scope | Deterministic demo. No subprocess, worker, network or forbidden reads observed by Node API guards; not OS-wide tracing. |
| AC07 | Pass | No synthetic marker in observed streams or exports. Private value changes preserved identity; structure and counts remain sensitive. |
| AC08 | Pass | Home opt-in, traversal refusal, junction and oversized-file skips before open. 512 KiB inclusive, 20 MiB total, 1,000 files/entries and four Claude hops checked. |
| AC09 | Pass | Snapshots unchanged. Unsafe targets rejected; existing reports preserved until explicit overwrite. |
| AC10 | Pass | Shipped schemas, stable ordering and exits: empty 0, malformed 1, strict gap or invalid usage 2. Plain text, warning threshold 1. |
| AC11 | Pass | All five commands installed; 9/9 native jobs on Windows, Linux and macOS with Node 22/24/26. |
| AC12 | Pass | Index and 11 downloads HTTP 200, including detailed and aggregate HTML. No sharing service. |
| AC13 | Pass | Isolated source quickstart, offline npm demo and 13 documented examples, outputs and removal. README, logo, two figures, security and schemas matched source. Five online targets matched main. |
| AC14 | Partial | [Separate research](https://github.com/kimttfung/ConfigClue/blob/8656c2df8da7604420f30a26691c74ef35eb7f8f/docs/research/comparison.md): 16 synthetic scenarios, 20 local reports, four static competitor reviews. No competitor execution, human usability or retention test on this candidate. |
| AC15 | Pass locally | Private, scripts disabled. CycloneDX root and three pinned runtime versions and SHA-512 entries matched lock. No publication test. |
| AC16 | Pass in scope | Both cold gates below. Five CLI commands peaked at 60/79/91/91 characters at 60/80/120/160 columns with plain labels. Real assistive technology untested. |
| AC17 | Pass locally | HTTP checksum, failed paths, repairs, shim removal, fresh reinstall and cross-name restoration exercised. |
| RC01 | Pass | First two, exactly two omitted, nearest; verbose showed five in order. Missing skill AL1004 recovered with manifest. |
| RC02 | Pass | Earlier unrelated source and line drift preserved fixed identity; same-rule neighbors stayed distinct. |
| RC03 | Pass | Only new findings gated. Losing a provider at complete coverage exited 2. Replacement missing skill did not inherit an exception. |
| RC04 | Pass | Explicit policy, command priority, exact and expired waivers, CI denial, invalid scope and prohibited downgrade checked. |
| RC05 | Pass in scope | SARIF 2.1.0 fixed relative URI, one-based region, level and fingerprint. Private result retained unlocated. No upload or GitHub display claim. |
| RC06 | Pass in scope | Ten fresh and repeat reads agreed. Unicode, deep/invalid data, aliases, links, Linux FIFO and pre-open size changes checked. No hostile parent replacement claim. |
| RC07 | Pass | Explicit HTML output and overwrite. Script-free share omitted source details, model values, markers and fixture markup. |
| RC08 | Pass in scope | Offline no-JS anchors, visible focus, named filters, count/reset, print media, reduced motion and 320/1280 px reflow. Minimum sampled solid-text contrast 7.59:1. No external requests. |
| RC09 | Pass | Checksum/guard controls and clean-slot restore reproduced on the supplied pin. |
| RC10 | Pass | ConfigClue display; `configclue` CLI and machine IDs. Apache-2.0 LICENSE matched official text hash. |
| RC11 | Pass | Historical RC1 reports validated; actual baseline accepted unchanged. New kind `configclue-baseline`. Reports, missing providers and scan-only waivers refused as baselines. |

## Operations and limits

**Access.** Loopback only, not per-user authenticated. Use a trusted single-user
host without forwarding. No-store and nosniff present; no cookies or CORS grants
observed. Full report's only script matched CSP. Index and share script-free.
Edge reached 11 index links by Tab and operated the served filter/reset with no
external request or page error.

**Cold load.** Recomputed nearest-rank times and peak CLI RSS from 20 served
samples per workload, one process at a time. At 100 files/1 MiB: p50 600 ms,
p95 643 ms, 65.7 MiB. At 1,000 files/1,024,000 bytes: p50 2,033 ms,
p95 2,181 ms, 77.7 MiB. Not a second benchmark, concurrency measurement or SLA.

**Recovery.** With the new download and retained RC1 (`d99dc4f5`), the
[rollback procedure](https://github.com/kimttfung/ConfigClue/blob/8656c2df8da7604420f30a26691c74ef35eb7f8f/docs/release/staging.md#rehearse-a-failed-upgrade-and-recover)
rejected a wrong digest and returned 2 on failed readiness without replacing
RC1. RC2 promoted; a fresh historical `agentlens@0.2.0-rc.1` restored
byte-identical demo JSON. Disposable slots only, not a production rollback.
Monitor download hash, payload, schema, coverage, exits and latency manually;
withdraw on mismatch or exposure. Continuous alerting was not verified.
