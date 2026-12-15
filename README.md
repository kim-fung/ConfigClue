# AgentLens

**Why did the local model override the shared one? Why does Codex see
different instructions from Claude Code?** AgentLens traces a setting to
its source files and compares the two CLIs for the same launch directory.
It works offline, without launching either agent.

Provisional name. **Unpublished v0.1 alpha**, not a production release.
The package is private and unlicensed pending owner approval. There is no
registry install, account, telemetry or cloud service.

## Try it locally

**Do not use `npx agentlens` or `npm install agentlens`.** The npm registry
name belongs to an unrelated package. Use the checkout or local archive below.

Use Node.js 22 or later and npm in a trusted checkout. Building requires
the pinned dependencies; scanning and the installed demo need no network.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run build
node dist/cli.js demo
```

To install the actual executable, run `npm pack` in this checkout. In a
separate local npm project, substitute the absolute path to the resulting
archive (use native paths in PowerShell):

```sh
npm install --offline --ignore-scripts --no-audit --no-fund --no-save /path/to/agentlens-0.1.0-alpha.1.tgz
npm exec --offline -- agentlens demo
```

All runtime parsers are bundled. The examples below assume your installed
`agentlens` bin is on `PATH`; otherwise prefix it with `npm exec --offline --`
from the installation project. Remove with `npm uninstall --offline --ignore-scripts agentlens`.

The packaged demo has two intentional model declarations. Its Claude
`.claude/settings.json:2:3` sets `sonnet`; `.claude/settings.local.json:2:3`
sets `opus`. **AL2001** explains why `opus` is selected *among those files*.
Codex has a separate TOML layer and instruction chain. The demo never scans
your current directory. To explore its files from the source checkout,
run `node dist/cli.js explain setting:model --agent claude --cwd demo`.

## Trace a project

```sh
agentlens audit
agentlens explain setting:model --agent claude
agentlens explain AL2001 --agent claude
agentlens explain source:.claude/settings.json --agent claude
agentlens compare --agents claude,codex --cwd packages/api
agentlens compare --agents claude,codex --cwd packages/api --target src/index.ts --verbose
agentlens rules AL2101
agentlens audit --format json --out report.json
```

- **Audit** accepts a directory or `--cwd`, not both. By default the report
  shows agents with recognized sources. Repeat `--agent claude` and
  `--agent codex` to request explicit scopes. No Git repository is required.
- **Explain** accepts one rule ID, a finding fingerprint copied from audit,
  `setting:model` or `source:` followed by a project-root-relative path or
  displayed alias. Repeat the original scenario flags. Specify one `--agent`
  when both have a model. A source selector never opens arbitrary files.
- **Compare** shows instruction, skill, server and hook inventories and model
  declarations side by side. Equal counts do not mean equal contents.
  `--target` is a file relative to and within `--cwd`, not a launch directory.
  A potential match does not prove the file was accessed.
- **Rules** describes the 18 checks and manual review steps. **Demo** runs
  the same adapters against fixed synthetic inputs. Neither accepts personal
  or project scope flags. `--help` and `--version` do not scan.

Plain text is the default (no color, including with `--no-color`). Use
`--verbose` for the full trace or `--format json` for the [v1 schema](schemas/report-v1.json).
Only `--out` writes, relative to the invoking process. Existing files require
`--overwrite` and a safe, non-input destination. No fixes are applied.

## Interpreting results

`selected` is a **conditional static projection**, not the live model.
Unknown trust, session flags, policy, plugins and unsupported fields can
change behavior. A higher malformed layer leaves lower candidates unknown.
Activation is startup, conditional, on demand or inventory only. Context
counts are UTF-8 input bytes, **not tokens, cost or final prompt size**.
Paths use fixed names and opaque labels; `<level:1>` is the first directory
below the project root. No raw instruction text, commands or custom names
are printed. Reports still expose structure and counts.

Coverage is `none` (no supported files), `partial` (inspection gaps), or
`complete-for-declared-scope`, never proof that everything is configured.
`--include-user` opts into specific home locations; see [security and privacy](SECURITY.md)
before using it. No account file, auth store or environment override is read.

| Exit | Meaning |
| --- | --- |
| 0 | No finding reached the requested threshold; can include no coverage. |
| 1 | A finding reached `--fail-on error` (default) or `warning`. `none` disables this gate. |
| 2 | Invalid invocation, operational failure, or `--strict-coverage` with partial/no coverage. |

Operational errors go to stderr. `--config policy.json` explicitly selects an
in-project JSON file relative to the launch directory. Only the keys in this
[policy schema](schemas/policy-v1.json) are accepted; CLI flags take precedence.
It cannot authorize reads, enable user discovery, import code or change output.

```json
{"schemaVersion":"1.0","failOn":"warning","strictCoverage":true}
```

**Online source docs:** [compatibility and exclusions](https://github.com/kimttfung/agentlens/blob/main/docs/compatibility.md),
[architecture](https://github.com/kimttfung/agentlens/blob/main/docs/architecture.md),
[acceptance gates](https://github.com/kimttfung/agentlens/blob/main/docs/acceptance.md)
and [contributing](https://github.com/kimttfung/agentlens/blob/main/CONTRIBUTING.md).

No HTML, fixes, SARIF, hosted service, extra providers or package publication
in this version.
