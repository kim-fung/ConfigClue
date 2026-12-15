# Working on AgentLens

- Use Node 22+ and npm. Keep the single ESM package private. Preserve the
  strict TypeScript build, lockfile and explicit package contents.
- Run `npm ci --ignore-scripts --no-audit --no-fund` on a clean checkout,
  then `npm test`. `node tools/staging/check.mjs` checks the installed
  artifact. `npm run bench` measures both acceptance workloads.
- Use temporary synthetic fixtures and isolated homes. Never invoke provider
  CLIs, Git, hooks, shell commands, MCP, plugins or network services from
  scanner code. Do not test with real personal configuration.
- Keep discovery inside SafeFS. Never render raw strings, parser messages,
  paths or hashes of private inputs. Preserve source IDs and locations.
  Unknown behavior stays unknown; do not invent cross-provider equivalence.
- Document each supported semantic with its official evidence, baseline,
  date, exclusions and a regression case. Update the schemas when the public
  report contract changes. Keep generated files and archives out of Git.
