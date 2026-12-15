# ADR 001: Keep ConfigClue read-only and evidence-bound

**Accepted, 2026-12-14.** Applies to the 0.2.0 release candidates.

## Decision

Ship inspection, explanation, comparison, offline reports and repository
gates for Claude Code and Codex only. Defer **all** configuration editing,
including fix previews, plans, apply, undo and generated shell commands.
`--out` exports an explicitly requested report or baseline, not a patch.
Findings describe manual review and a way to confirm the result.

We cannot infer intent from a shadowed scalar, a repeated name, or an
untrusted layer. A convincing preview of an unsafe or lossy operation is
itself misleading. Reconsider only when one narrowly specified structural
operation has a documented invariant and fixtures for round-trip preservation,
encoding, ambiguous inputs, path containment, stale preimages, partial
failure and verified rollback. Review authorization and privacy before
exposing any mutation.

OpenCode, generic discovery, Cursor, Copilot and other clients are also
deferred. Shared filenames do not establish identical precedence or
activation. Require primary evidence, a versioned surface-specific manifest,
positive and negative fixtures, privacy and resource checks, and independent
staging before adding any provider. Keep unsupported behavior unknown rather
than silently inferring it from the closest existing adapter.

## Consequences

This candidate can show why inputs differ, not repair them, prove model
behavior, or certify two providers as equivalent. The public source is
[Apache-2.0 licensed](../../LICENSE); the npm package remains private
and unpublished. See the
[compatibility manifest](../compatibility.md) and [architecture](../architecture.md).
