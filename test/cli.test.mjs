import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import test from "node:test";
import Ajv from "ajv";
import { frontmatter } from "../dist/frontmatter.js";
import { parseConfig } from "../dist/parse.js";

const project = resolve(import.meta.dirname, "..");
const cli = join(project, "dist", "cli.js");
const guard = join(project, "tests", "acceptance", "guard.cjs");
const validate = new Ajv().compile(JSON.parse(readFileSync(join(project, "schemas", "report-v1.json"))));
const model = ".claude/settings.json";
const local = ".claude/settings.local.json";
const toml = ".codex/config.toml";
const agent = name => ["--agent", name];
const compare = ["compare", "--agents", "claude,codex"];
const skill = (name, fields = "") => `---\nname: ${name}\ndescription: test\n${fields}---\nbody`;
const ids = report => report.findings.map(f => f.id);
const trace = (r, key, provider) => r.entries.filter(e => e.key === key && e.agent === provider).flatMap(e => e.contributions);
const marker = "SYNTHETIC_PRIVATE_672";

function fixture(t) {
  const dir = mkdtempSync(join(realpathSync(tmpdir()), "agentlens-test-"));
  t.after(() => rmSync(dir, { recursive: true }));
  const root = join(dir, marker);
  const home = join(dir, "home");
  mkdirSync(join(root, ".git"), { recursive: true });
  mkdirSync(home);
  function put(name, text, base = root) {
    const file = join(base, name);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text);
    return file;
  }
  function run(args, code = 0, forbidden = [], columns = 80) {
    const result = spawnSync(process.execPath, ["--require", guard, cli, ...args], {
      cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe", "pipe"], timeout: 15000,
      env: {
        HOME: home, USERPROFILE: home, COLUMNS: String(columns),
        AGENTLENS_QA_GUARD: JSON.stringify({ root, forbidden: args.includes("--include-user") ? forbidden : [home, ...forbidden] })
      }
    });
    assert.match(result.output[3], /^ready\nreads:\d+\n$/);
    assert.doesNotMatch(result.stdout + result.stderr, new RegExp(`${marker}|\\x1b|agentlens-test-`, "i"));
    assert.equal(result.status, code, result.stderr);
    if (result.stderr) {
      assert.equal(code, 2);
      assert.equal(result.stdout, "");
    }
    return result.stdout;
  }
  function json(args, code, forbidden) {
    const output = JSON.parse(run([...args, "--format", "json"], code, forbidden));
    assert.ok(validate(output), JSON.stringify(validate.errors));
    assert.equal(output.exitCode, code ?? 0);
    const known = new Set(output.sources?.map(s => s.id));
    for (const loc of [...output.findings?.flatMap(f => f.locations) ?? [],
      ...output.entries?.flatMap(e => e.contributions.map(c => c.location)) ?? []]) assert.ok(known.has(loc.source));
    return output;
  }
  const audit = (args = [], code = 0, forbidden = []) => json(["audit", ...args], code, forbidden);
  return { put, run, json, audit, home, root };
}

test("AC01 malformed independent inputs, coordinates, strict coverage and repair", t => {
  const { put, audit } = fixture(t);
  put(model, '{\r\n  "model": ?\r\n}');
  put(toml, "# header\nmodel = ?\n");
  put("AGENTS.md", "independent");
  const broken = audit([], 1);
  assert.equal(broken.coverage.status, "partial");
  assert.deepEqual(broken.findings.filter(f => f.id === "AL1001").map(f => f.locations[0]), [
    { source: "claude1", line: 2, column: 12 }, { source: "codex1", line: 2, column: 9 }
  ]);
  assert.equal(trace(broken, "instructions", "codex")[0].status, "unknown");
  audit(["--fail-on", "none", "--strict-coverage"], 2);
  put(model, "{}");
  put(toml, "model = 'gpt-5'");
  assert.equal(audit().coverage.status, "complete-for-declared-scope");
});

