# Does explaining a configuration add anything?

**2026-12-14: a narrower case than "another linter."** In [F01](cases.md)
the original alpha traced the selected **and displaced** Claude model to the same key
in two files, then showed a different Codex source and a different instruction
chain for the same launch directory. That combination is worth testing with
users. The name `explain`, source attribution, path applicability, duplicate
detection and cumulative Codex budget checks are **not** novel in this sample.
The review does not establish market uniqueness or that people will keep the
tool.

## ConfigClue RC2 replay

**2026-12-14, Windows, Node 24.22.3.** The [current harness](replay.mjs)
produced 20 guarded JSON reports across the [16 synthetic cases](cases.md)
using the local `configclue@0.2.0-rc.2` working build. Its CLI module
SHA-256 was `f357d8fa5189442911c0ed927d0542566b900cdddd0e5670539c8b54e5056ac4`
before and after replay. Each report matched the package name and version;
no guard or sentinel failure was observed.

F01 retained Claude's local `opus` and shadowed shared `sonnet`. F06 left
the project skill eligible and the user copy disabled. F09 excluded the
untrusted Codex project. F11 retained one disabled server per provider,
distinct from F01's empty MCP inventory; the Claude entry also pointed to
the disabling evidence. F12 now exposed two Claude permission contributions
as **candidates**, not a permission verdict. F13 reported two syntax errors
and partial coverage. F08 still left the lower project document unknown.
This checks the local CLI only. It does not rerun the proxy study, execute
external tools or certify the packaged release.

## What was actually compared

