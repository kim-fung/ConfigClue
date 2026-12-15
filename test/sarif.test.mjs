import assert from "node:assert/strict";
import { resolve } from "node:path";
import test from "node:test";
import { inspect } from "../dist/report.js";
import { renderSarif } from "../dist/sarif.js";

const marker = "SYNTHETIC_PRIVATE_917";
const shared = ".claude/settings.json";
const local = ".claude/settings.local.json";

function audit(files) {
  const root = resolve(marker, "project");
  const inputs = new Map(Object.entries(files).map(([name, text]) =>
    [resolve(root, name), { text, bytes: Buffer.byteLength(text) }]));
  return inspect({
    command: "audit", selected: ["claude", "codex"], includeUser: false, failOn: "error", policy: {},
    ws: { git: true, root, cwd: root, levels: [root], home: resolve(marker, "home") }
  }, { read: (_, path) => inputs.get(path), list: () => undefined });
}

function run(report) {
  const output = renderSarif(report);
  assert.doesNotMatch(output, new RegExp(marker));
  const log = JSON.parse(output);
  assert.equal(log.version, "2.1.0");
  assert.match(log.$schema, /^https:.*sarif-2\.1\.0\.json$/);
  assert.equal(log.runs.length, 1);
  return log.runs[0];
}

test("RC05 SARIF links stable rules and IR fingerprints to exact one-based positions", () => {
  const files = { [shared]: `{\r\n  "model": 42,\r\n  "apiKey": "${marker}"\r\n}`, ".codex/config.toml": "model='gpt-5'" };
  const report = audit(files);
  const { tool: { driver }, results, properties } = run(report);
  assert.equal(driver.name, "configclue");
  assert.deepEqual(properties.coverage, { status: "partial", gapCount: report.coverage.gaps.length });
  assert.deepEqual(results.map(r => [r.ruleId, r.level]), [["AL1002", "error"], ["AL5103", "warning"], ["AL2003", "note"]]);
  for (const [i, result] of results.entries()) {
    const rule = driver.rules[result.ruleIndex];
    assert.equal(rule.id, result.ruleId);
    assert.ok(rule.shortDescription.text && rule.fullDescription.text && rule.help.text && result.message.text);
    assert.deepEqual(result.partialFingerprints, { "configclue/v1": report.findings[i].fingerprint });
  }
  assert.deepEqual(results[0].locations[0].physicalLocation, {
    artifactLocation: { uri: shared }, region: { startLine: 2, startColumn: 3, endLine: 2, endColumn: 3 }
  });
  const moved = run(audit({ ...files, [shared]: "\n" + files[shared] }));
  assert.deepEqual(moved.results[0].partialFingerprints, results[0].partialFingerprints);
  const empty = run(audit({}));
  assert.deepEqual(empty.tool.driver, driver);
  assert.deepEqual(empty.results, []);
});

test("RC05 policy levels and suppressions affect results, never catalog text or defaults", () => {
  const report = audit({ [shared]: '{"model":"sonnet"}', [local]: '{"model":"opus"}' });
  const [finding] = report.findings;
  Object.assign(finding, { severity: "error", isNew: false, title: marker, why: marker, remediation: marker, docs: [marker] });
  report.coverage.gaps.push(marker);
  const { results: [result], tool } = run(report);
  assert.equal(result.level, "error");
  assert.equal(result.properties.isNew, false);
  assert.equal(tool.driver.rules[result.ruleIndex].defaultConfiguration.level, "note");
  assert.equal(result.locations[0].physicalLocation.artifactLocation.uri, shared);
  assert.equal(result.relatedLocations[0].physicalLocation.artifactLocation.uri, local);
  finding.suppressed = true;
  assert.deepEqual(run(report).results, []);
});

test("RC05 private labels stay unlocated, user findings are omitted, and safe related sites survive", () => {
  const report = audit({ "CLAUDE.md": `@${marker}.md`, [`${marker}.md`]: "@missing.md" });
  const [finding] = report.findings;
  const source = report.sources.find(s => s.id === finding.locations[0].source);
  for (const path of [source.path, "<level:2>/CLAUDE.md", ".claude/skills/<skill:claude2>/SKILL.md",
    `${marker}/CLAUDE.md`, `C:\\${marker}\\CLAUDE.md`, "../AGENTS.md", ".claude/%2e%2e/AGENTS.md"]) {
    source.path = path;
    const [result] = run(report).results;
    assert.equal(result.ruleId, "AL1101");
    assert.deepEqual(result.locations, []);
    assert.equal(result.properties.unlocated, true);
    assert.ok(!JSON.stringify(result).includes(path));
  }
  const root = report.sources.find(s => s.path === "CLAUDE.md");
  finding.locations.push({ source: root.id, line: 7, column: 9 });
  const [located] = run(report).results;
  assert.equal(located.locations[0].physicalLocation.artifactLocation.uri, "CLAUDE.md");
  assert.equal(located.locations[0].physicalLocation.region.startLine, 7);
  assert.match(located.message.text, /related evidence/);
  root.state = "skipped";
  assert.deepEqual(run(report).results[0].locations, []);
  root.state = "read";
  finding.locations[1].line = 0;
  assert.deepEqual(run(report).results[0].locations, []);
  finding.locations[1].line = 7;
  source.scope = "user";
  source.path = "CLAUDE.md";
  assert.deepEqual(run(report).results, []);
});
