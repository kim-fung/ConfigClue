# Working on ConfigClue

- Use Node 22+ and npm. Keep the single `configclue` ESM package private.
  Use ConfigClue in prose and `configclue` for the executable. Preserve the
  strict TypeScript build, lockfile and explicit package contents.
- Run `npm ci --ignore-scripts --no-audit --no-fund` on a clean checkout,
  then `npm run lint`, `npm run typecheck` and `npm test`.
  `node tools/staging/check.mjs` checks the installed
  artifact. `npm run bench` measures both acceptance workloads.
- Use temporary synthetic fixtures and isolated homes. Never invoke provider
  CLIs, Git, hooks, shell commands, MCP, plugins or network services from
  scanner code. Do not test with real personal configuration.
- Use `CONFIGCLUE_QA_GUARD` for the synthetic test harness. Keep existing
  `AL` rule IDs, fixed-slot fingerprints and validated v1 baseline inputs.
- Keep discovery inside SafeFS. Never render raw strings, parser messages,
  paths or hashes of private inputs. Preserve source IDs and locations.
  Unknown behavior stays unknown; do not invent cross-provider equivalence.
- Keep HTML offline. Build share summaries only from counts, known rule IDs
  and fixed labels; never filter a copy of the detailed report. Only fixed
  nonprivate discovery slots may bind across runs. Do not upload SARIF or
  infer GitHub display of unlocated results.
- Document each supported semantic with its official evidence, baseline,
  date, exclusions and a regression case. Update the schemas when the public
  report contract changes. Keep generated files and archives out of Git.
