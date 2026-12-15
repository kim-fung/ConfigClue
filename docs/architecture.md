# ConfigClue architecture: one offline inspection

The unit of work is a fresh local CLI scenario, not a reconstruction of a live
conversation. ConfigClue is a single Node ESM package. TypeScript checks the
internal contracts; the public [report](../schemas/report-v1.json),
[policy](../schemas/policy-v1.json) and [baseline](../schemas/baseline-v1.json)
contracts use draft-07 JSON Schema, tested
locally. A schema URI is an identifier, not a runtime fetch.

## Pipeline

1. `cli.ts` and `options.ts` validate arguments, normalize the scenario and
   read only an explicitly requested policy. No provider binaries, version
   probes or project-specific plugins are loaded.
2. `fs.ts` establishes the launch path, nearest Git marker and optional
   target, and owns all input and output capabilities. Each scan caches
   successful parent checks and file reads, including misses. The checkout
   must remain stable. Directory enumeration is confined to rules and
   immediate skill roots. Count and byte budgets are shared between agents.
3. `discovery.ts` constructs versioned adapter layers and assigns safe source
   IDs. `parse.ts` uses the JSON visitor for locations, ambiguity and bounds
   before strict JSON parsing; the TOML parser provides diagnostics and a
   bounded structural pass locates known keys. `frontmatter.ts` rejects YAML
   extensions and alias graphs before converting data. No remote references
   are evaluated.
4. `resolve.ts` projects the model by walking low-to-high layers in reverse.
   A higher unreadable layer blocks the lower value; the resolver does not
   fill missing input from a guessed default. `instructions.ts` preserves
   additive and first-per-level evidence, import edges and byte budgets.
   `inventory.ts` classifies skill candidates separately by agent and
   records permission categories, hook event maps and server declarations,
   never handler contents.
5. `rules.ts` attaches stable checks and remediation to one or more locations.
   Only fixed labels, allowlisted models and structural facts enter the public
   IR (`ir.ts`, `redact.ts`). `report.ts` assembles these records, never
   serializing the discovery object, private lookup map or parsed documents.
   It compares by file identity within the scenario, not by prompt text or
   command equality. `policy.ts` validates explicit local files, applies
   severity and suppression decisions, and compares eligible findings to the
   prior baseline. No suppression changes discovery or repairs coverage.
6. `render.ts` formats the safe projection. `html.ts` produces self-contained
   documents with hash-authorized fixed assets; share mode constructs an
   aggregate from the catalog rather than hiding detail rows. `sarif.ts`
   projects fixed repository coordinates into SARIF 2.1.0. The CLI alone
   chooses stdout, stderr or the explicit output sink.

## Reading v1

`scenario` describes scope without a real path. Join `entries[].contributions[].location.source`,
`sources[].via.source` and `findings[].locations[].source` to `sources[].id`.
`via` records the referencing file and position for an expanded import.
Locations are one-based parser line/column positions (UTF-16 code units
where the JS parser reports offsets); a whole-file observation starts at
1:1. `evidence` can point to the last matching skill selector, a higher
personal skill or a server disable declaration. Simple TOML server headers,
hook event tables and skill selector array headers have individual positions.
Inline tables, escaped/dotted key variants and complex expressions may have
only their enclosing declaration or file position. Syntax positions come
from the parser, never from reformatting the input.

`comparison[].claude.count` and `comparison[].codex.count` count eligible
candidates, not running processes or successfully loaded skills. Each
side also records source IDs and separate disabled, invalid, shadowed,
unknown and otherwise ineligible counts. A shared file is not shared
semantics. `context` is for the full scenario, even in a focused explanation.
It counts startup and conditional instruction inputs plus eligible on-demand
skill body bytes. The estimate excludes wrappers, prompt formatting, tool
schemas, skill listing overhead and runtime state. Raw file size and
project-budget contribution can differ.

Findings sort by severity, confidence, rule, public path and position.
Source IDs join records within a single report and can move as files change.
RC fingerprints instead use rule ID, provider, scope, depth, a fixed public
discovery slot and an occurrence discriminator. They never encode a custom
name, value, private hash or line offset. An unrelated valid file and line
drift do not invalidate a fixed-slot finding. Opaque inputs, nested directory
identities, imported-file observations and multiple same-rule occurrences
in one slot are `scan-only`: `explain` can address each in this scenario,
but they cannot be suppressed or treated as known on the next run.
A fixed-slot exception applies to that rule at that site, not to particular
file contents. Review it when the declaration changes.

The v1 baseline is a separate contract, not a previous audit report.
It stores a discriminator, versions, coverage rank, providers with actual
project files, and at most 3,000 eligible fingerprints. A lower rank or
lost provider gates independently of finding severity. It cannot detect
every scope change, e.g. different checkouts with the same provider set.
CI must keep scenario and trust inputs fixed. Policy exceptions expire
after their last UTC date. Reports omit timestamps; an exception crossing
its expiry date is an intentional change in output.

### RC2 identity boundary

ConfigClue uses `configclue` for the package, bin, JSON `tool.name` and
SARIF driver. Detailed JSON keeps `schemaVersion: "1.0"`. The bundled
schema also accepts archived v1 reports whose tool was `agentlens`.
Consumers using the old closed schema must update before reading RC2 output.
Reports are never ingested as baselines. The CLI normalizes the legacy
`agentlens-baseline` kind to `configclue-baseline` in memory only after
validating the exact v1 shape, providers, coverage and bounded fingerprint
list. No file is converted in place. Rule IDs and eligible RC1 fingerprints
are unchanged; alpha ordinal fingerprints are not compatible identifiers.

SARIF uses static catalog descriptions and `partialFingerprints["configclue/v1"]`.
This key replaces `agentlens/v1`; the fingerprint value does not change
with the name. External consumers may treat the new driver as a distinct tool.
If the primary site cannot be safely located, a permitted related location
may be shown with a qualifier. Otherwise `locations` is empty and
`properties.unlocated` is true. This is a valid log, not a claim that a
[code scanning host](https://docs.github.com/en/code-security/reference/code-scanning/sarif-files/sarif-support)
can display those results. No host-specific upload or deduplication is tested
by local validation. See the [SARIF 2.1.0 specification](https://docs.oasis-open.org/sarif/sarif/v2.1.0/os/sarif-v2.1.0-os.html).

## Decisions and exclusions

Use the maintained JSON, TOML and YAML parsers instead of ad-hoc format
implementations. Three pinned runtime dependencies are bundled to support
offline installation from an empty cache. AJV is development-only. There
is no daemon, database, server, telemetry, SDK dependency or self-update.
The staging tools are separate, are not packaged, and are never invoked
by the CLI. Only the typed model scalar uses replacement semantics. No
permissions evaluator, prose conflict detector, generic merge or
cross-provider model mapping is implied. See [compatibility](compatibility.md)
for evidence, [security](../SECURITY.md) for boundaries and limitations and
[ADR 001](adr/001-read-only-and-provider-scope.md) for explicit deferrals.
