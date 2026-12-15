<p align="center"><img src="docs/branding/configclue.svg" width="78" height="78" alt="ConfigClue logo"></p>
<h1 align="center">ConfigClue</h1>
<p align="center">
  <strong>Know what your AI agent is configured to see.</strong><br>
  Inspect, debug, and optimize your AI agent configuration.<br>
  One command. Claude Code and Codex.
</p>
<p align="center">
  <strong><a href="#try-it-locally">Local quickstart</a></strong> ·
  <a href="#compare-guidance">Compare</a> ·
  <a href="#trace-a-project">Explain</a> ·
  <a href="#local-policy-and-ci">CI</a>
</p>

<p align="center">
  <img src="docs/release/demo.svg" width="760" alt="Terminal excerpt from configclue demo --verbose. Shared sonnet is shadowed by local opus, both at line 2, column 3.">
</p>

**Why `opus`?** In the demo, Claude Code's local setting at
`.claude/settings.local.json:2:3` overrides `sonnet` at
`.claude/settings.json:2:3`. Editing only the shared file leaves `opus`
selected. A live session may have other overrides.

<p align="center">Offline scans · Read-only by default · No telemetry</p>

## Try it locally

**Source only · not published to npm**

Use Node.js 22+ and npm in a trusted ConfigClue checkout. Only the dependency
install may need network access. The synthetic demo never reads your project
or launches an agent.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run build
node dist/cli.js demo --verbose
```

To isolate the model decision, run
`node dist/cli.js explain setting:model --agent claude --cwd demo`.
The **AL2001** finding points to both declarations.

<details>
<summary><strong>Install the CLI from a local archive</strong> · 0.2.0-rc.2</summary>

**Planned npm command — not yet published:** `npx configclue audit`.
The package remains private. Don't install by registry name. The former
name `agentlens` belongs to an unrelated package.

Run `npm pack` in this checkout. In a separate local npm project, substitute
the absolute path to the archive (use native paths in PowerShell):

```sh
npm install --offline --ignore-scripts --no-audit --no-fund --no-save /path/to/configclue-0.2.0-rc.2.tgz
npm exec --offline -- configclue demo
```

All runtime parsers are bundled. To remove the local installation, run
`npm uninstall --offline --ignore-scripts configclue`.

</details>

## Compare guidance

In the same demo project, `CLAUDE.md` and one import are eligible for
Claude Code. For Codex, only `AGENTS.md` is eligible, assuming project
trust. The two instruction lists share **zero files**.

<p align="center">
  <img src="docs/branding/compare.svg" width="760" alt="Offline report excerpt. Claude Code has two eligible instruction sources and 102 startup bytes. Codex has one source and 60 startup bytes.">
</p>

Generate the full inspector from the checkout:

```sh
node dist/cli.js demo --format html --out demo.html
```

Open `demo.html` locally to filter findings, compare providers and follow
each source to its line and column. Nothing opens automatically.
The bars measure UTF-8 input bytes, not tokens or final prompt size.
Startup guidance totals 102 bytes for Claude Code and 60 for Codex.
On-demand skill bodies add 31 and 38 bytes respectively when used.

[Local preview and recovery guide](https://github.com/kimttfung/ConfigClue/blob/main/docs/release/staging.md)

## Trace a project

The examples assume `configclue` is on your `PATH`. For a local npm
install, prefix them with `npm exec --offline --` from the installation
project. If you built from source, use the absolute path to the CLI
when working in another project: `node /absolute/path/to/ConfigClue/dist/cli.js audit`.

**Find a setting and its overrides.** Start in the project directory:

```sh
configclue audit
configclue explain setting:model --agent claude
```

Follow an audit hint with the same launcher and working directory. For
example, after `node dist/cli.js audit ../sample`, run
`node dist/cli.js explain AL2001 --cwd ../sample` if AL2001 appeared.
Keep any original target, agent and user scope; paths are omitted from hints.
For the bundled fixture, use `node dist/cli.js demo --verbose` instead.

**Compare a nested directory.** `--cwd` sets the launch directory.
`--target` tests a file path inside it without changing that directory
or claiming the file was opened.

```sh
configclue compare --agents claude,codex --cwd packages/api
configclue compare --agents claude,codex --cwd packages/api --target src/index.ts --verbose
```

<details>
<summary><strong>More selectors, rule lookups and scope options</strong></summary>

```sh
configclue explain AL2001 --agent claude
configclue explain source:.claude/settings.json --agent claude
configclue rules AL2101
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
- **Compare** covers instructions, skills, MCP servers, hooks and model
  declarations. Equal counts do not mean equal contents. Long chains show
  the first two sources, the number omitted and the last source. Use
  `--verbose` to see all of them. Missing, invalid, unsupported and disabled
  skills are not eligible candidates.
- **Rules** describes the 18 checks and manual review steps. **Demo** runs
  the same adapters against fixed synthetic inputs. Neither accepts personal
  or project scope flags. `--help` and `--version` do not scan.

</details>

### Export a report

```sh
configclue audit --format json --out report.json
configclue audit --format html --out report.html
configclue audit --format html --share --out summary.html
```

Plain text is the default (no color, including with `--no-color`). Use
`--verbose` for the full trace or `--format json` for the [v1 schema](schemas/report-v1.json).
Only `--out` writes, relative to the invoking process. Existing files require
`--overwrite` and a safe, non-input destination. No fixes are applied.

For HTML, `audit` and `demo` require `--out`. The full report's filters
need JavaScript; its findings and trace do not. **`--share` is HTML-only.**
It builds a separate, script-free summary of coverage, counts and known rule
IDs without source details. Nothing is uploaded. Review it before sharing.

## Interpreting results

**Selected** means among the inspected files. Trust, session flags, policy,
plugins and unsupported fields can change behavior. A malformed higher
layer leaves lower candidates **unknown**. The trace distinguishes startup,
conditional, on-demand and inventory-only entries.

**Paths are redacted.** `<level:1>` means the first directory below the
project root. Reports omit raw instructions, commands and custom names,
but still expose structure and counts.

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

```sh
configclue audit --format baseline --out base.json --fail-on none
configclue audit --ci --baseline base.json --fail-on warning
configclue audit --ci --format sarif --out findings.sarif
```

Save a [baseline](schemas/baseline-v1.json) inside the project. Repeat
the same scenario to gate only new findings. Losing coverage or a previously
inspected agent exits **2**, even with `--fail-on none`. Baselines and
SARIF are repository-only. `--ci` rejects personal scope and suppressions.

<details>
<summary><strong>Policy example, exceptions and CI behavior</strong></summary>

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
are counted and ignored.
Review policy changes separately; an untrusted policy can change the gate.

Read the baseline relative to the launch directory. Use the same checkout:
this is not a portable identity for a repository. At most 3,000 unique
fixed-slot fingerprints are retained. Coverage falls when complete becomes
partial or none, or partial becomes none.
Opaque, nested or repeated findings marked `scan-only` cannot be suppressed
or matched across runs and are always treated as new. Do not reuse alpha IDs.

SARIF 2.1.0 includes unsuppressed results. Only actual fixed, root-relative
files receive artifact URIs. Private-path results remain in the log without
a fabricated location and may not appear in a code-scanning UI. No upload
or network call is performed.

</details>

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