test("AC02 model precedence, fingerprints, opt-in user layer and invalid higher override", t => {
  const { put, json, audit, home } = fixture(t);
  put(model, '{"model":"haiku"}', home);
  put(model, '{\n  "model": "sonnet"\n}');
  put(local, '{"model":"opus"}');
  const args = [...agent("claude"), "--include-user"];
  const explain = selector => json(["explain", selector, ...args]);
  const report = explain("setting:model");
  assert.deepEqual(trace(report, "model", "claude").map(c => [c.status, c.value]), [
    ["shadowed", "haiku"], ["shadowed", "sonnet"], ["selected", "opus"]
  ]);
  const fp = report.findings[0].fingerprint;
  put(model, '\n\n{"model":"sonnet"}');
  assert.equal(explain(fp).findings[0].fingerprint, fp);
  assert.equal(explain("AL2001").findings.length, 2);
  assert.equal(explain(`source:${local}`).sources.length, 3);
  put(local, '{"model":false}');
  const invalid = audit([], 1);
  assert.deepEqual(ids(invalid), ["AL1002"]);
  assert.deepEqual(trace(invalid, "model", "claude").map(c => c.status), ["unknown", "unknown"]);
  put(local, '{"model":"opus","model":"haiku"}');
  const repeated = audit(["--fail-on", "warning"], 1);
  assert.deepEqual(ids(repeated), ["AL1003"]);
  assert.equal(repeated.coverage.status, "partial");
  assert.equal(parseConfig("a=1\na=2", "toml").id, "AL1003");
});

test("AC03/04 conditional fallback, nested overrides, target discovery and budget", t => {
  const { put, json, root } = fixture(t);
  put("AGENTS.md", "abcd");
  put("sub/AGENTS.override.md", "123");
  const ignored = put("sub/AGENTS.md", "ignored");
  put("sub/deep/CLAUDE.md", "conditional");
  put("sub/.claude/rules/t.md", '---\npaths: ["deep/*.ts"]\n---\nrule');
  put(toml, 'model = "gpt-5"\nproject_doc_max_bytes = 5');
  put("sub/" + toml, 'model = "gpt-5.4"');
  const target = put("sub/deep/item.ts", marker);
  const scenario = [...compare, "--cwd", "sub", "--target", "deep/item.ts"];
  const r = json(scenario, 0, [target]);
  assert.equal(r.scenario.cwdDepth, 1);
  assert.equal(r.scenario.target, "contained");
  assert.equal(trace(r, "model", "codex").at(-1).value, "gpt-5.4");
  assert.deepEqual(trace(r, "instructions", "codex").map(c => c.bytes), [4, 1]);
  assert.ok(ids(r).includes("AL2101"));
  assert.ok(trace(r, "instructions", "claude").some(c => /2\.1\.277/.test(c.reason)));
  assert.ok(trace(r, "instructions", "claude").some(c => /Target matches/.test(c.reason)));
  assert.ok(r.sources.some(s => s.scope === "target"));
  assert.ok(!r.sources.some(s => s.path.includes("sub/")));
  assert.equal(r.comparison.find(row => row.key === "model").difference, "Codex candidates only");
  const codex = json(["audit", join(root, "sub"), ...agent("codex")], 0, [ignored]);
  assert.ok(!codex.sources.some(s => s.scope === "target"));
  put("sub/AGENTS.override.md", " ");
  assert.equal(trace(json(scenario), "instructions", "codex").at(-1).status, "unknown");
  put(toml, 'project_doc_max_bytes = 0');
  assert.equal(json(scenario).context[1].bytes.always, 0);
});

test("F06 and F09 user-only selectors and an explicitly untrusted workspace", t => {
  const { put, home, root, audit } = fixture(t);
  const name = ".agents/skills/sample/SKILL.md";
  const file = put(name, skill("sample"));
  put(name, skill("sample"), home);
  const config = put(toml, 'model="gpt-5.4"\n[[skills.config]]\nname="sample"\nenabled=false');
  const instruction = put("AGENTS.md", "ignored when untrusted");
  const args = [...agent("codex"), "--include-user"];
  const byName = '[[skills.config]]\nname="sample"\nenabled=false\n';
  const byPath = `[[skills.config]]\npath=${JSON.stringify(file)}\nenabled=true\n`;
  put(toml, byName + byPath, home);
  let result = audit(args);
  assert.deepEqual(trace(result, "skills", "codex").map(c => c.status), ["disabled", "candidate"]);
  assert.ok(ids(result).includes("AL3202"));
  assert.ok(!ids(result).includes("AL3201"));
  put(toml, byPath + byName, home);
  assert.deepEqual(trace(audit(args), "skills", "codex").map(c => c.status), ["disabled", "disabled"]);
  put(toml, `model="gpt-5"\n[projects.${JSON.stringify(root)}]\ntrust_level="untrusted"`, home);
  put(".codex/AGENTS.md", "global", home);
  result = audit(args, 0, [file, instruction, config]);
  assert.equal(result.scenario.projectTrust, "untrusted");
  assert.ok(result.sources.every(s => s.scope === "user"));
  assert.equal(trace(result, "model", "codex")[0].value, "gpt-5");
  assert.equal(result.context[0].bytes.always, 6);
});