The comparison matrix below predates the ConfigClue rename. The alpha identified itself
as `agentlens`. Reproduce its observations with the
[original harness](https://github.com/kimttfung/ConfigClue/blob/710d60ac0d5aca0224e04698069b4db53cff4bb6/docs/research/replay.mjs)
and guard at the same commit. For the current CLI, use the
[ConfigClue replay instructions](cases.md) instead.

- **Observed 2026-12-14:** local alpha replay, Windows,
  Node 24.22.3, revision `710d60ac0d5aca0224e04698069b4db53cff4bb6`.
  All 14 local CLI modules matched the TypeScript output for that revision.
  SHA-256 of sorted CLI module names and bytes, each NUL-terminated:
  `0ac37ce196806ce906945a4fd2d672ec10f65dc07f9d0fb99cff85bd42f5384c`.
  16 baseline `compare` reports, two target variants and two F01 `explain`
  reports. Review the individual contributions, not just the summary count.
  The child process had a fresh environment and synthetic home, Node read
  permissions for the checkout and case, no write grant, and the
  [alpha acceptance guard](https://github.com/kimttfung/ConfigClue/blob/710d60ac0d5aca0224e04698069b4db53cff4bb6/tests/acceptance/guard.cjs) on common network,
  worker and subprocess APIs. No guard or sentinel failure was observed.
  This is not system-wide monitoring or validation of an installed package.
- **Static comparison, not executed:** for each pinned competitor, read the
  README, relevant source and test examples; apply the selected branches to
  the exact [same case manifest](cases.json). Entries are narrow predictions
  about those branches, not CLI transcripts, silence claims or total scores.
  The other tools often take a **scan root** rather than separate launch and
  target paths. Use `repo` as that root; only compare nested applicability
  where a tool represents it. Do not move a nested document to the root to
  make a check pass.
- **Not tested:** competitor builds, dependencies, defaults outside the
  reviewed paths, network behavior, complete reports, speed, installed
  release parity, real provider sessions and human outcomes. Public source
  retrieval was separate from fixture replay. No fully reviewed dependency
  closure or isolated offline competitor runtime was available, so **zero
  competitor binaries or tests were run**. No third-party code, fixture
  bodies or packages were incorporated. No code-reuse license clearance is
  implied.

## What changed on replay

**F11 now distinguishes disabled from absent.** In `710d60a` the MCP summary
retains each disabled declaration's source ID and reports `inactive.disabled: 1`
and `count: 0` per provider. Its difference is `observed; no eligible candidates`.
The F01 control has no MCP declarations: empty source lists, zero disabled,
the same zero candidate counts, but `not observed`. A count alone still
doesn't answer whether the file was found.

The first exploratory build was unpinned. The previous guarded build had
module digest `4a95c54cc1133734070cc5242fee7c1ffcbc2e68c5b517b938cb56a23f5f18d2`.
Both guarded replays used the same synthetic corpus and restrictions. The
alpha column in the main matrix describes only the final 20 alpha reports.

| Case | Exploratory build | Previous guarded build | Final guarded replay (`710d60a`) |
| --- | --- | --- | --- |
| F01 | Both Claude declarations visible in `explain`. | Model summary retained only the selected source. | Both source IDs retained, one eligible model and `inactive.shadowed: 1` for Claude. |
| F05 | Two candidates per provider. | Two candidates per provider. | Claude user candidate, project copy shadowed; both Codex copies remain candidates. This does not prove invocation. |
| F06 | Project selector disabled both copies despite the user's path exception. | User copy disabled, repo candidate. | Same: `user/disabled` and `project/candidate`. The user path rule restores only the repo copy. |
| F09 | Project model, instructions and MCP candidate remained despite explicit distrust. | Only user model and global guidance remained on the Codex side. | Same: `projectTrust: untrusted`, 14 bytes of global Codex instructions, no project MCP entry. This tests an exact synthetic root key, not aliases or all CWD lookups. |
| F11 | Both declarations were candidates. | Both entries disabled, but the summary discarded their sources and said `not observed`. | Both entries disabled, both sources retained in the summary, no eligible candidates. |

F11's per-entry reasons report a disable declaration, not which higher policy
or approval might apply. They do not distinguish Claude's project rejection
from Codex's server toggle by status alone. Inspect the provider and source
alongside the [field rules](providers.md); no server was contacted.

## Pinned evidence

Links point to the reviewed repository revisions, not moving default
branches. Dates are commit dates (UTC), not package publication dates.
All were accessed 2026-12-14. The first link in each row is documentation;
the remaining links are the source and test evidence for that column.

| Column / revision date | Scope and closest documented workflow | Source and examples inspected |
| --- | --- | --- |
| **A** [dennishavermans/agentfile](https://github.com/dennishavermans/agentfile/blob/4fea947a7939f54f07704569ea972377c9045870/README.md) `4fea947` / 2026-12-11 | `doctor`, `context <path> --excluded`, `explain <target> --at <path>`: explanations, applicability, ranking and other declarations. The closest overlap. | [Explain resolver](https://github.com/dennishavermans/agentfile/blob/4fea947a7939f54f07704569ea972377c9045870/packages/core/src/resolver/explain.ts), [test cases](https://github.com/dennishavermans/agentfile/blob/4fea947a7939f54f07704569ea972377c9045870/packages/core/__tests__/explain.test.ts), [settings](https://github.com/dennishavermans/agentfile/blob/4fea947a7939f54f07704569ea972377c9045870/packages/core/src/discovery/settings.ts), [instructions](https://github.com/dennishavermans/agentfile/blob/4fea947a7939f54f07704569ea972377c9045870/packages/core/src/discovery/instructions.ts), [imports](https://github.com/dennishavermans/agentfile/blob/4fea947a7939f54f07704569ea972377c9045870/packages/core/src/discovery/shared.ts), [skills](https://github.com/dennishavermans/agentfile/blob/4fea947a7939f54f07704569ea972377c9045870/packages/core/src/discovery/skills.ts), [MCP](https://github.com/dennishavermans/agentfile/blob/4fea947a7939f54f07704569ea972377c9045870/packages/core/src/discovery/agents-mcp.ts) |
| **B** [youssefsz/agentdoctor](https://github.com/youssefsz/agentdoctor/blob/a8c3a365c0ea3272eca87f917db0d88cb0e78d5e/README.md) `a8c3a36` / 2026-06-30 | `scan --format json --no-interactive`: repository readiness, facts, score evidence and recommendations. | [Finding IDs](https://github.com/youssefsz/agentdoctor/blob/a8c3a365c0ea3272eca87f917db0d88cb0e78d5e/docs/scoring.md), [file classification](https://github.com/youssefsz/agentdoctor/blob/a8c3a365c0ea3272eca87f917db0d88cb0e78d5e/crates/agentdoctor-engine/src/fs.rs), [skill metadata](https://github.com/youssefsz/agentdoctor/blob/a8c3a365c0ea3272eca87f917db0d88cb0e78d5e/crates/agentdoctor-engine/src/types.rs), [rules](https://github.com/youssefsz/agentdoctor/blob/a8c3a365c0ea3272eca87f917db0d88cb0e78d5e/crates/agentdoctor-engine/src/rules.rs), [fixture regressions](https://github.com/youssefsz/agentdoctor/blob/a8c3a365c0ea3272eca87f917db0d88cb0e78d5e/crates/agentdoctor-engine/tests/fixture_regressions.rs) |
| **C** [zhupanov/agent-lint](https://github.com/zhupanov/agent-lint/blob/1e28b956579226d09ee4950a48963c33a2152050/README.md) `1e28b95` / 2026-12-01 | `agent-lint --format json .`: platform-specific validation, locations and related documents. In particular, not just per-file lint. | [Activation](https://github.com/zhupanov/agent-lint/blob/1e28b956579226d09ee4950a48963c33a2152050/src/platforms.rs), [dispatch](https://github.com/zhupanov/agent-lint/blob/1e28b956579226d09ee4950a48963c33a2152050/src/validators/mod.rs), [config](https://github.com/zhupanov/agent-lint/blob/1e28b956579226d09ee4950a48963c33a2152050/src/validators/codex_config.rs), [selection and budget](https://github.com/zhupanov/agent-lint/blob/1e28b956579226d09ee4950a48963c33a2152050/src/validators/instruction_files.rs), [skills](https://github.com/zhupanov/agent-lint/blob/1e28b956579226d09ee4950a48963c33a2152050/src/validators/skills.rs), [settings and hook tests](https://github.com/zhupanov/agent-lint/blob/1e28b956579226d09ee4950a48963c33a2152050/src/validators/hooks.rs), [path fixture](https://github.com/zhupanov/agent-lint/blob/1e28b956579226d09ee4950a48963c33a2152050/tests/fixtures/instruction_files/bare_extension/AGENTS.md) |
| **D** [agentlint/agentlint](https://github.com/agentlint/agentlint/blob/f922222108dbc0bf7bc11b63f25097f7219eb86d/README.md) `f922222` / 2026-06-18 | `agentlint --json` from `@agentlinthq/cli`: scored readiness and fix suggestions. Not the similarly named Rust linter. | [Scan API](https://github.com/agentlint/agentlint/blob/f922222108dbc0bf7bc11b63f25097f7219eb86d/packages/cli/src/api.ts), [seeded tests](https://github.com/agentlint/agentlint/blob/f922222108dbc0bf7bc11b63f25097f7219eb86d/packages/cli/src/api.test.ts), [root lookup](https://github.com/agentlint/agentlint/blob/f922222108dbc0bf7bc11b63f25097f7219eb86d/packages/cli/src/rules/_helpers.ts), [discoverability rules](https://github.com/agentlint/agentlint/blob/f922222108dbc0bf7bc11b63f25097f7219eb86d/packages/cli/src/rules/discoverability.ts) |

## Same-input findings

Every row uses the [independent oracle](cases.md#independent-expected-results).
Only the **alpha** column is an observation. Other columns are **source
predictions** assuming ordinary readable fixture files, default checks and no
ignores. `?` = no answer established for that question in the reviewed paths,
not a negative feature claim. In D, `present` or `missing` refers only to
`agents-md-exists` at `repo`, not a provider selection or overall grade.

| Case | Alpha observed (`710d60a`) | A: agentfile | B: AgentDoctor | C: Agent Lint | D: agentlint |
| --- | --- | --- | --- | --- | --- |
| F01 model and switch | Both Claude declarations at 2:3 retained in the summary's source list, local selected; Codex 1:1, trust unknown. Instruction sources 2 vs 1; manual-only vs candidate skill. | Reads both JSON files, but `REPORTED_SETTINGS_KEYS` omits `model`. Recognizes manual-only and generic skill roots. | AD012 groups both `outline` names; AD014 notices local file. | Validates local JSON and project TOML; paired model trace ? | Present; short-file warning. |
| F02 launch vs target | 3 Claude launch inputs plus a candidate only with target; Codex 2 selected docs in both runs, nearer model selected. | Hierarchical regular and local docs; `context` is path-oriented. | Root docs match `detect_agent_file`; nested paths differ from those keys. | Recursive selection chooses app override; also evaluates subdirectory chains. | Present, independent of target. |
| F03 import limit | Root plus 4 imports; partial, AL1004. | Ignores inline and fenced examples; checks relative imports. Depth limit ? | Root Claude file classified; hops ? | Four-hop boundary ? | Missing. |
| F04 fallback | Claude regular candidate, Codex override selected. | `discoverAgentsMd` looks for regular name. | Canonical root exists. | Root override activates Codex selection and wins. | Present; shim check fails despite possible Claude fallback. |
| F05 collisions | Claude personal candidate shadows project copy; Codex retains both candidates. Duplicate notices plus AL3202. | Both repo skill directories recognized, not the sibling home in the scan. | AD012 groups same-name repo copies. | Both repo skill roots checked. | Missing. |
| F06 selector order | Home copy disabled, repo candidate. | Repo `.agents` skill classed generic; selector order ? | Repo skill fact and config path; selector result ? | Repo metadata checks; user-rule order ? | Missing. |
| F07 cap | Global 13 separate; project 4, 1 truncated, 0 excluded. | Regular nested documents discovered; exact cut ? | Root doc present; byte cut ? | Cumulative budget branch reports app at 4/5 used and sub at 5/5. | Present; measures lines. |
| F08 blank override | Global regular selected; project regular **unknown**, less precise than pinned loader. | Regular document discovered. | Root regular counts. | Project selection takes override before content check. | Present; measures regular. |
| F09 distrust | Explicitly untrusted; user model and global instructions, no project MCP. | Regular file discovered; user trust ? | Root doc and config path detected. | Repo-local config checker sees TOML; actual trust ? | Present. |
| F10 hook sources | Two candidate maps each. Not handler or execution counts. | Shared and local hook groups parsed. | Shared settings classified as hooks, local as local settings; `.codex/hooks.json` is not a `.codex/hooks/` child. | Claude shared and local hook schemas checked. | Missing. |
| F11 MCP | `observed; no eligible candidates`: one disabled source and zero candidates per provider. Runtime unknown. | Wrapped project MCP definition recognized. | Both MCP config paths classified. | MCP validation dispatched; rejection vs disablement ? | Missing. |
| F12 mixed strategy | Model shadow/selection only; no permission verdict. | Reads project allow; settings collector excludes user file. | Shared file classified; rule precedence ? | User vs project outcome ? | Missing. |
| F13 bad JSON + TOML | Two AL1001s; model contributions unknown, coverage partial. | Invalid local JSON reaches AGF003. | AD014 is about location, not parse success. | `SettingsLocalInvalid` and `CodexTomlInvalid` branches. | Present. |
| F14 description | Claude candidate; Codex invalid, AL3101. | Missing description becomes empty in skill discovery. | AD011 for both; guidance, not proof of rejection by Claude. | Both frontmatter checks require nonempty description. | Missing. |
| F15 fallbacks | Codex selects 12 then 11 bytes, matching root team and app regular. | Regular app doc discovered; alternate names ? | AD001 for missing canonical root. | Configured order picks team then app regular. | Missing despite usable fallback. |
| F16 missing + cycle | AL1101 and AL1102; rule moves from unknown to candidate with target. | Relative missing import reaches AGF004; rule has a path scope. | Root Claude file detected; cycle ? | Claude configuration validation; cycle ? | Missing. |

**Interpretation.** A already provides node-level explanations, including
rank and other declarations. C already models the F07 budget and F15 fallback
sequence. B's duplicate suggestion can be useful even when two providers do
not share a namespace. D's missing-shim signal concerns portability, not
whether the current Claude plugin picked a file. These are different jobs.
F01 and F02 support testing a combined *why this value, what changes if I
switch here* workflow. F05, F08 and F12 also show why it should not be sold
as a runtime emulator. If an equivalent pinned workflow yields the same
two-source trace and provider delta with comparable effort, drop the
differentiation claim.

## Execution decision and reproducible checks

**Rechecked 2026-12-14. No external execution.** On the Windows evaluation
host, executable discovery found no Docker, Podman or nerdctl launcher, no
Cargo toolchain and no local launchers for these four tools. A matching
executable name would not have established a reviewed build. The CLI
manifests below identify entry points or direct dependencies, **not** a
reviewed dependency closure. The ConfigClue Node guard is not containment
for third-party code, native executables or build scripts. Neither an empty
home nor an offline package-manager flag closes that gap.

Here is a second check independent of any scanner. Count the indicated keys
in each of the 16 `files` maps in [cases.json](cases.json), **not** the
derived A/B variants. SHA-256 of the UTF-8, LF manifest:
`e491c7d5ee9094fd4e67e5ba969f12fa1833dea3be8542d58728a2c8bd0cae1a`.
These are **observed input counts**. The final column gives falsifiable
predictions from the [pinned sources](#pinned-evidence), not pass rates.

| Manifest | Recount from inputs | Smallest useful challenge to the prediction |
| --- | --- | --- |
| [A: agentfile CLI 2.10.0](https://github.com/dennishavermans/agentfile/blob/4fea947a7939f54f07704569ea972377c9045870/packages/cli/package.json) | 3/16 include both `repo/.claude/settings.json` and `repo/.claude/settings.local.json`: F01, F10, F13. | Check F01 for a model-specific trace naming both values and why one lost, not merely two source files. F10 controls for successful hook discovery; F13 for a broken local file. |
| [B: AgentDoctor CLI](https://github.com/youssefsz/agentdoctor/blob/a8c3a365c0ea3272eca87f917db0d88cb0e78d5e/crates/agentdoctor-cli/Cargo.toml) | 3/16 pair `outline/SKILL.md` under both repository skill roots: F01, F05, F14. | Check AD012 grouping across directories separately from AD011 in F14. A duplicate-name suggestion is not evidence of cross-provider shadowing. |
| [C: Agent Lint 4.0.9](https://github.com/zhupanov/agent-lint/blob/1e28b956579226d09ee4950a48963c33a2152050/Cargo.toml) | 11/16 include root `.codex/config.toml` or `AGENTS.override.md`; F03, F05, F12, F14 and F16 have neither. | In F07, verify both affected documents and ancestor-chain evidence, not just a size warning. In F15, check configured fallback order before inferring any omission. |
| [D: agentlint CLI 2.3.0](https://github.com/agentlint/agentlint/blob/f922222108dbc0bf7bc11b63f25097f7219eb86d/packages/cli/package.json) | 7/16 have `repo/AGENTS.md`: F01, F02, F04, F07, F08, F09, F13. | Contrast F04's canonical file with F15's usable fallback. Check `agents-md-exists` separately from the shim and short-file rules. |

To replace a prediction, first review the exact revision, locked dependencies,
build chain and selected command. Require a disposable offline environment
with no host mounts, credentials or sockets, read-only case trees, writable
scratch only, and enforced denial of child processes, package managers,
hooks and configuration execution. Verify isolation with inert controls.
Use the read-only workflows above against identical fresh trees and record
revision, artifact digest, platform, arguments, root/CWD, exit status and
sanitized per-case evidence. Stop on an unexpected access or execution
attempt. A missing prerequisite, incompatible scope or failed invocation
is **untested**, not a feature failure. No reranking is justified yet.

## No-contact usability protocol

**Human protocol not run.** The separate [agent-proxy exercise](proxy-study.md)
measures report reading, not human performance. No human participants,
recruitment, telemetry, signups, outreach or retention data. Both human
thresholds remain unmeasured. This protocol is for a
future separately authorized local study, not permission to start one.

1. Use ten independent, consenting developers, anonymous local slots only.
   Provide an isolated copy of F01 and the same short command reference,
   not this answer key. Counterbalance starting provider (five each). No
   network, personal checkout, real home or vendor account. Use an
   equivalent fresh variant with changed labels for any second tool; do
   not score a memorized second attempt as first discovery.
2. Prompt: "A teammate edited shared settings. Identify one unexpected
   result here, show what caused it, and say what would change in the
   other CLI." Time from revealing the task to the first correct, unaided
   explanation. Accept the local model override with both sources, or the
   different instruction chains with the import and selection reason.
   Require a correct cross-provider distinction; guessing, listing files
   or asserting a verified runtime model does not count.
3. **Discovery gate:** at least **7 of 10** succeed in **under 120 seconds**.
   Timeouts, hints and missing responses are not successes. Record only
   anonymous elapsed seconds, correctness, help used and error category.
4. **Retention gate:** at least **5 of the original 10** voluntarily keep
   the tool for a second task. Operational definition for this proposal:
   keep it available and independently use it again on a different synthetic
   case within seven days, evidenced by an optional local tally without
   reminders or callbacks. Nonresponse is not evidence of retention.
   Count this separately from satisfaction or stated intent.

Report raw counts and denominators, not a population estimate. If either
gate misses, inspect misread scope, hidden losing sources and ambiguous
trust labels before expanding provider coverage.
