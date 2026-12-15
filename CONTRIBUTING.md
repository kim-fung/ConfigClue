# Contributing to ConfigClue

**Start with an issue** in [kimttfung/ConfigClue](https://github.com/kimttfung/ConfigClue)
to agree on scope before a patch. ConfigClue is licensed under the
[Apache License 2.0](LICENSE). Section 5 covers contributions intentionally
submitted for inclusion. Submit only material you have the right to
contribute. Identify third-party material, its source, terms and required
notices for review. Follow the [code of conduct](CODE_OF_CONDUCT.md).

## Report a problem

Search existing issues first. For a bug, give the CLI version, OS family,
Node major, flags, synthetic launch directory and target, expected result,
observed result, exit status, coverage and relevant rule ID. An invented
two-file example or a [case ID](docs/research/cases.md) is better than a
project dump. For provider behavior, include the terminal client version,
official link and date checked. Separate what the documentation says from
what you observed. An unknown result is worth reporting, too.

Never attach a real configuration, report, home path, command history,
credential or screenshot of a private checkout. Redaction is not anonymity.
For sensitive concerns, **do not open a public issue**; follow
[SECURITY.md](SECURITY.md). For conduct reports, see the
[private reporting process](CODE_OF_CONDUCT.md#raising-a-concern).

Maintainers first check for accidental disclosure. For ordinary issues,
record whether the example reproduces, ask for only the missing synthetic
input, and link a regression case or explain the unsupported scope when
closing. A new version or a smaller counterexample can reopen the question.
There is no guaranteed response time.

## Check a change

Use Node 22+ and npm. After the clean install in the [quickstart](README.md#try-it-locally),
run `npm run lint`, `npm run typecheck` and `npm test`. Run
`node tools/staging/check.mjs` to package and test an isolated, offline
installation and uninstall/reinstall cycle. `npm run bench` adds the cold
workloads. See [acceptance](docs/acceptance.md) for gates beyond a local run.

Use **ConfigClue** in prose and `configclue` for the executable and npm
package. Test from the checkout or a verified local archive, not a registry
lookup. Keep existing `AL` rule IDs and validated v1 baseline inputs stable.
Use the [guarded replay](docs/research/cases.md) for provider changes.

For a behavior change, include a minimal synthetic positive case, a negative
control or repair, and the applicable [provider evidence](docs/research/providers.md).
State scope, exclusions and untested platforms. Keep raw documents inside the
inspection boundary and never execute inspected content. Update documentation,
tests and schemas together. Dependencies must be pinned, reviewed and
installed without lifecycle scripts. Do not upload private reports or check
in archives. Passing checks does not authorize publication. The release
owner is @kimttfung; see the [release gates](docs/launch/readiness.md).
