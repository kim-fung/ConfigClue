# Release controls: production blocked

**No registry release is authorized.** `agentlens` is a working name already
used by an unrelated registry package. Neither `npx agentlens` nor
`npm install agentlens` installs this project. Keep `private: true` and
`UNLICENSED`. Public source visibility grants no distribution license.
No workflow here has publish credentials, an identity-token grant, or a
release trigger.

## Check a candidate without publishing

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
SHA-256, npm SHA-512 integrity, lockfile SHA-256, manifest count, CI links
and independent acceptance. The RC stage includes a production-only CycloneDX
SBOM made with `npm sbom --omit=dev --package-lock-only --sbom-format cyclonedx`.
The lock inventory is checked against the installed bundle; it is **not**
signed provenance. Preserve the original verified bytes: line endings,
compiler and npm versions may affect cross-host reproducibility.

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

The release harness checks each declared version, license, exact notice bytes
and bundled path inventory. For an upgrade, inspect the actual new contents
and upstream terms before updating those pins. Path digests cover sorted
`npm pack --json` paths under `node_modules/<name>/`, joined with LF and no
trailing newline. A path digest alone does not verify contents: require
SHA-512 lock integrity, fresh install and a trusted final archive digest too.
The alpha used some SHA-1 lock entries; the RC rejects them. These technical
checks are not legal approval of the project or its redistribution.

## Preparation rehearsal (2026-12-14, not final release evidence)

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

1. Resolve the final name, registry scope, authorized owning organization,
   maintainers, repository metadata, license, notices and contribution terms.
   Obtain written owner approval for the exact tag, package and distribution
   channel. Stop on any uncertainty. Never attempt to take over the existing
   registry name. Confirm package ownership separately before any bootstrap.
2. Require [2FA](https://docs.npmjs.com/about-two-factor-authentication/) on
   maintainer and registry accounts, protect recovery methods, verify access
   from a second authorized maintainer and review who can change release
   workflows, environments and tags. No shared credentials or long-lived
   automation token. Keep PR checks unable to publish.
3. Require a green protected revision, the nine release-smoke jobs, a clean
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
