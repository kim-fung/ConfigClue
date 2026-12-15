# Contributing

**Start with an issue, not a patch.** The source is under evaluation. No
project license or contribution terms have been approved. Please wait for
the owner to approve and document terms before sending code, documentation
patches or third-party material. A public repository is not a distribution
license. Follow the [code of conduct](CODE_OF_CONDUCT.md).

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

## Check an owner-approved change

Use Node 22+ and npm. After the clean install in the [quickstart](README.md),
run `npm test` to compile and run the guarded CLI regression suite. Run
`node tools/staging/check.mjs` to package and test an isolated, offline
installation and uninstall/reinstall cycle. `npm run bench` adds the cold
workloads. See [acceptance](docs/acceptance.md) for gates beyond a local run.

For a behavior change, include a minimal synthetic positive case, a negative
control or repair, and the applicable [provider evidence](docs/research/providers.md).
State scope, exclusions and untested platforms. Keep raw documents inside the
inspection boundary and never execute inspected content. Update documentation,
tests and schemas together. Dependencies must be pinned, reviewed and
installed without lifecycle scripts. Do not publish, upload fixture data or
check in archives. Passing checks does not authorize a release.