test("AC05 skill namespaces, manual versus disabled, invalid, reserved, duplicate and repaired", t => {
  const { put, audit, home } = fixture(t);
  put(".claude/skills/review/SKILL.md", skill("review", "disable-model-invocation: true\n"));
  put(".agents/skills/review/SKILL.md", skill("review"));
  const good = audit();
  assert.deepEqual(ids(good), ["AL3202"]);
  assert.equal(good.context[0].bytes["on-demand"], 4);
  assert.equal(good.context[0].bytes.always, 0);
  assert.equal(trace(good, "skills", "claude")[0].status, "manual-only");
  put(".claude/skills/synced/SKILL.md", skill("review"));
  put(".agents/skills/copy/SKILL.md", skill("review"));
  put(".agents/skills/bad/SKILL.md", "---\nname: bad\n---\nbody");
  const bad = audit([], 1);
  assert.equal(trace(bad, "skills", "claude").at(-1).status, "undiscoverable");
  assert.equal(ids(bad).filter(id => id === "AL3201").length, 1);
  for (const id of ["AL3101", "AL3102"]) assert.ok(ids(bad).includes(id));
  put(".agents/skills/copy/SKILL.md", skill("copy"));
  put(".agents/skills/bad/SKILL.md", skill("bad"));
  assert.deepEqual(ids(audit()), ["AL3202"]);
  put(".claude/skills/review/SKILL.md", skill("review", "user-invocable: false\n"), home);
  const personal = audit(["--include-user"]);
  assert.deepEqual(trace(personal, "skills", "claude").map(c => c.status), ["candidate", "shadowed", "undiscoverable"]);
  assert.equal(personal.findings.find(f => f.id === "AL3201").locations[0].line, 2);
  for (const raw of ["a: !local tag", "a: &x name\nb: *x", "a: !!str b", "a: x\na: y"]) {
    assert.equal(frontmatter(`---\n${raw}\n---\nbody`), undefined);
  }
});

test("F11 disabled and invalid declarations remain observable but are not eligible", t => {
  const { put, json, run } = fixture(t);
  put(model, '{"disabledMcpjsonServers":["sample"]}');
  put(".mcp.json", '{"mcpServers":{"sample":{"command":"never-run"}}}');
  put(toml, '[mcp_servers.sample]\ncommand="never-run"\nenabled=false');
  const row = json(compare).comparison.find(item => item.key === "mcp");
  for (const view of [row.claude, row.codex]) {
    assert.equal(view.count, 0);
    assert.equal(view.inactive.disabled, 1);
    assert.equal(view.sources.length, 1);
  }
  assert.match(run(compare), /mcp: 0 \(1 disabled\) vs 0 \(1 disabled\)/);
  put(".mcp.json", '{"mcpServers":false}');
  const invalid = json(compare, 1).comparison.find(item => item.key === "mcp");
  assert.equal(invalid.claude.inactive.invalid, 1);
  assert.notEqual(invalid.difference, "not observed");
});

test("AC06/07 no execution, no untrusted text, error details or private paths in any sink", t => {
  const { put, audit, run, root } = fixture(t);
  put(model, JSON.stringify({ model: marker, [marker]: marker, env: { API_KEY: marker },
    hooks: { Stop: [{ hooks: [{ type: "command", command: marker }] }] } }));
  put(".mcp.json", JSON.stringify({ mcpServers: { [marker]: { command: marker, args: [marker] } } }));
  put(toml, `[mcp_servers.${marker}]\nurl="https://example.invalid/${marker}"\n`);
  put(".codex/hooks.json", JSON.stringify({ hooks: { [marker]: [{ command: marker }] } }));
  put(`.agents/skills/${marker}/SKILL.md`, skill(marker));
  put("CLAUDE.md", `@${marker}.md`);
  put(`${marker}.md`, marker);
  const r = audit();
  assert.ok(ids(r).includes("AL5103"));
  assert.ok(ids(r).includes("AL2003"));
  assert.equal(trace(r, "model", "claude")[0].value, "[redacted]");
  for (const provider of ["claude", "codex"]) for (const key of ["mcp", "hooks"]) {
    assert.equal(trace(r, key, provider).length, 1);
  }
  put(local, `{"${marker}":?}`);
  run(["audit", "--verbose"], 1);
  run(["audit", "--out", "report.json", "--format", "json"], 1);
  assert.ok(!readFileSync(join(root, "report.json"), "utf8").includes(marker));
  run(["audit", "--agent", marker], 2);
  run(["explain", `source:${marker}`], 2);
  put(".mcp.json", '{"mcpServers":{"bad":{"command":false}}}');
  assert.ok(ids(audit([], 1)).includes("AL4101"));
});

