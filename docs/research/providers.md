# What an offline inspector can explain

**Reviewed 2026-12-14.** Target: a fresh, local, interactive terminal session,
one working directory (CWD), ordinary checkout, built-in defaults unless a
case says otherwise. Not an IDE, SDK, cloud session, resumed session, linked
worktree, or a model's actual response. These are independent expectations, not
a list of implemented ConfigClue features. See the [shared cases](cases.md) and
[competitor review](comparison.md).

| Publisher | Version anchor (release date, UTC) | Evidence boundary |
| --- | --- | --- |
| Anthropic | [Claude Code v2.1.347](https://github.com/anthropics/claude-code/releases/tag/v2.1.347) (2026-12-14) | Rolling terminal docs, not a source or binary verification of this tag. |
| OpenAI | [Codex CLI 0.177.4](https://github.com/openai/codex/releases/tag/rust-v0.177.4) (2026-12-12) | Rolling local-client docs, supplemented by selected Rust source at [50c90d2](https://github.com/openai/codex/commit/50c90d2e9294930c2a5ee77eb106498f1e2a096e). |

All links below were reviewed on the date above. The guides are living
documents without a stable publication date in the retrieved text. Release
dates are not guide dates. **D** denotes a documented rule; **S** denotes
static reading of the pinned source, not a run. Neither vendor was run. Check
these links again before changing the target version, especially for trust,
aliases, built-in plugins and file locations.

**Interpretation.** Keep the source, scope, location, reason and any missing
input for each candidate. "Selected" means *among the supplied, eligible
layers for this field*. An unread higher layer, an unobserved policy, missing
trust, or a runtime override is not evidence of absence. A declared hook or
server is not proof that anything ran or connected. Never resolve environment
references, read account state, invoke commands, or follow external imports
to complete an explanation. A deliberate scan boundary is a coverage gap, not
a vendor rule.

## Claude Code

### Settings and permissions

**D** [Settings files and precedence](https://code.claude.com/docs/en/settings)
and [Configure permissions](https://code.claude.com/docs/en/permissions):

- Ordinary scalar such as `model` or `spinnerTipsEnabled`, highest first:
  managed settings, `--settings`, project local `.claude/settings.local.json`,
  shared `.claude/settings.json`, user `~/.claude/settings.json`. Strict JSON.
  Do not silently discard a malformed higher file: interactive handling can
  require a decision. `CLAUDE_CONFIG_DIR` can relocate user data.
- Shared settings come from the primary CWD, **not** a root-to-CWD walk.
  Since 2.1.211 project local normally lives at the Git root (main checkout
  for worktrees); Windows, non-Git, home-as-root and ownership exceptions
  keep it with shared settings. A legacy startup-directory local file can
  still contribute alongside the root local file; root wins for a repeated
  ordinary scalar. Launching in a subdirectory can change the inputs.
- An exported `ANTHROPIC_MODEL` overrides the file `model`; `--model` can
  override both. `ANTHROPIC_DEFAULT_MODEL` only fills an absent setting.
  Do not put all environment variables at one priority. Treat `env` contents
  as sensitive. A file value is not a live model ID.
- `permissions.allow`, `permissions.ask` and `permissions.deny` accumulate
  rules. For a given matching action, deny precedes ask precedes allow,
  independent of specificity. Repository allow rules have trust qualifications.
  `permissions.defaultMode` values `auto` and `bypassPermissions` are not
  honored from project or local files in this target. Don't extrapolate a
  union to all arrays: `fallbackModel` takes a whole ordered chain;
  `availableModels`, `modelPicker` and `modelSettings` have special rules.
  A list of rules alone is not an access decision.

### Instructions, imports and conditional rules

**D** [How Claude remembers your project](https://code.claude.com/docs/en/memory):

- Managed instructions, then `~/.claude/CLAUDE.md`, then project ancestors
  down to CWD (skip the filesystem root in the parent walk). Project forms
  include `CLAUDE.md` and `.claude/CLAUDE.md`; `CLAUDE.local.md` follows
  `CLAUDE.md` at the same level. Concatenate; never compute a winning sentence.
  Do not assume a Git root stops memory discovery or infer a tie-break for
  both project forms from the word "or". Descendant files are on demand,
  not startup input merely because the user supplied a target path.
- Markdown under `.claude/rules/` is recursive. Unscoped rules load at
  launch; `paths` frontmatter gates rules on matching file access. User
  rules precede project rules. `claudeMdExcludes` applies absolute-path
  globs, not to managed memory. The auto-memory `MEMORY.md` startup limit
  (200 lines or 25 KB) is **not** a hard `CLAUDE.md` cap.
- `@path` is relative to its containing file, not CWD; absolute paths are
  also recognized. Four import hops maximum. Escape spaces with a backslash;
  quoted paths, inline code and fenced code do not import. A project import
  outside CWD requires an interactive approval decision; user-scope imports
  differ. Flag cycles, missing files and boundary skips separately; the guide
  does not establish every cycle or repeated-path behavior.
- Native `AGENTS.md` support starts at 2.1.277 and depends on the built-in
  plugin. Default `claude-md-or-agents-md`: **any** project `CLAUDE.md`,
  `.claude/CLAUDE.md` or `CLAUDE.local.md` at CWD or above suppresses this
  fallback across the walk. User and managed memory and rules don't count.
  Otherwise `AGENTS.md` and `.claude/AGENTS.md` can load, but not
  `AGENTS.override.md`. Explicit imports are separate. The user, managed or
  `--settings` key `pluginConfigs["cc-plugin-agents-md@builtin"].options.instructionFiles`
  can instead choose `claude-md-and-agents-md`, `claude-md`, or `managed-only`;
  project and local files cannot choose it. The plugin ID changed in 2.1.285.
  Do not assert the default operated when the plugin/session is unknown.

### Skills, hooks and MCP

| D: official guide | Inputs and rule | Limit of the inference |
| --- | --- | --- |
| [Skills](https://code.claude.com/docs/en/skills) | `.claude/skills/<dir>/SKILL.md` at CWD and parents to repository root, plus personal `~/.claude/skills` and enterprise sources. Same directory name: enterprise > personal > project. Matching legacy `.claude/commands/` loses to a skill. Nested duplicates can be directory-qualified; plugin skills are namespaced. | A nested skill below launch CWD is normally on demand; sandbox and additional directories change discovery. Do not collapse all equal frontmatter names. |
| [Skill frontmatter](https://code.claude.com/docs/en/skills#frontmatter-reference) | Optional YAML starting on line one. `name` defaults to directory; directory can still invoke it. `description` recommended, not required. `disable-model-invocation: true` prevents automatic use; `user-invocable: false` prevents direct use. `paths`, `allowed-tools`, `disallowed-tools`, `hooks` and `skillOverrides` can change applicability. | Invalid YAML can load without fields. Record parse uncertainty, not guaranteed removal. Discovery does not load the body or run dynamic content. |
| [Hooks](https://code.claude.com/docs/en/hooks) | `hooks.<event>[]` groups have `matcher` and `hooks[]` handlers with `type` and type-specific fields, e.g. `command` or `url`. Groups **combine** across settings; plugin, skill and subagent hooks have further scopes. `disableAllHooks` outside managed policy cannot disable managed hooks. `allowManagedHooksOnly` restricts non-managed sources, with plugin exceptions. | Matcher, optional `if`, event, policy and trust can matter. Preserve registrations; don't infer invocation order or count, run matchers, or show payloads. |
| [MCP scopes](https://code.claude.com/docs/en/mcp) | Project `.mcp.json` uses `mcpServers`; user and project-private local definitions live in `~/.claude.json`, the latter under `projects[projectPath].mcpServers`, **not** local settings. Same server name: local > project > user, **whole definition**, not field merge. `managedMcpServers` can outrank these; plugin and connector matching uses endpoints, not just names. | `type`, `command`, `args`, `env`, `url`, `headers` describe transport/configuration, not connectivity. Treat values and substitutions as opaque. Do not open real account files for research. |
| [Project server approvals](https://code.claude.com/docs/en/mcp#project-server-approvals-and-workspace-trust) | Interactive project servers normally require approval. `enabledMcpjsonServers` and `enableAllProjectMcpServers` in a checked-in project file do not self-approve an untrusted workspace. `disabledMcpjsonServers` rejects named project definitions. | Approval, rejection, project disablement, policy and connectivity differ. Headless behavior is not the interactive default. |

## Codex CLI

### Configuration and trust

**D** [Config basics](https://learn.chatgpt.com/docs/config-file/config-basic)
and [Advanced configuration](https://learn.chatgpt.com/docs/config-file/config-advanced):
CLI flags / `--config` > trusted `.codex/config.toml` layers (closest CWD
wins) > selected `$CODEX_HOME/<profile>.config.toml` > user
`$CODEX_HOME/config.toml` > cloud defaults > system > built-ins. Default
`CODEX_HOME` is `~/.codex`. Since 0.134.0 the old `[profiles.*]` and top-level
`profile` are not the selection mechanism. Enforced requirements constrain
values; they aren't another default layer.

`model`, `approval_policy`, `sandbox_mode`, `project_doc_max_bytes` and
`project_doc_fallback_filenames` are distinct fields. Relative project
configuration paths anchor at the containing `.codex` directory. Even trusted
project config cannot set e.g. `model_provider`, `model_providers`, `notify`
or `otel`. Untrusted project `.codex` layers, including hooks and rules, are
skipped; user/system layers remain separate. Don't infer trust from the
existence of a file or a repository's assertion about itself.

**S** [Trust lookup](https://github.com/openai/codex/blob/50c90d2e9294930c2a5ee77eb106498f1e2a096e/codex-rs/config/src/project_trust.rs):
the active project lookup checks CWD before repository root, canonical
before original path within each, with Windows ASCII case normalization.
A missing `projects.<path>.trust_level` is not proof of explicit trust or
distrust. [TOML overlay](https://github.com/openai/codex/blob/50c90d2e9294930c2a5ee77eb106498f1e2a096e/codex-rs/config/src/merge.rs)
recurses through ordinary tables, replacing non-tables including arrays;
there are field exceptions and separate loaders. This helper alone does not
establish a final MCP, skills or hooks runtime result.

### Instruction chain and budget

**D** [Custom instructions with AGENTS.md](https://learn.chatgpt.com/docs/agent-configuration/agents-md):
at launch take the first non-empty global `AGENTS.override.md` or `AGENTS.md`
in Codex home. Walk project root to CWD inclusive, at most one file per
directory: `AGENTS.override.md`, `AGENTS.md`, then configured fallback names
in order. The default marker is `.git`; `project_root_markers = []` or no
root means CWD only. Later guidance has prompt priority, not deletion of
earlier files. Default `project_doc_max_bytes` is 32 KiB (32,768 bytes).

**S** [0.177.4 instruction loader](https://github.com/openai/codex/blob/50c90d2e9294930c2a5ee77eb106498f1e2a096e/codex-rs/core/src/agents_md.rs)
clarifies where the guide is incomplete:

1. `load_project_instructions` returns no **project** instructions on explicit
   untrusted state or zero budget. Do not project this gate onto global guidance.
   `agents_md_paths` derives markers from non-project configuration.
2. `candidate_filenames` filters duplicate and invalid filenames.
   `select_instruction` takes the first regular file before reading its
   content. A blank project override can suppress its sibling even though
   `read_agents_md` then omits the blank text. Don't generalize the global
   first-non-empty rule to project directories.
3. For one environment, truncate the next file to remaining **raw bytes**,
   decode lossily, omit whitespace-only text, and charge the bytes of
   nonblank contributions. Stop at zero. Global text and separators are
   separate. Distinguish partial inclusion from a later fully skipped file;
   counting characters, tokens or the joined prompt gives different answers.

### Skills, hooks and MCP

| Evidence | Inputs and rule | Limit of the inference |
| --- | --- | --- |
| **D** [Build skills](https://learn.chatgpt.com/docs/build-skills) | `.agents/skills` from CWD to repository root, `$HOME/.agents/skills`, `/etc/codex/skills` and bundled skills. `SKILL.md` requires `name` and `description`. Equal names need not merge or shadow; both can appear. `agents/openai.yaml` with `policy.allow_implicit_invocation: false` preserves explicit invocation. | Not Claude's `.claude/skills`. Discovery is not initial prompt inclusion: CLI 0.176.0+ omits descriptions by default; catalog budget is separate from project docs. The vendor can follow skill links; a bounded inspector need not. |
| **D + S** [Skills guide](https://learn.chatgpt.com/docs/build-skills#enable-or-disable-local-codex-skills), [rule collector](https://github.com/openai/codex/blob/50c90d2e9294930c2a5ee77eb106498f1e2a096e/codex-rs/config/src/skills_config.rs) | `[[skills.config]]` needs `enabled` and exactly one of `name` (all matching skills) or absolute `path` (one `SKILL.md`). Last matching rule wins, not most specific. The pinned collector uses user and session-flag layers only; both/neither selectors are ignored. | A project `[[skills.config]]` entry is not proof of disablement. `[skills.bundled].enabled` is a **different** effective setting that can come from a trusted project. |
| **D** [Hooks](https://learn.chatgpt.com/docs/hooks) | System, user and trusted project `hooks.json` (standalone allowed) plus inline `[hooks]` tables. Event, `matcher`, nested handlers, `type`, `command`, `timeout` and `async` are distinct. Both formats in one layer load with a warning. Matching commands can run concurrently and duplicates can run twice. | Non-managed definitions need separate exact-definition trust. `command` and `mcp_tool` supported; `prompt` and `agent` are parsed but skipped. No inference of review, execution or success. |
| **D** [MCP, CLI surface](https://learn.chatgpt.com/docs/extend/mcp?surface=cli) | `[mcp_servers.<name>]` in user or trusted project TOML. Stdio `command`, `args`, `env`, `env_vars`, `cwd`; streamable HTTP `url`, `http_headers`, `env_http_headers`, `bearer_token_env_var`. `enabled = false` disables without deleting; `disabled_tools` filters after `enabled_tools`. `required` concerns startup readiness. | Do not reuse Claude's whole-entry winner, infer an available tool catalog, resolve headers, or assume a same-name entry on two providers represents the same service. |

**Recheck before widening scope:** managed policy combinations, non-default
plugin and profile state, linked worktrees, runtime approvals, conflicting
transports, symlinks and multi-environment discovery. Label unsupported cases
unknown rather than turning a documentation gap into a precedence rule.

## Version cross-check, 2026-12-14

No local `claude` or `codex` executable or command shim was found by the
Windows command lookup. No approved isolated, account-free vendor harness
was available. **Neither CLI, nor any upstream test, was run.** The following
additional primary-source checks concern selected behaviors only:

| Case | Versioned evidence read | Agreement and remaining uncertainty |
| --- | --- | --- |
| F04 | Anthropic's [2.1.277 release notes](https://github.com/anthropics/claude-code/blob/v2.1.277/CHANGELOG.md) record the introduction of the fallback; [2.1.347 changelog](https://github.com/anthropics/claude-code/blob/v2.1.347/CHANGELOG.md) anchors this review. | The conditional regular-file candidate fits the documented fallback. Release notes cannot attest that the built-in plugin loaded, or that the model followed it. |
| F06 | OpenAI's [0.177.4 skill tests](https://github.com/openai/codex/blob/50c90d2e9294930c2a5ee77eb106498f1e2a096e/codex-rs/config/src/skills_config_tests.rs), `later_path_rule_reenables_one_skill_disabled_by_name` and its reverse-order counterpart. | The name disable followed by one path exception leaves one copy disabled, consistent with the [guarded observation](comparison.md#what-changed-on-replay). Separate session flags could change the outcome. |
| F07, F08 | OpenAI's [0.177.4 instruction tests](https://github.com/openai/codex/blob/50c90d2e9294930c2a5ee77eb106498f1e2a096e/codex-rs/core/src/agents_md_tests.rs), `total_byte_limit_truncates_later_project_docs`, `merges_existing_instructions_with_agents_md` and `zero_byte_limit_disables_docs`. | The 4 + 1 + 0 project-byte result, with global separate, fits those budget checks. They do not resolve the blank-override edge: F08 remains less precise than the pinned loader. |

These checks strengthen attribution, not empirical vendor parity. A future
parity run needs an independently isolated version-matched native **data**
export or a documented offline introspection mode that cannot run project
extensions. Compare source membership, order, contributing bytes and explicit
exclusions, not generated prose. Without those conditions, leave parity open.
