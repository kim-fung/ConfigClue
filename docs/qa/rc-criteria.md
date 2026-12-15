# ConfigClue: independent RC acceptance criteria

RC01-09 were defined before the `0.2.0-rc.1` exercise. The additional
transition gates below apply to `0.2.0-rc.2`. These are requirements, not
results. [Alpha](staging.md) and [RC1](rc-staging.md) are historical records.
Keep [AC01-17](../acceptance.md) except where the new scope explicitly adds
HTML, share, SARIF, baseline and policy behavior. Use only synthetic data.

| ID | Pass condition |
| --- | --- |
| RC01 | Compare five instruction sources. Show the first two, two omitted, and the nearest; verbose names all five in order. Missing `SKILL.md` is undiscoverable with AL1004 and an opaque location, distinct from absent, malformed, restricted and enabled controls. |
| RC02 | A fixed-source finding survives unrelated earlier sources and line drift with the same fingerprint. Different findings stay distinct. Private names, values and paths are not fingerprint inputs. |
| RC03 | Baseline is an explicit repository-only file. Unchanged fixed findings do not gate; new findings do. Losing a provider exits 2 even at unchanged aggregate coverage. Replacing an opaque missing skill must not inherit baseline or suppression status. Reject malformed baselines, home inclusion and unsafe overwrites. |
| RC04 | Explicit policy alone can promote a rule or suppress a single fingerprint with reason and expiry. CLI flags win. Other findings remain visible; CI rejects suppressions. Invalid policy cannot broaden discovery or write files. |
| RC05 | SARIF 2.1.0 preserves rule, level, one-based location and fingerprint. Only real fixed repo-relative file names may appear as URIs. Private-path findings survive without file locations. No personal scope. |
| RC06 | New files read correctly on first and repeated audit. Long Unicode paths, invalid bytes, deep input and unsupported aliases do not crash or disclose data. No unintended writes. Skip hard links, junctions or symlinks and supported special files before reading. Reject unsafe overwrite and file size changes between metadata and open; no parent-directory race guarantee. |
| RC07 | Demo and audit support explicit offline HTML files and HTML-only share. Private canaries, commands and embedded markup never escape. Share excludes per-source paths and locations, including from hidden content. Exports obey explicit overwrite and input protection. |
| RC08 | Render only verified synthetic reports offline. No external requests. Exercise keyboard navigation, focus, labels, filters, anchors, print, reduced motion, 320 px reflow and text contrast (4.5:1 regular, 3:1 large). Record untested modes. Browser evidence or simulated users do not qualify as real assistive technology or human research. |
| RC09 | Retain checksum, isolated offline install, guard controls, previous regression suite, uninstall and clean-slot restore. Require a new live artifact, digest and source pin for release evidence; a local archive alone does not qualify. |
| RC10 | Verify private `configclue@0.2.0-rc.2`, one `configclue` executable, shipped Apache-2.0 `LICENSE`, working local documentation targets and exact `kimttfung/ConfigClue` repo links. Human output uses ConfigClue; machine identifiers use `configclue`. Keep all 18 AL rule IDs. |
| RC11 | Emit only `configclue-baseline` v1. Honor strictly valid historical v1 baselines without rewriting them. Reject prior reports, incomplete provider lists, malformed inputs and scan-only waivers. Provider loss and new findings must still gate. |

## Reproduce

Use Node 24 and its bundled npm. Run in a clean checkout with `$archive` set to
a local `.tgz`, `$url` to the loopback **tarball** URL, and `$sha` from a separate
trusted handoff. Never install by registry name. The first two commands require
no extra packages; CI should use the second with file links enabled.

```powershell
node .\tests\acceptance\stage.mjs --self-check
node .\tests\acceptance\stage.mjs --file $archive $sha --links --rc
node .\tests\acceptance\stage.mjs $url $sha --links --rc --browser
```

The harness targets RC2, including its `configclue` npm shim. `--rc` is
retained for the staging workflow. `--links` requires permission
to create local test links. Unix also uses `mkfifo` outside the scanner.
`--browser` requires an existing Edge (Windows) or Chrome installation and
`playwright-core` (tested with 1.56.1). Set `NODE_PATH` to the isolated driver's
`node_modules` folder if needed. `CONFIGCLUE_QA_CHANNEL` selects a different
installed browser channel. The driver uses a disposable headless context
offline, with no user profile, no external navigation and no saved reports.
`--self-check --browser` exercises only a synthetic control. Missing browser
evidence, real assistive technology, full SARIF schema validation, human
testing, load and platform coverage must be reported separately from case totals.
