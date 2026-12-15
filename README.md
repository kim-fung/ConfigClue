<p align="center">
  <img src="docs/branding/configclue.svg" width="78" height="78" alt="">
</p>
<h1 align="center">ConfigClue</h1>
<p align="center">
  <strong>Know what your AI agent is configured to see.</strong>
</p>
<p align="center">
  Inspect, debug, and optimize your AI agent configuration.<br>
  One command. Claude Code and Codex.
</p>
<p align="center">
  <strong>Planned npm command — not yet published</strong><br>
  <code>npx configclue audit</code>
</p>
<p align="center"><a href="#try-it-locally">Local quickstart</a></p>

**Why did the local model override the shared one? Why does Codex see
different instructions from Claude Code?** ConfigClue traces a setting to
its source files and compares the two CLIs for the same launch directory.
It works offline, without telemetry or launching either agent.

**ConfigClue 0.2.0-rc.2 is available from source only.** The package
and executable are both named `configclue`. The npm package remains
private and unpublished. No account or cloud service is required.

## Try it locally

**Use the checkout or local archive below, not a registry install.**
The former npm name `agentlens` belongs to an unrelated package.

Use Node.js 22 or later and npm in a trusted checkout. Building requires
the pinned dependencies; scanning and the installed demo need no network.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run build
node dist/cli.js demo
node dist/cli.js demo --format html --out demo.html
```

Open `demo.html` locally. The interactive report shows `opus` selected
above the shadowed `sonnet` declaration, both at line 2, column 3.
Filter findings by provider and severity, follow the source trace and
compare startup and on-demand bytes. No browser opens automatically.
For a reproducible preview and capture, see the
[local release and preview instructions](https://github.com/kimttfung/ConfigClue/blob/main/docs/release/staging.md).

To install the actual executable, run `npm pack` in this checkout. In a
separate local npm project, substitute the absolute path to the resulting
archive (use native paths in PowerShell):

```sh
npm install --offline --ignore-scripts --no-audit --no-fund --no-save /path/to/configclue-0.2.0-rc.2.tgz
npm exec --offline -- configclue demo
```

All runtime parsers are bundled. The examples below assume your installed
`configclue` bin is on `PATH`; otherwise prefix it with `npm exec --offline --`
from the installation project. Remove with `npm uninstall --offline --ignore-scripts configclue`.

The packaged demo has two intentional model declarations. Its Claude
`.claude/settings.json:2:3` sets `sonnet`; `.claude/settings.local.json:2:3`
sets `opus`. **AL2001** explains why `opus` is selected *among those files*.
Codex has a separate TOML layer and instruction chain. The demo never scans
your current directory. To explore its files from the source checkout,
run `node dist/cli.js explain setting:model --agent claude --cwd demo`.

## Trace a project

```sh
configclue audit
configclue explain setting:model --agent claude
configclue explain AL2001 --agent claude
configclue explain source:.claude/settings.json --agent claude
configclue compare --agents claude,codex --cwd packages/api
configclue compare --agents claude,codex --cwd packages/api --target src/index.ts --verbose
configclue rules AL2101
configclue audit --format json --out report.json
configclue audit --format html --out report.html
configclue audit --format html --share --out summary.html
```

- **Audit** accepts a directory or `--cwd`, not both. By default the report
  shows agents with recognized sources. Repeat `--agent claude` and
  `--agent codex` to request explicit scopes. No Git repository is required.
- **Explain** accepts one rule ID, a finding fingerprint copied from audit,
  `setting:model` or `source:` followed by a project-root-relative path or
  displayed alias. Repeat the original scenario flags. Specify one `--agent`
  when both have a model. A source selector never opens arbitrary files.
  Use `setting:permissions` for Claude permission-list inventory or
  `setting:approval_policy` and `setting:sandbox_mode` for Codex declarations.
  These do not predict whether an action will be allowed.
- **Compare** shows instruction, skill, server and hook inventories and model
  declarations side by side. Equal counts do not mean equal contents.
  `--target` is a file relative to and within `--cwd`, not a launch directory.
  A potential match does not prove the file was accessed. For long chains,
  default text lists the first two sources and the last, with the number
  omitted between them; `--verbose`
  includes all of them. Missing, invalid, unsupported and disabled skills
  are not eligible candidates.
- **Rules** describes the 18 checks and manual review steps. **Demo** runs
  the same adapters against fixed synthetic inputs. Neither accepts personal
  or project scope flags. `--help` and `--version` do not scan.

Plain text is the default (no color, including with `--no-color`). Use
`--verbose` for the full trace or `--format json` for the [v1 schema](schemas/report-v1.json).
Only `--out` writes, relative to the invoking process. Existing files require
`--overwrite` and a safe, non-input destination. No fixes are applied.

**HTML is local, not a hosted service.** `audit` and `demo` require `--out`
for HTML. The full report includes redacted evidence, not a capture of
model input. Its filters need JavaScript; the findings and trace do not.
`--share` works only with HTML and produces a separate, script-free summary
with coverage, aggregate counts and known rule IDs. It does not post the
report or include per-source details. Review even aggregate reports before
sharing.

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
| 2 | Invalid invocation, operational failure, baseline coverage loss or `--strict-coverage` with partial/no coverage. |

## Local policy and CI

Operational errors go to stderr. `--config policy.json` explicitly selects an
in-project JSON file relative to the launch directory. Only the keys in this
[policy schema](schemas/policy-v1.json) are accepted; CLI flags take precedence.
It cannot authorize reads, enable user discovery, import code or change output.

```json
{
  "schemaVersion": "1.0",
  "failOn": "warning",
  "strictCoverage": true,
  "severities": { "AL2001": "warning" }
}
```

Use `info`, `warning` or `error` for a known rule. Security checks cannot
be downgraded. Optional `suppressions` is an array of up to 1,000 objects:
each requires one exact `fingerprint`, a private nonblank `reason` (up to
256 characters) and `expires` (`YYYY-MM-DD`, inclusive UTC). Suppressed
findings stay labeled in local reports but do not gate. Expired exceptions
are counted and ignored. `--ci` rejects suppressions and personal scope.
Review policy changes separately; an untrusted policy can change the gate.

```sh
configclue audit --format baseline --out base.json --fail-on none
configclue audit --ci --baseline base.json --fail-on warning
configclue audit --ci --format sarif --out findings.sarif
```

Baseline and SARIF are repository-only `audit` modes, without
`--include-user`. Save the [baseline](schemas/baseline-v1.json) inside
the project. Read it relative to the launch directory. Use the same checkout
and scenario: this is not a portable identity for a repository. At most
3,000 unique fixed-slot fingerprints are retained. Only new findings gate;
losing a previously inspected agent or dropping from complete to partial
or none, or partial to none, exits 2 regardless of `--fail-on`.
Opaque, nested or repeated findings marked `scan-only` cannot be suppressed
or matched across runs and are always treated as new. Do not reuse alpha IDs.

SARIF 2.1.0 includes unsuppressed results. Only actual fixed, root-relative
files receive artifact URIs. Private-path results remain in the log without
a fabricated location and may not appear in a code-scanning UI. No upload
or network call is performed.

## Upgrading from RC1

Replace the old executable name with `configclue` in scripts. The CLI
keeps `AL` rule IDs and eligible finding fingerprints. Existing complete
RC1 `agentlens-baseline` v1 files still work; new files use
`configclue-baseline`. Reports are not baseline inputs. JSON `tool.name`
and the SARIF driver are now `configclue`. Update SARIF consumers to use
`partialFingerprints["configclue/v1"]`.

**Online source docs:** [compatibility and exclusions](https://github.com/kimttfung/ConfigClue/blob/main/docs/compatibility.md),
[architecture](https://github.com/kimttfung/ConfigClue/blob/main/docs/architecture.md),
[acceptance gates](https://github.com/kimttfung/ConfigClue/blob/main/docs/acceptance.md)
and [contributing](https://github.com/kimttfung/ConfigClue/blob/main/CONTRIBUTING.md).

Automatic edits and previews, hosted services, additional providers and
registry publication are outside this release candidate.

## License

ConfigClue is licensed under the [Apache License 2.0](LICENSE).
Bundled dependencies retain their own licenses.
