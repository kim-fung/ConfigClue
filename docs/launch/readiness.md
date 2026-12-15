# Launch decision: hold distribution

**2026-12-14.** This is an internal decision checklist, not an announcement.
The [verified alpha](../qa/staging.md) is a local evaluation build. No
registry release, public campaign, sign-up form or outreach is authorized.
The current registry name belongs to an unrelated package. Never recommend
installing it by name.

## Positioning to test

For developers switching between Claude Code and Codex in the same checkout:
**trace a model setting back to the files that supplied it, then compare
which instructions, skills, hooks and MCP declarations each CLI could see.**
Start with the [two-provider walkthrough](../research/cases.md). The result
is an offline explanation of selected inputs, not a live-session trace,
permission audit, secret scan or guarantee of identical behavior.

Show the losing source as well as the selected one. A count of zero can
mean disabled, not absent. Don't claim uniqueness: the
[four pinned comparisons](../research/comparison.md) are source reviews,
not head-to-head executions. The [proxy study](../research/proxy-study.md)
tests reading prepared reports, not installation, human adoption or retention.

## Who can clear a hold

| Open decision | Evidence needed before proceeding |
| --- | --- |
| **Name** | Owner approves an exact product and package name after checking registry ownership, project collisions and appropriate trademark review. Record the decision, then reconcile package metadata, bin, examples and links. A search miss is not clearance. |
| **Publisher** | Owner identifies the responsible organization and authorized maintainers, verifies scope control, recovery and protected release identity, and approves the exact artifact and channel. Follow [release controls](../release/controls.md); a repository login is not publishing authority. |
| **License and contributions** | Owner approves distribution and contribution terms, third-party notice review and the permitted scope of reuse. Record the approved text in the repository and package and update [contribution guidance](../../CONTRIBUTING.md) before accepting patches. |
| **Candidate and support** | Release maintainer and independent QA attach checksums, clean install and rollback evidence, platform matrix, privacy and accessibility results for the same revision. Resolve or explicitly disposition gaps against the [acceptance gates](../acceptance.md) and [RC criteria](../qa/rc-criteria.md). Confirm a monitored private escalation route and named backup. |

**Do not infer approval from CI, repository visibility or an earlier build.**
Keep the package private. A later release still needs a separate recorded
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
