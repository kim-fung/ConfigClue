# ConfigClue launch decision: hold production release

**2026-12-14.** [kimttfung/ConfigClue](https://github.com/kimttfung/ConfigClue)
is the canonical repository. The owner selected **ConfigClue**, lowercase
`configclue` for the CLI and npm package, and [Apache-2.0](../../LICENSE).
**@kimttfung** is the personal release owner. The candidate is
`configclue@0.2.0-rc.2`, not an approved npm release. Use the
[local quickstart](../../README.md#try-it-locally), not a registry install.
Neither the [alpha](../qa/staging.md) nor [RC1](../qa/rc-staging.md) results
qualify the renamed bytes. No production launch, npm publication, account or
trademark registration, campaign or outreach is authorized by this checklist.

## Preliminary name check

Checked 2026-12-14. These are dated discovery signals, **not** ownership,
availability, a reservation or legal clearance.

- The public [GitHub name query](https://api.github.com/search/repositories?q=configclue+in%3Aname&per_page=10)
  returned one repository, `kimttfung/ConfigClue`. The
  [name/description query excluding the owner](https://api.github.com/search/repositories?q=%22configclue%22+in%3Aname%2Cdescription+-user%3Akimttfung&per_page=10)
  returned zero. Neither covers all private, unindexed or similarly named tools.
- `npm view configclue name version --json` returned `E404` from the configured
  npm feed. A missing or inaccessible feed record doesn't show that npm
  will permit publication or that the owner controls the name.
- An indexed web search for `ConfigClue` and `Config Clue` did not surface
  an exact trademark record. No authoritative registry or similarity search
  was completed. Before a public launch, review similar marks and related
  software in the intended markets, including common-law uses. See
  [USPTO search guidance](https://www.uspto.gov/trademarks/search/comprehensive-clearance-search-similar-trademarks)
  and [WIPO database coverage](https://www.wipo.int/en/web/global-brand-database).

## Positioning to test

For developers switching between Claude Code and Codex in the same checkout:
**trace a model setting back to the files that supplied it, then compare
which instructions, skills, hooks and MCP declarations each CLI could see.**
Start with the [two-provider walkthrough](../research/cases.md). The result
is an offline explanation of selected inputs, not a live-session trace,
permission audit, secret scan or guarantee of identical behavior.

Show the losing source as well as the selected one. A count of zero can
mean disabled, not absent, as in the [local RC2 replay](../research/comparison.md#configclue-rc2-replay).
Don't claim uniqueness: the
[four pinned comparisons](../research/comparison.md) are source reviews,
not head-to-head executions. The [proxy study](../research/proxy-study.md)
tests reading prepared reports, not installation, human adoption or retention.

## Who can clear a hold

| Open decision | Evidence needed before proceeding |
| --- | --- |
| **Registry and name checks** | @kimttfung verifies the right to publish the exact `configclue` package, reviews outstanding name risks and confirms the package, bin, examples and links agree. Do not bootstrap a package or register anything without separate authorization. |
| **Publisher access and go/no-go** | The release owner verifies protected publishing identity, account recovery and authorized backup access, then explicitly approves the exact revision, signed tag, artifact digest and channel. Follow [release controls](../release/controls.md); a repository login is not npm authority. |
| **Package licensing** | Verify the selected Apache-2.0 license text, metadata and applicable third-party notices in the actual archive. Dependency licenses remain separate. See [contribution guidance](../../CONTRIBUTING.md). |
| **Candidate and support** | Release maintainer and independent QA attach checksums, clean install and rollback evidence, platform matrix, privacy and accessibility results for the same revision. Resolve or explicitly disposition gaps against the [acceptance gates](../acceptance.md) and [RC criteria](../qa/rc-criteria.md). Confirm a monitored private escalation route and named backup. |

**Do not infer approval from CI, repository visibility or an earlier build.**
Keep npm `private: true`. A later release still needs a separate recorded
go/no-go decision by the owner. On a privacy incident, unexpected execution
or digest mismatch, stop promotion and follow the
[withdrawal procedure](../release/staging.md#withdraw-and-recover-ac17).

## First channels, only after approval

1. **Repository first.** Publish owner-approved setup and removal instructions,
   a short synthetic before/after with a text alternative, exact version,
   known limits and a feedback route. Use the approved release channel for
   checksums, not a loopback preview URL.
2. **One relevant developer community next.** With moderator permission,
   share the same example in a CLI configuration or tooling discussion,
   disclose project affiliation and ask which source was hardest to identify.
   No unsolicited direct messages, bulk posting, tracking links or requests
   for real configuration. Pause expansion if the first channel exposes
   unresolved install or privacy problems.

## Feedback and evidence-gated roadmap

Use voluntary, synthetic issue reports only. Ask for version/platform, case
ID or invented files, CWD versus target, expected and observed status,
coverage and the first confusing line. Never solicit home files or raw
reports, even from a share export. Route suspected exposure privately per
[security guidance](../../SECURITY.md); do not quote the exposed text.
For routine reports, the maintainer acknowledges scope, reproduces in an
isolated copy, records a negative control, links the resolution and checks
the next candidate. Document unsupported behavior instead of guessing.

| Next decision | Gate |
| --- | --- |
| Refine the two-provider flow | Retest truncated lists, ambiguous counts and trust cues on the revised build. Preserve opaque labels. Add a regression case to each confirmed fix. |
| Widen evaluation | Separate authorization and consent for the [human protocol](../research/comparison.md#no-contact-usability-protocol). Require at least 7/10 correct unaided explanations in under two minutes and 5/10 voluntary repeat users within seven days. Report nonresponses and both denominators. Proxies cannot clear this gate. |
| Expand provider coverage or make comparative claims | First show repeated, independently reproducible gaps in the current scope. Require versioned official evidence, positive and negative fixtures and a privacy review for any new adapter. Require safely isolated, pinned direct comparisons before claiming superiority. |

Review aggregate feedback per candidate without telemetry or a participant
directory. If a gate misses, fix the observed problem or narrow the claim;
do not lower a threshold after seeing results.
