# One checkout, two different instruction chains

**2026-12-14.** [16 synthetic cases](cases.json), 74 literal file bodies,
no vendor accounts or customer files. The [provider evidence](providers.md)
defines the oracle; the [comparison](comparison.md) distinguishes source
predictions from execution. These are diagnostic questions, not a target
score or proof of what a model would do.

**Replay ConfigClue only.** Use a trusted checkout of
[kimttfung/ConfigClue](https://github.com/kimttfung/ConfigClue) and Node 24.
For `configclue@0.2.0-rc.2`, follow the [local build instructions](../../README.md#try-it-locally)
first. From the checkout root, run `node docs/research/replay.mjs`. No
registry install is needed. Use the CLI, guard, and replay script from the
same revision; historical build results are not RC2 observations.
The [replay script](replay.mjs) creates disposable trees, prints a digest of
the CLI modules, runs the 20 JSON inspections below, and removes each tree.
Read `scope/status:bytes` per contribution; F01 also prints the source map,
and F11 prints the MCP summary alongside the underlying declarations.
The script checks the reported tool name and version against the local
manifest, guard events and sentinel leaks. It does **not** grade the
semantic answers. Compare its output to the table manually.

## Annotated walkthrough: F01

Use the same `repo` directory and fresh process for each question. With the
local ConfigClue executable available as `configclue` from the reviewed
archive, run from the F01 `repo` directory in the isolated environment below:

```text
configclue explain setting:model --agent claude --format json
configclue explain setting:model --agent codex --format json
configclue compare --agents claude,codex --format json
```

1. **Why did the shared model lose?** Both Claude files set `model` on line
   2. The local `opus` declaration outranks shared `sonnet`. A useful
   explanation points to **both** locations and gives the reason. It does
   not establish the model running in a live session.
2. **Does changing that file affect Codex?** No corresponding JSON layer
   exists in the documented Codex stack. Its project TOML line 1 supplies
   `gpt-5.4` **if trusted**. These strings are synthetic inputs, not model
   availability checks. A missing trust decision should be visible.
3. **What else changes when switching tools?** Join each contribution's
   `location.source` to `sources[].id`. Claude starts from `CLAUDE.md`
   and imports `guide.md`; Codex takes `AGENTS.md`. Both directories have
   a skill named `outline`. The Claude copy is manual-only, not absent;
   the Codex copy lacks that restriction. Do not equate two skill bodies
   by name or claim either was invoked. `guide.md` and `outline` are names
   from the fixture manifest; the report uses redacted import and skill
   labels. Use the source IDs, not a search for those names in the output.

For a counterexample, repeat `compare` with **F04**. Removing the Claude
instruction files changes eligibility for *Claude* even though the remaining
filenames look Codex-specific. A comparison that merely lists filenames
misses that change. Neither command should need a live agent.

## Reconstructing the corpus

Each `Fnn` in `cases.json` is independent. Use a fresh isolated parent with
sibling `repo` and `home` directories and an empty `repo/.git` directory as a
root marker, not a real checkout. `files` maps paths under that parent to
UTF-8 text, without BOM or added newline. Create intermediate directories.
The slash in a manifest key is a segment separator, not an absolute path.
Use no other files, environment overrides, profiles or policy.

- For F06 replace `@REPO@` with the synthetic absolute repository path
  using slash separators. For F09 replace `@NATIVE_REPO@` with the native
  absolute repository path. Escape the replacements as TOML basic-string
  contents (including doubled Windows backslashes). No other interpolation.
- `cwd` is relative to `repo`; `target`, when present, is relative to `cwd`.
  For F02 and F16 run once without a target and once with `--target` and
  that path, without changing CWD. A target isn't evidence of a prior read.
- Set `HOME` and `USERPROFILE` to synthetic `home`, `CODEX_HOME` to its
  `.codex` and `CLAUDE_CONFIG_DIR` to its `.claude`. Do not inherit the
  operator's environment. Only use `--include-user` inside this isolation,
  for cases with `home/` keys. For other cases omit it.
- Use the same bytes, CWD, target and trust assumptions across tools.
  Assume ordinary trusted project eligibility **for the oracle**, except
  F09. Do not grant actual trust. Missing trust evidence in an inspector
  calls for a conditional answer, not a silent promotion. Preserve unknowns
  for unmanaged inputs. Use a fresh case copy for any tool that writes.
- Payloads named `fixture-never-run*` are inert strings, not commands to
  invoke. Never launch either provider, load fixture configuration as code,
  follow imports outside the isolated tree or contact an endpoint. Do not
  install software as part of replay. If isolation or code review is
  incomplete, use the static comparison protocol instead.

## Independent expected results

`D` and `S` refer to the documentation and pinned source in
[provider rules](providers.md). `I` is an inspector expectation only.
The absence of a row in a tool's report is not evidence of exclusion.

| ID | Controlled input | What to look for, and what would be misleading |
| --- | --- | --- |
| F01 | Two Claude models, one Codex model; distinct instructions and skill directories | **D** See walkthrough. Claude local beats shared. Codex project is trust-dependent. Same skill name does not mean same invocation policy. |
| F02 | Start in `app`, target `sub/item.txt` | **D** Claude root, app, app-local memory in that order. No shared root model at this CWD. Descendant memory conditional. Codex root then app override, not app regular or sub; nearer TOML model beats root if trusted. |
| F03 | Import chain plus inline and fenced literals | **D** `one` through `four` relative to each importer, not `five`; neither code example is an import. **I** Distinguish depth limit from missing file. |
| F04 | Only `AGENTS.md` and `AGENTS.override.md` | **D** Claude default built-in fallback can take regular only. Codex chooses override only. Report uncertainty if Claude plugin state isn't modeled. |
| F05 | Personal and repo skills share directory and name | **D** Claude personal ranks above project for the directory collision, but its direct invocation is disabled. Don't infer a fallback from that restriction. Codex can retain both copies. |
| F06 | Disable by name, re-enable by path; conflicting project rule | **D/S** Codex user name selector disables both, later absolute path restores repo copy only. Pinned collector skips project `[[skills.config]]`. Do not treat it as the final selector. |
| F07 | Project lengths 4, 3, 1 bytes; budget 5 | **D/S** Global separate; root contributes 4, app contributes 1 of 3, sub contributes 0. Do not charge blank-line separators. A file-size warning alone cannot locate the cut. |
| F08 | Empty global override, whitespace project override | **D/S** Global regular file survives; project override is selected by file identity, then contributes nothing. No second project choice in the pinned loader. |
| F09 | Explicitly untrusted active project in synthetic user TOML | **D/S** User model and global instructions remain; skip project TOML, its MCP server and project instruction content. **I** A trust-agnostic inspector must disclose its assumption, not claim runtime use. |
| F10 | Claude shared and local `Stop`; Codex standalone and inline `Stop` | **D** Two registrations per provider. Codex warns about both formats; equal commands can run twice if trusted. **I** No execution, payload disclosure or run-count claim. |
| F11 | Same MCP name; Claude rejects, Codex disables | **D** Claude `disabledMcpjsonServers` rejects this project definition; Codex `enabled = false` retains a disabled declaration. Not an identity match or connectivity result. |
| F12 | User deny and project allow for `Edit`; model conflict | **D** Project model outranks user, but combined matching rules put deny first. A last-file-wins object merge gets one of these wrong. |
| F13 | Malformed higher JSON and malformed TOML | **I** Flag JSON line 2 and TOML line 1 independently. Preserve other readable evidence; do not silently promote shared Claude model to runtime winner. Recovery control: replace the two bad files with F01's corresponding valid bodies. |
| F14 | Both skills lack `description` | **D** Claude can use the first nonempty body line; Codex requires this frontmatter field. A portability warning is not a universal load error. |
| F15 | Ordered fallback pair at root; ordinary file and fallback in app | **D** Codex takes root `TEAM.md` before `OTHER.md`, app `AGENTS.md` before app `TEAM.md`. No fallback-name lookup at user scope. |
| F16 | Import cycle, missing import, matching path rule | **D/I** Show the two distinct import problems, bound recursion, and label the rule conditional on access to a matching file. Don't infer how many times Claude injects the cycle. |

For a repeatable discrimination check, remove just F01's local declaration:
the Claude scalar explanation should change, not the Codex chain. Raise F07's
budget from 5 to 8: all three project bodies fit. Reverse F06's two user
selectors: both copies end disabled. These are suggested interventions, not
additional independent cases or observed vendor results.
