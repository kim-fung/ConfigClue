import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import test from "node:test";
import Ajv from "ajv";
import { SafeFS, Usage } from "../dist/fs.js";
import { parseOptions } from "../dist/options.js";
import { applyPolicy, createBaseline, readBaseline, readPolicy } from "../dist/policy.js";
import { inspect } from "../dist/report.js";
import { rules } from "../dist/rules.js";

const cwd = import.meta.dirname;
const root = resolve(cwd, "..");
const schema = name => new Ajv().compile(JSON.parse(readFileSync(join(root, "schemas", `${name}-v1.json`))));
const validPolicy = schema("policy");
const validBaseline = schema("baseline");
const complete = "complete-for-declared-scope";
const marker = "SYNTHETIC_PRIVATE_REASON";
const waiver = { fingerprint: "AL2001-claude-shared-0-1", reason: marker, expires: "9999-12-31" };

// Keep all configuration and discovery inputs in memory, including directory listings.
function inputs(files) {
  return {
    read(_root, path) {
      const text = files[relative(cwd, path).split(sep).join("/")];
      if (typeof text === "string") return { text, bytes: Buffer.byteLength(text) };
    },
    list() { return []; }
  };
}
const policy = (data, ci = false) => readPolicy(inputs({ "policy.json": JSON.stringify(data) }), root, cwd, "policy.json", ci);
const baseline = data => readBaseline(inputs({ "base.json": JSON.stringify(data) }), root, cwd, "base.json");
function audit(files, ...args) {
  const fs = inputs(files);
  const options = parseOptions(["audit", "--cwd", cwd, "--agent", "claude", ...args], fs);
  const ws = { root: cwd, cwd, levels: [cwd], home: join(root, "synthetic-home"), git: false, worktree: false, demo: false };
  return inspect({ ...options, ws }, fs);
}

test("RC04 exact, dated exceptions retain evidence, discard private reasons and never apply in CI", () => {
  const expired = { ...waiver, fingerprint: "AL2001-claude-shared-0-2", expires: "2000-02-29" };
  const data = { schemaVersion: "1.0", severities: { AL2001: "warning" }, suppressions: [waiver, expired] };
  assert.ok(validPolicy(data));
  const parsed = policy(data);
  const findings = [waiver.fingerprint, expired.fingerprint, "AL2001-claude-shared-0-3"]
    .map(fingerprint => ({ id: "AL2001", severity: "info", fingerprint }));
  const result = applyPolicy(findings, parsed, complete);
  assert.deepEqual(result, { suppressed: 1, expired: 1, newFindings: 0, coverageRegression: false });
  assert.deepEqual(findings.map(f => [f.severity, f.suppressed]), [
    ["warning", true], ["warning", undefined], ["warning", undefined]
  ]);
  assert.doesNotMatch(JSON.stringify([result, findings, parsed]), new RegExp(marker));
  assert.throws(() => policy(data, true), Usage);
  assert.throws(() => policy({ ...data, suppressions: [waiver, { ...waiver, reason: "second" }] }), Usage);
});

test("RC04 policy schema and reader reject unrecognized, ambiguous, unsafe or unbounded inputs", () => {
  const header = { schemaVersion: "1.0" };
  const invalid = [
    {}, { schemaVersion: "2.0" }, { ...header, includeUser: true }, { ...header, extends: "other.json" },
    { ...header, ["__proto__"]: { failOn: "none" } }, { ...header, failOn: "info" }, { ...header, strictCoverage: 1 },
    ...[[], { AL2001: "off" }, { AL5103: "info" }, { AL9999: "error" }, { constructor: "info" }]
      .map(severities => ({ ...header, severities })),
    ...[{ reason: " " }, { reason: "x".repeat(257) }, { reason: "bad\nreason" }, { reason: undefined },
      { expires: undefined }, { expires: "2026-2-10" }, { expires: "1900-02-29" }, { expires: "2024-04-31" },
      { fingerprint: "AL2001-*" }, { fingerprint: "AL9999-any" }, { fingerprint: `AL2001-${"a".repeat(121)}` },
      { rule: "AL2001" }].map(fields => ({ ...header, suppressions: [{ ...waiver, ...fields }] })),
    { ...header, suppressions: [waiver, waiver] },
    { ...header, suppressions: Array.from({ length: 1001 }, (_, i) => ({ ...waiver, fingerprint: `AL2001-${i}` })) }
  ];
  for (const data of invalid) {
    assert.equal(validPolicy(data), false);
    assert.throws(() => policy(data), Usage);
  }
  const ambiguous = inputs({ "policy.json": '{"schemaVersion":"1.0","failOn":"error","failOn":"none"}' });
  assert.throws(() => readPolicy(ambiguous, root, cwd, "policy.json", false), Usage);
  assert.deepEqual(readPolicy(ambiguous, root, cwd, undefined, false), {});
  assert.throws(() => readPolicy(new SafeFS(), cwd, cwd, join("..", `${marker}.json`), false), Usage);
});