test("AC08 literal imports, cycles, excessive depth, external paths and context heuristics", t => {
  const { put, audit } = fixture(t);
  const forbidden = [put("literal.md", "ignored"), put("fenced.md", "ignored"), put(".env", "ignored"),
    put(".git/ignored.md", "ignored"), put("five.md", "ignored")];
  put("CLAUDE.md", "`@literal.md`\n```\n@fenced.md\n```\n@one.md @missing.md. @../outside.md @.env @.git/ignored.md");
  put("one.md", "@CLAUDE.md @two.md");
  put("two.md", "@three.md");
  put("three.md", "@four.md");
  put("four.md", "@five.md");
  const report = audit([], 0, forbidden);
  assert.equal(report.sources.length, 5);
  for (const id of ["AL1101", "AL1102", "AL1004", "AL5105"]) assert.ok(ids(report).includes(id));
  const large = "x".repeat(16385);
  put("CLAUDE.md", large);
  put("CLAUDE.local.md", large);
  assert.deepEqual(ids(audit()), ["AL2103", "AL2102", "AL2102"]);
  put("CLAUDE.md", "one");
  put("CLAUDE.local.md", "two");
  assert.deepEqual(ids(audit()), []);
});

test("AC08/09 byte and parse limits and safe output refusal", t => {
  const { put, run, audit } = fixture(t);
  const file = put("AGENTS.md", "a".repeat(512 * 1024 + 1));
  assert.ok(ids(audit([], 0, [file])).includes("AL1004"));
  put("AGENTS.md", "a".repeat(512 * 1024));
  const full = audit();
  assert.equal(full.sources.find(s => s.agent === "codex").bytes, 512 * 1024);
  assert.equal(full.context.at(-1).bytes.always, 32768);
  const out = put("out.txt", "original");
  run(["audit", "--out", out], 2);
  assert.equal(readFileSync(out, "utf8"), "original");
  run(["audit", "--out", out, "--overwrite"]);
  assert.match(readFileSync(out, "utf8"), /Coverage/);
  run(["audit", "--out", file, "--overwrite"], 2);
  run(["audit", "--out", "missing/report.json"], 2);
  assert.equal(readFileSync(file).length, 512 * 1024);
  for (const format of ["json", "toml"]) {
    const input = (format === "json" ? "" : "a=") + "[".repeat(40) + "]".repeat(40);
    assert.equal(parseConfig(input, format).id, "AL1004");
  }
});

test("AC10 policy, no coverage, paths, invalid combinations, widths and all command schemas", t => {
  const { audit, run, json, put, root } = fixture(t);
  assert.equal(audit().coverage.status, "none");
  audit(["--strict-coverage"], 2);
  const demo = json(["demo"]);
  assert.deepEqual(json(["demo"]), demo);
  const catalog = json(["rules"]);
  assert.equal(new Set(catalog.rules.map(r => r.id)).size, 18);
  assert.ok(!validate({ ...demo, sources: [{ id: "unknown" }] }));
  put("policy.json", '{"schemaVersion":"1.0","strictCoverage":true}');
  audit(["--config", "policy.json"], 2);
  put("policy.json", '{"schemaVersion":"1.0","includeUser":true}');
  for (const args of [["audit", "--config", "policy.json"], ["audit", ".", "--cwd", "."],
    ["audit", "--target", "../outside"], ["audit", "--target", join(root, "file")], ["audit", "--overwrite"],
    ["compare", "--agents", "codex,codex"], ["demo", "--include-user"], ["explain", "setting:model", ...agent("claude"), ...agent("codex")]]) {
    assert.equal(run(args, 2), "");
  }
  put(model, "{");
  for (const width of [60, 80, 120, 160]) {
    const output = run(["audit"], 1, [], width);
    assert.ok(output.split("\n").every(line => line.length <= width));
    assert.match(output, /AL1001/);
  }
});
