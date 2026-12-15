# ConfigClue changelog

## 0.2.0-rc.2 - unpublished

- Rename the product to ConfigClue and the local package and executable to
  `configclue`. No legacy command alias or registry install is provided.
- Update JSON, SARIF, HTML and CLI labels. Keep `AL` rule IDs and finding
  fingerprints. Accept fully validated RC1 v1 baselines as input and write
  only `configclue-baseline` v1. The SARIF fingerprint key is `configclue/v1`.
- Adopt Apache-2.0 and include the license in the offline archive. The
  package remains private; this change does not publish it.

## 0.2.0-rc.1 - unpublished

- Add portable offline HTML, an aggregate-only share report, repository
  SARIF 2.1.0, explicit policy overrides and a new-findings baseline.
- Distinguish omitted sources, missing manifests and inactive declarations.
  Trace hook events, permission-list categories and supported Codex settings.
  Show explicit distrust at the affected instruction comparison.
- Replace ordinal-derived fingerprints. Regenerate baselines and review
  waivers: opaque or ambiguous matches are now scan-only. Report v1 adds
  evidence, impact, confirmation and policy fields; old reports are not inputs.
- Strengthen the dependency lock to SHA-512 and reject changed descriptors
  without classifying routine Windows first-open timestamps as unsafe.

## 0.1.0-alpha.1 - unpublished

- Explain local model precedence and compare static Claude Code and Codex
  scenarios, including instructions, skills, MCP and hook maps.
- Add bounded offline discovery, 18 diagnostic checks, safe text and v1 JSON
  reports, explicit local threshold policy and a packaged synthetic demo.
- Runtime, policy and provider-version certainty are not claimed. Automatic
  edits, HTML and distribution are outside this alpha.