test("RC03 baseline projection is deterministic, unique, bounded and compatible with every catalog rule", () => {
  const findings = rules.map(rule => ({ ...rule, fingerprint: `${rule.id}-abc-1`, path: marker }));
  const data = { schemaVersion: "1.0", severities: Object.fromEntries(rules.map(r => [r.id, "error"])),
    suppressions: findings.map(({ fingerprint }) => ({ ...waiver, fingerprint })) };
  assert.ok(validPolicy(data));
  assert.doesNotThrow(() => policy(data));
  const saved = createBaseline({ sources: [], findings: [...findings.toReversed(), findings[0]], coverage: { status: complete, gaps: [marker] } });
  assert.ok(validBaseline(saved));
  assert.deepEqual(saved.fingerprints, findings.map(f => f.fingerprint).sort());
  assert.doesNotMatch(JSON.stringify(saved), new RegExp(marker));
  assert.deepEqual(baseline(saved), saved);
  const tooMany = Array.from({ length: 3001 }, (_, i) => `AL2001-${i}`);
  for (const fields of [
    { schemaVersion: "0.1" }, { kind: "report" }, { version: 2 }, { coverage: "full" },
    { path: marker }, { fingerprints: undefined }, { fingerprints: ["AL9999-abc"] }, { fingerprints: ["AL2001-*"] },
    { fingerprints: [waiver.fingerprint, waiver.fingerprint] }, { fingerprints: tooMany }
  ]) {
    const input = { ...saved, ...fields };
    assert.equal(validBaseline(input), false);
    assert.throws(() => baseline(input), Usage);
  }
  assert.throws(() => createBaseline({ coverage: { status: complete }, findings: tooMany.map(fingerprint => ({ fingerprint })) }), Usage);
  assert.throws(() => readBaseline(new SafeFS(), cwd, cwd, join("..", `${marker}.json`)), Usage);
});

test("RC03 the baseline compares exact fingerprints separately from coverage status", () => {
  const old = { id: "AL2001", severity: "info", fingerprint: waiver.fingerprint };
  const saved = createBaseline({ sources: [], findings: [old], coverage: { status: "partial" } });
  const added = { ...old, fingerprint: `${old.fingerprint}-2` };
  const result = applyPolicy([old, added], {}, complete, saved);
  assert.equal(old.isNew, false);
  assert.equal(added.isNew, true);
  assert.equal(result.newFindings, 1);
  assert.equal(result.coverageRegression, false);
  assert.equal(applyPolicy([], {}, "partial", saved).coverageRegression, false);
  assert.equal(applyPolicy([], {}, "none", saved).coverageRegression, true);
});

test("RC2 accepts only complete, strictly validated legacy v1 baselines and emits the new kind", () => {
  const files = { ".claude/settings.local.json": "{" };
  const report = audit(files);
  const saved = createBaseline(report);
  assert.equal(saved.kind, "configclue-baseline");
  const legacy = { ...saved, kind: "agentlens-baseline" };
  assert.ok(validBaseline(legacy));
  assert.deepEqual(baseline(legacy), saved);
  const gated = audit({ ...files, "old.json": JSON.stringify(legacy) }, "--baseline", "old.json");
  assert.equal(gated.findings[0].id, "AL1001");
  assert.equal(gated.findings[0].isNew, false);
  assert.equal(gated.exitCode, 0);
  assert.deepEqual(createBaseline(gated), saved);
  for (const invalid of [report, { ...legacy, providers: undefined }, { ...legacy, version: 2 },
    { ...legacy, fingerprints: ["AL1001-opaque-scan"] }, { ...legacy, extra: true }]) {
    assert.equal(validBaseline(invalid), false);
    assert.throws(() => baseline(invalid), Usage);
  }
});

test("RC03/04 explicit thresholds, CLI precedence, new findings and loss of coverage drive separate exits", () => {
  const files = {
    ".claude/settings.json": '{"model":"sonnet"}',
    ".claude/settings.local.json": '{"model":"opus"}',
    "policy.json": JSON.stringify({ schemaVersion: "1.0", failOn: "warning", severities: { AL2001: "warning" } })
  };
  const usePolicy = ["--config", "policy.json"];
  assert.equal(audit(files).exitCode, 0);
  const promoted = audit(files, ...usePolicy);
  assert.equal(promoted.exitCode, 1);
  assert.equal(audit(files, ...usePolicy, "--fail-on", "error").exitCode, 0);
  files["waived.json"] = JSON.stringify({ ...JSON.parse(files["policy.json"]),
    suppressions: [{ ...waiver, fingerprint: promoted.findings[0].fingerprint }] });
  assert.equal(audit(files, "--config", "waived.json").exitCode, 0);
  assert.throws(() => audit(files, "--config", "waived.json", "--ci"), Usage);
  const compare = ["--baseline", "base.json"];
  files["base.json"] = JSON.stringify(createBaseline(audit(files)));
  const existing = audit(files, ...usePolicy, ...compare);
  assert.equal(existing.exitCode, 0);
  assert.equal(existing.findings[0].isNew, false);
  files[".claude/settings.json"] = "{";
  assert.equal(audit(files, ...compare, "--fail-on", "none").exitCode, 2);
  files["base.json"] = JSON.stringify(createBaseline(audit(files)));
  files[".claude/settings.local.json"] = "{";
  const changed = audit(files, ...compare);
  assert.equal(changed.exitCode, 1);
  assert.deepEqual(changed.findings.map(f => f.isNew).sort(), [false, true]);
  assert.equal(audit({ "base.json": files["base.json"] }, ...compare, "--fail-on", "none").exitCode, 2);
});
