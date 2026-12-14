# Independent staging acceptance

**Hold.** No candidate URL or SHA-256 supplied yet. Every product gate below is
unverified; the harness self-check is not a product result. No public release.

## Reproduce

Use Node 24 with its bundled npm. From the checkout root, set `$url` to the
staging owner's loopback **tarball** link and `$sha` to the separately supplied
SHA-256, then run in PowerShell:

```powershell
node .\tests\acceptance\stage.mjs --self-check
node .\tests\acceptance\stage.mjs $url $sha
```

If loopback is unavailable, use a separately supplied local `.tgz` and digest:
`node .\tests\acceptance\stage.mjs --file $archive $sha`. This checks the
artifact only and **does not** verify staging access. There is no automatic fallback.

Add `--links` only on a host permitted to create directory links. The runner
rejects redirects and digest mismatches, installs offline with scripts disabled
in a fresh temporary consumer, runs the installed entry point under Node's
permission model with synthetic homes, then uninstalls and removes the fixture.
It prints case outcomes, not raw reports. Exit 1 means failure; `RISK` or a
missing evidence row still blocks sign-off even when the process exits 0.

## Evidence against the [baseline](../acceptance.md)

| Gate | Status | Evidence required / outstanding risk |
| --- | --- | --- |
| AC01 | Unknown | Syntax locations, independent input, partial coverage, repair |
| AC02 | Unknown | Model selection, shadow, caveats, invalid higher layer |
| AC03 | Unknown | Comparison and conditional Claude fallback |
| AC04 | Unknown | Root, nested cwd, target isolation, Codex override |
| AC05 | Unknown | Skill scopes and rule controls |
| AC06 | Unknown | Offline demo and audit; guards observe standard Node APIs, not OS-wide activity |
| AC07 | Unknown | Canary in streams, errors, paths, files and fingerprints |
| AC08 | Unknown | Windows junction preflight succeeded; QA guard blocked alias and target probes. Product traversal, home and limit checks pending. |
| AC09 | Unknown | Read-only, explicit write, refusal, recovery and linked output parent pending |
| AC10 | Unknown | Schema, deterministic output, thresholds and strict exits |
| AC11 | Unknown | Clean install, five commands; separate platform/Node matrix required |
| AC12 | Unknown | Staging link and artifact digest; public HTML/share deferred |
| AC13 | Unknown | Follow packaged README; verify compatibility, privacy and license scope |
| AC14 | Unknown | Separate competitor and usability study |
| AC15 | Unknown | Installed allowlist, pins, access control and least privilege |
| AC16 | Unknown | Text labels/widths; separate latency and RSS evidence |
| AC17 | Unknown | Real install, failure/recovery, removal; separate staging rollback and monitoring |
