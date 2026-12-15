# Release controls: production blocked

**No registry release is authorized.** ConfigClue is the
[public source project](https://github.com/kimttfung/ConfigClue). Its package
and executable are `configclue`; the project uses [Apache-2.0](../../LICENSE).
Keep `private: true`. Use a reviewed checkout or verified local archive only.
Personal npm publishing is intended, but registry authority, npm 2FA and
approval for the exact release remain unverified.
No workflow here has publish credentials, an identity-token grant, or a
release trigger.

## Check a candidate without publishing

See the [merged 8656c2d qualification](../qa/merged-8656c2d.md). Earlier
builds also used `0.2.0-rc.2`; match the full revision, archive SHA-256
and installed payload digest rather than relying on the version alone.

From a fresh approved checkout, follow the [staging runbook](staging.md).
Use `node tools/staging/check.mjs --preflight` for the production decision.
It performs offline dry-run and real packing, validation, installation and
recovery, then **stops with exit 2** after printing the outstanding approval
gates. Treat any other failure as a broken check. It has no publish mode.
`--stage` retains the verified local candidate for QA, not for distribution.
Use `npm run lint` for lightweight formatting and scanner-boundary checks;
the import lint is not a security sandbox. Dependencies are restored only
for the trusted build, never from a scanned project.

Record the full clean revision, version, platform, Node and npm, archive
SHA-256, installed `payloadSha256`, npm SHA-512 integrity, lockfile SHA-256, manifest count, CI links
and independent acceptance. The RC stage includes a production-only CycloneDX
SBOM made with `npm sbom --omit=dev --package-lock-only --sbom-format cyclonedx`.
Run that step in a temporary `configclue` directory with only the manifest
and lockfile: npm can use the checkout directory as the root component name.
The lock inventory is checked against the installed bundle; it is **not**
signed provenance. Preserve the original verified bytes: line endings,
compiler and npm versions may affect cross-host reproducibility.

### Public name check is not authorization

Only the owner-gated release-smoke **reference** job on a public run makes
the anonymous, read-only npm metadata check. It validates `npm/latest` as a
control before checking `configclue`. A normal 404 means no public record
was observed, not that the name is available or cleared. A matching 200
means a record exists; verify rights separately. Other responses, redirects,
timeouts and malformed data produce a warning, not a failed offline package
check. The separate offline mock tests must pass before the lookup runs;
a test failure blocks verification. The scanner and normal CI do not
perform this lookup.

Only the owner can confirm personal publishing authority, 2FA and working
account recovery. Record the decision, not account details, credentials or
recovery material. This check neither initializes a package nor authorizes
registry staging or publication.

### Local staging is not npm staging

`node tools/staging/check.mjs --stage` retains a **local** bundle. It has
no registry authority. In contrast, [npm staged publishing](https://docs.npmjs.com/staged-publishing/)
for a previously nonexistent name creates a **public `0.0.0-stage` placeholder**
immediately. The candidate version and its contents remain staged pending
approval, but the name and placeholder do not stay private. Even the first
registry staging operation needs separate explicit owner approval for that
public change, in addition to approval of the final release. Do not use it
as a dry run or a name-availability probe. npm documents Node 22.14+,
npm 11.15+ and a 2FA-enabled maintainer account for staged publishing;
submission itself need not prompt for 2FA. No such operation is authorized here.

### Why the archive pins differ

For [revision 70698ab](https://github.com/kimttfung/ConfigClue/commit/70698abd5fb18dd010cf27e8979f50a275bc0373),
[all nine smoke jobs](https://github.com/kimttfung/ConfigClue/actions/runs/49449634928)
reported 308 entries. A read-only reproduction with npm's packlist and
portable tar settings recreated **both exact SHA-256s** in memory:

| Pack host | Bundled `yaml/bin.mjs` mode | Raw `.tgz` SHA-256 |
| --- | --- | --- |
| Windows | `0644` | `a7d9965c3dde50a2845079e07cd3ecd94b31744f92241c23a7b8ff36a8e2d95f` |
| Linux and macOS | `0755` | `52f33cf3bbb1e3347d73fc00de233eab35c8eebc78d9c0aa9276a00d0382b4ea` |

Only that tar entry's mode digits (header offsets 103–105) and checksum
digit (153) differed after decompression. All 1,203,777 file bytes matched.
No vendor file or output artifact was changed. This accounts for that run,
not future mismatches. Compare the [installed payload](staging.md#installed-payload-parity)
on every candidate and retain the raw pin of the exact archive approved for
handoff. A common payload digest cannot authorize a different archive.

## Dependency and license review

Use the pinned lockfile and `npm ci --ignore-scripts --no-audit --no-fund`.
CI then runs `npm audit --audit-level=moderate --ignore-scripts` for public
dependency metadata, including build tools. Never send private dependency
lists or reports. An unavailable advisory feed is an incomplete check, not
a clean result. Review new alerts and run `npm outdated` before cutting a
candidate. Do not apply automatic major upgrades or `npm audit fix --force`.

| Bundled runtime | License | Retain in the installed module |
| --- | --- | --- |
| `jsonc-parser@3.3.1` | MIT | `LICENSE.md` copyright and permission notice |
| `smol-toml@1.9.1` | BSD-3-Clause | `LICENSE` notice, conditions, disclaimer and no-endorsement clause |
| `yaml@2.9.1` | ISC | `LICENSE` copyright, permission and disclaimer |

The release harness checks the installed project's `LICENSE` against the
official [Apache-2.0 text](https://api.github.com/licenses/apache-2.0) (the
UTF-8 `body`, 11,357 bytes, SHA-256
`c71d239df91726fc519c6eb72d318ec65820627232b2f796219e87dcf35d0ab4`).
It also checks each declared version, license, exact notice bytes
and bundled path inventory. For an upgrade, inspect the actual new contents
and upstream terms before updating those pins. Path digests cover sorted
`npm pack --json` paths under `node_modules/<name>/`, joined with LF and no
trailing newline. A path digest alone does not verify contents: require
SHA-512 lock integrity, fresh install and a trusted final archive digest too.
The alpha used some SHA-1 lock entries; the RC rejects them. These technical
checks are not legal approval of the project or its redistribution.

## ConfigClue RC2 rehearsal

On 2026-12-14, Windows ARM64, Node 24.22.3 and npm 11.19.1, the local
`configclue@0.2.0-rc.2` working-tree archive had SHA-256
`41013d772fd72ad662545544c7c8544dc2cf9fdb11d4a077107c4b3fae4fc5dc`.
The offline guard passed 43/43 groups. The [recovery rehearsal](staging.md#rehearse-a-failed-upgrade-and-recover)
rejected a wrong pin, retained RC1 through an intentional exit-2 readiness
failure, promoted RC2 and restored RC1 under its original package name with
byte-identical demo output. The production preflight stopped with exit 2.
These are package checks, not hosted, public-release or final HTTP evidence.

## Historical RC1 preparation (2026-12-14, not RC2 evidence)

On Windows ARM64 with Node 24.22.3 and npm 11.19.1, a disposable, clean-install
build of the in-progress RC yielded archive SHA-256
`f7c6ad200a7798a929ed67e0ea32afaab7ef1a0551f084c7fe11f46e180ef778`.
The dry-run matched 304 package files and the SHA-512 integrity of the
real archive. All eleven locked dependencies had SHA-512 integrity. The
full advisory check reported zero after an earlier feed rate limit.
TypeScript and Node type definitions had newer majors; keep the current
compiler and Node 22 API floor until an explicit migration review.

The offline guard ran 39 case groups and passed 39. The cross-version
rehearsal rejected an incorrect digest and a failed readiness probe (exit 2)
without displacing the original alpha. It promoted the RC, then restored a
fresh alpha install with byte-identical demo output. Synthetic installed
SARIF with two findings passed the [OASIS 2.1.0 Draft 4 schema](https://github.com/oasis-tcs/sarif-spec/blob/d428b42f8d4770c02cad2978d55b17252462eb2b/sarif-2.1/schema/sarif-schema-2.1.0.json)
using isolated `ajv-draft-04` 1.0.0, Ajv 8.20.0 and `ajv-formats` 3.0.1.
The full schema was verified locally, not fetched by the scanner or vendored
in source. CI's SARIF checks cover structure and meaning, not that full schema.

These results apply to the disposable snapshot only. Repeat against the
clean integrated commit and retain its own hash, live stage, rendered
accessibility checks, independent QA and hosted results before sign-off.

## Owner checklist before a future release

1. Verify the intended personal npm account, its right to publish `configclue`,
   maintainers, repository metadata, Apache-2.0 text and dependency notices.
   GitHub ownership does not prove npm authority. Obtain written approval for
   the exact tag, package and distribution channel before changing `private`
   or bootstrapping a package. Stop on any uncertainty.
2. Require [2FA](https://docs.npmjs.com/about-two-factor-authentication/) on
   maintainer and registry accounts. Protect and test account recovery and
   review who can change release workflows, environments and tags.
   No shared credentials or long-lived
   automation token. Keep PR checks unable to publish.
3. Require a green protected revision, the Ubuntu reference and all nine
   release-smoke cells with matching installed payloads, a clean
   dependency review, independent staged acceptance, accessibility evidence,
   compatibility notes, benchmark gates and a successful cross-version
   rollback. Compare release notes, version and artifact contents. Record
   limitations and explicit acceptance for any residual risk.
4. Only after separate authorization, create a protected signed annotated
   `v<exact-version>` tag at that reviewed SHA. Verify signature and peeled
   target; never move or reuse tags. A future release workflow must use this
   tag, not a branch tip. Keep all current workflows inert for tags.
5. A future, separately reviewed [npm trusted publisher](https://docs.npmjs.com/trusted-publishers/)
   must match the exact owner, repository, workflow filename and protected
   release environment. Restrict it to staging for approval where available.
   Use a standard GitHub-hosted runner, supported Node (at least 22.14) and
   npm (at least 11.5.1). Grant `id-token: write` only to that protected job,
   never to CI. Use no static token fallback. Verify generated provenance
   against repository, workflow, source SHA and artifact digest, and confirm
   the installed bytes independently before promoting a prerelease channel.
   This procedure is not configured or tested against any registry.

## Incident and withdrawal

The release maintainer halts promotion, preserves sanitized evidence and
alerts the owner. Withdraw local access and restore the last known-good
verified slot using the [recovery steps](staging.md). If a future registry
version is affected, the authorized owner first stops any pending release,
restricts the affected publisher and reviews provenance. With explicit
approval, point affected distribution tags to known-good versions, then
[deprecate](https://docs.npmjs.com/cli/v11/commands/npm-deprecate/) only the
affected exact version with a safe remediation message. Verify the resulting
metadata and warn pinned consumers; deprecation does not prevent installation.
Do not delete or replace the Git tag or republish an existing version.
[Unpublication](https://docs.npmjs.com/policies/unpublish/) is exceptional,
irreversible and requires separate approval and policy review. Ship fixes at
a new version only after requalification. No registry withdrawal was attempted.
