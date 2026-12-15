# Contributing

The source is under evaluation. No open-source license or contribution
terms have been approved; coordinate with the owner before submitting code.
Send only synthetic reproductions, never a real project report or home files.
For sensitive concerns, follow [SECURITY.md](SECURITY.md).

Use Node 22+ and npm. After the clean install in the [quickstart](README.md),
run `npm test` to compile and run the guarded CLI regression suite. Run
`node tools/staging/check.mjs` to package and test an isolated, offline
installation and uninstall/reinstall cycle. `npm run bench` adds the cold
workloads. See [acceptance](docs/acceptance.md) for gates beyond a local run.

For a behavior change, include a minimal synthetic positive case, a negative
control or repair, and the applicable provider evidence. Keep raw documents
inside the inspection boundary. Update documentation, tests and schemas
together. Dependencies must be pinned, reviewed and installed without
lifecycle scripts. Do not publish, upload fixture data or check in archives.
