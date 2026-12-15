# Security and privacy

AgentLens is an unpublished alpha for **static inspection of a stable local
checkout**. It never invokes an agent, samples a model, launches a command,
loads discovered code, contacts an MCP server, resolves a remote schema or
uses Git. Hooks, imports and server declarations are data. Build and package
installation are separate operations; use a trusted checkout and lockfile.

## Data boundary

- Default discovery uses fixed project filenames between the nearest `.git`
  marker and launch directory, or only the launch directory without a marker.
  Git metadata contents, `.env`, provider authentication, unrelated files,
  user history, system and managed configuration are outside scope. The target
  path controls conditional discovery; its contents are not opened as a target.
- `--include-user` adds only documented locations under the OS home: Claude
  settings, instructions, rules and skill metadata, plus Codex configuration,
  hooks, instructions and `.agents` skills. No custom provider homes or
  global Claude account file. Do not enable this on someone else's account.
- Recognized project Markdown imports are restricted to literal, contained
  `.md` and `.txt` files. No home imports, remote paths or shell expansion.
  Codex fallback names are simple Markdown basenames. The scanner declines
  symlinks, junctions, hard-linked files, special files and unsafe components.
- Limits: 1,000 relevant files; 512 KiB per file; 20 MiB combined; 1,000
  entries per discovery root; 32 levels of structured nesting and 10,000
  nodes per configuration. Claude imports stop at four hops (32 hard limit)
  and 1,000 references. Frontmatter is capped at 16 KiB and 256 lines;
  tags, anchors and aliases are not supported. Skips affect coverage.
- Output is projected from known labels, enumerated model values and
  structural metadata. Arbitrary keys, paths, names, values, commands, URLs,
  snippets and parser errors are omitted. Documentation links are fixed.
  Findings identify positions, byte counts and file categories, which may
  still be sensitive. Inspect reports before sharing; **redaction is not
  anonymization or a secret scanner**. No telemetry, cache or logs.

## Write boundary and limitations

There are no fixes. Only `--out` writes a report. Use a new path in a
trusted directory; `--overwrite` is destructive and not a transaction.
Existing destinations must be ordinary single-link files, not scanned inputs.
Output parents must exist. New files request mode 0600 where supported;
Windows ACLs and existing file permissions are not modified.

Checks reject known links before opening files and verify file descriptors
before reading or truncating. This is not an OS sandbox: concurrent directory
replacement, hostile mounts, OS aliases, unusual reparse points and changing
files are not supported. Use a stable, isolated local copy with least privilege
and no network mounts. With Node's permission model the granted directory is
the outer trusted boundary; make it a real, non-linked directory.

## Reporting a concern

Do not include real configuration, paths, tokens or private reports in issues.
Use GitHub private vulnerability reporting if enabled, or arrange a private
channel with the maintainer before sending a minimal synthetic reproduction.
No supported production release or response-time commitment exists yet.
