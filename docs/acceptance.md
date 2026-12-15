# ConfigClue: original v0.1 private alpha acceptance baseline

Frozen before implementation, 2026-12-14. These are gates, **not claims of passing**.
Use only synthetic inputs. Independent release and research gates belong to the
corresponding staging and evidence tracks.

This historical scope predates the release candidates. For 0.2.0-rc.2,
also apply the [RC gates](qa/rc-criteria.md) and verify that the installed
`configclue` archive includes [Apache-2.0](../LICENSE), retains `AL` finding
identities and accepts strictly valid RC1 baselines without changing them.

| Gate | Required evidence |
| --- | --- |
| AC01 | Malformed JSON and TOML: AL1001 at correct one-based line and column, partial coverage, default exit 1; independent inputs still inspected; repair recovers. |
| AC02 | Explain a known scalar model: individual selected and shadowed locations, reason, official links, allowlisted values only. Hidden policy/session and higher invalid layers must not yield a runtime winner. |
| AC03 | Compare Claude Code and Codex instruction sets, skills, MCP and settings without invented equivalence or runtime claims. |
| AC04 | Nested root versus cwd, contained target distinct from cwd, unsupported behavior unknown. |
| AC05 | Distinguish invalid, duplicate, disabled and undiscoverable skills by namespace. Bodies on demand only. 12–18 supported checks with positive and negative cases, remediation, locations, docs, severity and confidence. |
| AC06 | Guard against any runtime subprocess, network, model or hook/MCP/config execution. Deterministic offline packaged demo through the same core. |
| AC07 | Zero synthetic marker leakage in any output, including paths, keys, values and errors. No untrusted raw data, snippets, commands, environment values, URLs, personal paths or secret-derived fingerprints. |
| AC08 | Skip links, junctions, special files and escapes before reading; no default home inspection, opt in with synthetic homes in tests. At most 1,000 relevant files, 512 KiB/file, 20 MiB total, 32 import depth, 1,000 entries per config root; enforce before reads, bound parsing and depth, no remote schemas. |
| AC09 | Read-only unless explicit `--out`; no overwrite without `--overwrite` and safe regular target, validate parents and protect inputs. |
| AC10 | Validate JSON v1 schema, deterministic fingerprints/order except real clock, exits 0/1/2, plain non-TTY, errors on stderr. |
| AC11 | Install tarball and run all five commands on Windows/macOS/Linux, Node 22 and 24; extend staging to Node 26. |
| AC12 | HTML/share deferred to public phase. |
| AC13 | Accurate installation instructions, evidence-based compatibility manifest, privacy/security documentation, no unsupported claims. License was pending at the alpha baseline. |
| AC14 | Independent competitor and usability validation. |
| AC15 | Package contents allowlist, minimal pinned dependencies, least privilege, no publishing. |
| AC16 | Cold CLI on 100 files/1 MiB: p50 <1 s, p95 <2 s, RSS <150 MiB. On 1,000 files: p95 <5 s, RSS <300 MiB. Accessible at 60–160 columns. |
| AC17 | Independently test staging, failure/recovery and rollback. |

Scope: one offline Node ESM CLI package with audit, explain, compare, rules
and demo. Static, versioned scenarios, not a reproduction of private provider
runtime state. No fixes, scores, SARIF, dashboard, extra agents, sign-ups,
production deployment or public distribution.
