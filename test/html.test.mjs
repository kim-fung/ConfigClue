import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { SafeFS } from "../dist/fs.js";
import { renderHtml } from "../dist/html.js";
import { parseOptions } from "../dist/options.js";
import { inspect } from "../dist/report.js";

function demo() {
  const fs = new SafeFS();
  return inspect(parseOptions(["demo"], fs), fs);
}

test("demo preserves decisions, locations, differences, bytes and manual steps without scripting", () => {
  const report = demo();
  const html = renderHtml(report, false);
  assert.equal(html, renderHtml(report, false));
  assert.match(html, /<title>Configuration inspector · ConfigClue<\/title>/);
  const main = html.split("<main")[1].split("</main>")[0];
  const hero = main.split("</article>")[0];
  assert.match(hero, />selected<[\s\S]*>opus<[\s\S]*\.claude\/settings\.local\.json:2:3/);
  assert.match(hero, />shadowed<[\s\S]*>sonnet<[\s\S]*\.claude\/settings\.json:2:3/);
  assert.match(hero, /not a model capture/);
  assert.match(main, /provider-specific; not equivalent/);
  assert.match(main, /Imported from[\s\S]*CLAUDE\.md:2:1/);
  for (const row of report.context) assert.ok(main.includes(`${row.bytes.always} B<meter`));
  assert.match(main, /data-severity="info" data-provider="claude"[\s\S]*AL2001/);
  for (const f of report.findings) assert.ok(main.includes(f.remediation));
  for (const [, id] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(html.includes(`id="${id}"`));
  assert.doesNotMatch(html, /https?:|<script\s|\.innerHTML|\.outerHTML|document\.write|unsafe-inline/);
  assert.match(html, /default-src 'none'; connect-src 'none'/);
  for (const [, tag, asset] of html.matchAll(/<(style|script)>([\s\S]*?)<\/\1>/g)) {
    const digest = createHash("sha256").update(asset).digest("base64");
    assert.ok(html.includes(`${tag}-src 'sha256-${digest}'`));
  }
});

test("markup in display fields or filter attributes cannot introduce active content", () => {
  const report = demo();
  const payload = `"><img src=x></style></script><script>bad('&')</script>`;
  report.sources[0].path = payload;
  report.findings[0].title = payload;
  report.findings[0].severity = payload;
  report.comparison[0].difference = payload;
  report.entries[0].contributions[0].value = "PRIVATE_UNLISTED_MODEL";
  const html = renderHtml(report, false);
  assert.doesNotMatch(html, /<img|PRIVATE_UNLISTED_MODEL/);
  assert.equal(html.match(/<script>/g).length, 1);
  assert.match(html, /data-severity="&quot;&gt;&lt;img/);
  assert.match(html, /bad\(&#39;&amp;&#39;\)/);
});

test("share depends only on aggregate counts, coverage labels and known rule IDs", () => {
  const report = demo();
  report.findings.push({ ...report.findings[0], id: "AL9999" });
  const summary = renderHtml(report, true);
  assert.match(summary, /<title>Inspection summary · ConfigClue<\/title>/);
  assert.match(summary, /AL2001/);
  assert.match(summary, /script-src 'none'/);
  assert.doesNotMatch(summary, /<script|AL9999|claude|codex|opus|sonnet|gpt-5|\.md|\.json|\.toml|:2:3|https?:/i);
  const secret = "SYNTHETIC_PRIVATE_892";
  report.sources = report.sources.map(() => ({ id: secret, path: secret }));
  report.findings = report.findings.map(({ id, severity }) => ({
    id, severity, locations: [{ source: secret, line: 4371, column: 89 }], fingerprint: secret,
    title: secret, why: secret, remediation: secret, confirmation: secret, impact: secret
  }));
  report.coverage.gaps.push(secret);
  report.scenario.agents = [secret];
  report.context = report.entries = report.comparison = [{ value: secret }];
  assert.equal(renderHtml(report, true), summary);
});

test("empty and partial scopes never manufacture a selection or a comparison", () => {
  const report = demo();
  const empty = { ...report, sources: [], findings: [], entries: [], comparison: undefined, context: [],
    scenario: { ...report.scenario, agents: [] }, coverage: { ...report.coverage, status: "none" } };
  const html = renderHtml(empty, false);
  assert.match(html, /No supported configuration/);
  assert.match(html, /No comparison available/);
  assert.doesNotMatch(html, /id="filters"|>selected<|>shadowed<|<meter/);
  const source = report.sources.find(s => s.agent === "codex");
  const location = { source: source.id, line: 1, column: 1 };
  const partial = renderHtml({ ...empty, sources: [source], scenario: { ...empty.scenario, agents: ["codex"] },
    coverage: { ...empty.coverage, status: "partial", gaps: ["Invalid syntax"] },
    entries: [{ key: "model", agent: "codex", strategy: "scalar", activation: "inventory",
      contributions: [{ location, status: "unknown", reason: "Unreadable layer." }] }],
    findings: [{ ...report.findings[0], locations: [location], suppressed: true, isNew: true }],
    policy: { suppressed: 1, expired: 1, newFindings: 1, coverageRegression: true }
  }, false);
  assert.match(partial, />unknown<[\s\S]*Unreadable layer/);
  assert.match(partial, /Inspection gaps[\s\S]*Invalid syntax/);
  assert.match(partial, /Coverage regressed/);
  assert.match(partial, /data-provider="codex"[\s\S]*>suppressed<[\s\S]*>new</);
  assert.doesNotMatch(partial, />selected<|>shadowed</);
});
