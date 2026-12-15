# ConfigClue compatibility manifest: local-files-v1

Reviewed **2026-12-14**. This manifest describes the unpublished 0.2.0-rc.2
for fresh, local terminal sessions. Version anchors: [Claude Code 2.1.347](https://github.com/anthropics/claude-code/releases/tag/v2.1.347)
(rolling documentation only) and [Codex CLI 0.177.4](https://github.com/openai/codex/releases/tag/rust-v0.177.4)
(documentation and selected pinned source). **Neither vendor was executed.**
These are evidence anchors, not a verified version range. The actual installed
versions and runtime results are unknown. See the [evidence ledger](research/providers.md)
and [synthetic cases](research/cases.md). IDs below identify those cases.

## Claude Code CLI

| Surface | Supported inference | Boundaries and fixtures |
| --- | --- | --- |
| [Settings](https://code.claude.com/docs/en/settings) | Ordinary `model`: optional user settings, launch-directory shared JSON, legacy launch-local JSON, then root-local JSON for ordinary non-Windows Git checkouts. | Windows and non-Git use launch-local only. Assume ordinary ownership; no linked-main-checkout traversal. Policy, environment, flags and session are unknown. F01, F02, F12, F13. |
| [Memory](https://code.claude.com/docs/en/memory) | User `~/.claude/CLAUDE.md` if opted in, then `CLAUDE.md`, `.claude/CLAUDE.md` and `CLAUDE.local.md` from the boundary toward launch. Descendants on the supplied target path are conditional. | Inventory both project forms without claiming an undocumented tie-break. No ancestor reads above the boundary, auto-memory, exclusion evaluation or managed input. F02, F03, F16. |
| [AGENTS.md fallback](https://code.claude.com/docs/en/memory#agents-md) | If no project Claude memory is observed on that launch chain, `AGENTS.md` and `.claude/AGENTS.md` are conditional candidates from 2.1.277. Never infer `AGENTS.override.md` fallback. | Built-in plugin availability, mode and external ancestors unknown. User memory and rules do not suppress this fallback. F04. |
| [Rules and imports](https://code.claude.com/docs/en/memory) | Recursively inspect `.claude/rules/*.md`; `paths` is conditional. Recognize literal project `@` Markdown/text references relative to the importer. Skip fenced and inline code, stop after four hops. | Only a conservative literal subset: ASCII path segments and escaped spaces. No arbitrary home, remote or code reads. Path matching recognizes literal paths, simple extension patterns and `**` subtrees; other activation is unknown. No full Markdown/glob engine. F03, F16. |
| [Skills](https://code.claude.com/docs/en/skills) | Immediate `.claude/skills/<dir>/SKILL.md` in eligible directories. Optional name defaults to directory. Optional description. Distinguish model invocation from direct invocation, reserved directories and personal-over-project directory precedence. | Never execute dynamic content. No commands directory, enterprise, custom plugin namespaces or synced content evaluation. Invalid metadata is not proof of runtime rejection. F01, F05, F14. |
| [MCP](https://code.claude.com/docs/en/mcp) and [hooks](https://code.claude.com/docs/en/hooks) | Project `.mcp.json` server maps and observed `disabledMcpjsonServers`; individual hook event maps in settings layers. | Inventory only. No account file, policy, matchers, trust dialogs, approval, command execution or connection. F10, F11. |
| [Permissions](https://code.claude.com/docs/en/permissions) | `setting:permissions` shows counts and file locations of `deny`, `ask` and `allow` lists, retaining both user and project observations. Matching deny precedes ask and allow. | No evaluation of actions, wildcards, modes, policy, sandbox or runtime permission. F12 and RC declaration-location regression. |

## Codex CLI

| Surface | Supported inference | Boundaries and fixtures |
| --- | --- | --- |
| [Config](https://learn.chatgpt.com/docs/config-file/config-basic) and [reference](https://learn.chatgpt.com/docs/config-file/config-reference) | Optional `~/.codex/config.toml`, then trusted `.codex/config.toml` from root to launch. Closest `model` wins among those files. Exact native cwd then root `projects` trust entries from opted-in user config can exclude the project. Inventory `approval_policy` (`on-request`, `never`) and `sandbox_mode` (`read-only`, `workspace-write`, `danger-full-access`). | Trust unknown otherwise; show conditional results. No canonical aliases, custom root markers, additional worktrees, profile, policy, flag selection or effective-permission claims. F01, F02, F09, F13 and RC declaration regression. |
| [Instructions](https://learn.chatgpt.com/docs/agent-configuration/agents-md) and [pinned loader](https://github.com/openai/codex/blob/50c90d2e9294930c2a5ee77eb106498f1e2a096e/codex-rs/core/src/agents_md.rs) | First nonempty global `AGENTS.override.md` or `AGENTS.md`. In each project directory: override, regular, then up to 16 configured plain Markdown basenames. Default project cap 32,768 bytes; global and separators excluded. Report partial or excluded files. | A blank project override can suppress lower choices in the pinned source despite prose guidance. Lower candidate stays unknown, not selected. Zero cap contributes no project bytes. Never expand Codex imports or rebase on `--target`. F02, F07, F08, F15. |
| [Skills](https://learn.chatgpt.com/docs/build-skills) and [pinned selector collector](https://github.com/openai/codex/blob/50c90d2e9294930c2a5ee77eb106498f1e2a096e/codex-rs/config/src/skills_config.rs) | `.agents/skills/<dir>/SKILL.md` in eligible user and project directories. Require name and description. Last matching user `[[skills.config]]` name or absolute file selector decides disablement. Project selectors do not override it. | Session flags unknown. Same-name candidates need not merge. Directory mismatch is an [Agent Skills portability check](https://agentskills.io/specification), not a claim that Codex rejects a skill. F05, F06, F14. |
| [MCP](https://learn.chatgpt.com/docs/extend/mcp) and [hooks](https://learn.chatgpt.com/docs/hooks) | `mcp_servers` declarations, explicit `enabled = false`, inline `hooks` and standalone `.codex/hooks.json` including optional user scope. | Server and hook event declaration counts, not handler or invocation counts. No resolution of commands, credentials, remote approval or applicability. F09, F10, F11. |

## What the checks mean

Run `configclue rules` for all IDs, confidence, severity, supporting links
and remediation. AL1001–1004 cover syntax, selected field types, duplicate
definitions and limits. AL1101/1102 cover supported literal references.
AL2001/2003 concern scalar precedence and unknown project trust. **AL2002
is intentionally absent:** there is no verified comparable cross-provider
setting in this subset. AL2101–2103 cover the Codex budget, a 16 KiB
startup heuristic and exact duplicate whole guidance files per agent.
AL3101/3102 and AL3201/3202 cover metadata, portability, collisions and
invocation restrictions. AL4101 checks the server map, command versus URL,
argument types and Codex enablement. AL5103 reports a credential-like field
name only, not a verified secret. AL5105 reports excluded unsafe references.

Strict JSON and TOML are required. Unknown settings are outside the declared
subset; `complete-for-declared-scope` does not certify a full vendor schema,
permissions policy, desktop/IDE/cloud behavior, native config parser or prompt.
ConfigClue does not honor custom environment homes, read `~/.claude.json`,
or inspect agent account state. Provider paths that follow symlinks may differ
from this deliberately narrower [file policy](../SECURITY.md).
The RC2 rename changes the executable and tool identifiers, not the provider
baseline. See the [v1 migration boundary](architecture.md#rc2-identity-boundary).

## Interpretation limits in the RC

- `--include-user` inspects only the default OS home locations. No custom
  `CODEX_HOME` or `CLAUDE_CONFIG_DIR`, `.git` file targets or worktree
  parent layers. A Git file marker creates a coverage gap. CLI versions,
  environment overrides and interactive history remain unknown.
- Positive target matches are conditional on access, supported nonmatches
  are excluded, and unsupported patterns remain unspecified. This is not
  a glob expansion over project files. The scan never opens a target merely
  to establish a match.
- A directory lacking `SKILL.md` gets an addressable, redacted missing source
  and AL1004, not an invalid skill or an absent skill root. Reserved and
  unsafe candidates, invalid metadata and explicit disablement remain
  separate. An alias is meaningful only within its report.
- JSON member positions are taken from the visitor. For ordinary TOML headers
  the recorded position is the first bracket; for simple assignments it is
  the key. Complex escaped/inline forms may identify only the enclosing
  table. Read both event maps and declarations as evidence, not proof of
  runtime registration, execution or policy approval.
