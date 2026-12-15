# Architecture: one offline inspection

The unit of work is a fresh local CLI scenario, not a reconstruction of a live
conversation. AgentLens is a single Node ESM package. TypeScript checks the
internal contracts; the public [report](../schemas/report-v1.json) and
[policy](../schemas/policy-v1.json) schemas are draft-07 JSON Schema, tested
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
   records hook maps and server declarations, never handler contents.
5. `rules.ts` attaches stable checks and remediation to one or more locations.
   Only fixed labels, allowlisted models and structural facts enter the public
   IR (`ir.ts`, `redact.ts`). `report.ts` assembles these records, never
   serializing the discovery object, private lookup map or parsed documents.
   It compares by file identity within the scenario, not by prompt text or
   command equality. `render.ts` formats that safe projection. The CLI alone
   chooses stdout, stderr or the explicit output sink.

## Reading v1

`scenario` describes scope without a real path. Join `entries[].contributions[].location.source`,
`sources[].via.source` and `findings[].locations[].source` to `sources[].id`.
`via` records the referencing file and position for an expanded import.
Locations are one-based parser line/column positions (UTF-16 code units
where the JS parser reports offsets); a whole-file observation starts at
1:1. For compound TOML tables the location can identify the enclosing
declaration rather than an individual server or selector.

`comparison[].count` lives under each provider side and counts eligible
candidates, not running processes or successfully loaded skills. Each
side also records source IDs and separate disabled, invalid, shadowed,
unknown and otherwise ineligible counts. A shared file is not shared
semantics. `context` is for the full scenario, even in a focused explanation.
It counts startup and conditional instruction inputs plus eligible on-demand
skill body bytes. The estimate excludes wrappers, prompt formatting, tool
schemas, skill listing overhead and runtime state. Raw file size and
project-budget contribution can differ.

Findings sort by severity, confidence, rule, public path and position.
Fingerprints use rule, provider-local source ordinal and within-source
occurrence, not values, text, line numbers or hashes of secrets. They
survive simple line drift. Adding/removing earlier sources or occurrences,
changing ordering, user scope or launch directory can change them. Keep
the same scenario when using `explain`; no persistent snapshot is stored.
Reports omit the clock to make repeat runs reproducible.

## Decisions and exclusions

Use the maintained JSON, TOML and YAML parsers instead of ad-hoc format
implementations. Three pinned runtime dependencies are bundled to support
offline installation from an empty cache. AJV is development-only. There
is no daemon, database, server, telemetry, SDK dependency or self-update.
The staging tools are separate, are not packaged, and are never invoked
by the CLI. Only the typed model scalar uses replacement semantics. No
permissions evaluator, prose conflict detector, generic merge or
cross-provider model mapping is implied. See [compatibility](compatibility.md)
for evidence and [security](../SECURITY.md) for boundaries and limitations.
