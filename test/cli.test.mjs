import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import test from "node:test";
import Ajv from "ajv";
import { frontmatter } from "../dist/frontmatter.js";
import { SafeFS } from "../dist/fs.js";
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
  const dir = mkdtempSync(join(realpathSync(tmpdir()), "configclue-test-"));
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
        CONFIGCLUE_QA_VALUE: marker,
        CONFIGCLUE_QA_GUARD: JSON.stringify({ root, forbidden: args.includes("--include-user") ? forbidden : [home, ...forbidden] })
      }
    });
    assert.match(result.output[3], /^ready\nreads:\d+\n$/);
    assert.doesNotMatch(result.stdout + result.stderr, new RegExp(`${marker}|\\x1b|configclue-test-`, "i"));
    assert.equal(result.status, code, result.stderr);
    if (result.stderr && !result.stderr.includes("coverage regressed")) {
      assert.equal(code, 2);
      assert.equal(result.stdout, "");
    }
    return result.stdout;
  }
  function json(args, code, forbidden) {
    const output = JSON.parse(run([...args, "--format", "json"], code, forbidden));
    assert.ok(validate(output), JSON.stringify(validate.errors));
    assert.equal(output.tool.name, "configclue");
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
  const { put, home, root, audit, run } = fixture(t);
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
  assert.match(run([...compare, "--include-user"], 0, [], 160), /instructions: [^\n]+Codex project excluded: untrusted/);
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
  assert.match(run(["--help"]), /ConfigClue[\s\S]+configclue audit \[path\]/);
  assert.match(run(["demo"], 0, [], 60), /1 more finding\. .*demo --verbose/);
  assert.doesNotMatch(run(["demo", "--verbose"]), /\bexplain\b/i);
  assert.ok(validate({ ...demo, tool: { name: "agentlens", version: "0.2.0-rc.1" } }));
  assert.ok(!validate({ ...demo, tool: { name: "unrelated", version: demo.tool.version } }));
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

test("RC01 count omitted instructions and explain an opaque missing skill separately", t => {
  const { put, run, json } = fixture(t);
  for (const level of ["", "a/", "a/b/", "a/b/c/", "a/b/c/d/"]) put(`${level}AGENTS.md`, `Level ${level}`);
  put(`.claude/skills/${marker}/note.md`, "not the entry point");
  put(".claude/skills/synced/SKILL.md", skill("reserved"));
  const args = ["--cwd", "a/b/c/d"];
  const summary = run([...compare, ...args]);
  assert.match(summary, /\+2 more/);
  assert.doesNotMatch(summary, /<level:2>\/AGENTS/);
  assert.match(summary, /<level:4>\/AGENTS\.md/);
  assert.match(run([...compare, ...args, "--verbose"]), /<level:2>\/AGENTS\.md/);
  const report = json([...compare, ...args]);
  const row = report.comparison.find(r => r.key === "skills");
  assert.equal(row.claude.inactive.missing, 1);
  assert.equal(row.claude.inactive.unsupported, 1);
  const source = report.sources.find(s => s.state === "missing");
  const explain = json(["explain", `source:${source.path}`, ...args]);
  assert.equal(explain.findings[0].id, "AL1004");
  assert.match(explain.findings[0].remediation, /Add SKILL\.md/);
  assert.equal(explain.sources.length, 1);
  assert.equal(trace(explain, "skills", "claude")[0].status, "undiscoverable");
});

test("source CLI hints round-trip nested audits without printing private arguments or expanding scope", t => {
  const { put, run } = fixture(t);
  const folder = `${marker}-nested`;
  const target = `${marker}-file.ts`;
  put(`${folder}/${model}`, '{"model":"sonnet"}');
  put(`${folder}/${local}`, '{"model":"opus"}');
  put(`${folder}/CLAUDE.md`, "@missing.md");
  const scope = ["--cwd", folder, "--target", target, "--agent", "claude", "--include-user"];
  const output = run(["audit", ...scope, "--verbose"], 0, [], 60);
  assert.ok(output.trimEnd().split("\n").every(line => line.length <= 60));
  assert.equal(output.match(/original launcher/g)?.length, 1);
  assert.equal(output.match(/replace configclue with node dist\/cli\.js/g)?.length, 1);
  assert.match(output, /--cwd,\s+--target,\s+--agent,\s+--include-user/);
  const match = output.match(/\bconfigclue explain\s+(AL2001-[\w-]+)/);
  assert.ok(match);
  assert.match(run(["explain", match[1], ...scope]), /selected opus at <level:1>\/\.claude\/settings\.local\.json/);
  assert.equal(run(["explain", match[1]], 2), "");
  const positional = run(["audit", folder]);
  assert.match(positional, /original audit path as --cwd/);
  assert.doesNotMatch(positional, /--target|--include-user|--agent|--config/);
  put(model, '{"model":"haiku"}');
  put(local, '{"model":"sonnet"}');
  const command = run(["audit"]).match(/^ +configclue (explain AL2001-[\w-]+)$/m);
  assert.ok(command);
  assert.match(run(command[1].split(" ")), /selected sonnet at \.claude\/settings\.local\.json/);
  assert.doesNotMatch(run(["demo"]), /\bexplain\b/i);
});

test("RC01 the collapsed summary exposes a same-size leaf override in actual chain order", t => {
  const { put, run } = fixture(t);
  put("CLAUDE.md", "separate");
  for (const [i, level] of ["", "a/", "a/b/", "a/b/c/"].entries()) put(`${level}AGENTS.md`, `body${i}`);
  const args = [...compare, "--cwd", "a/b/c"];
  const before = run(args);
  put("a/b/c/AGENTS.override.md", "other");
  const after = run(args);
  assert.match(before, /<level:3>\/AGENTS\.md/);
  assert.match(after, /AGENTS\.md, <level:1>\/AGENTS\.md, \.\.\. \(\+1 more\),\s+<level:3>\/AGENTS\.override\.md/);
  assert.equal(after.match(/AGENTS(?:\.override)?\.md/g).length, 3);
  assert.match(run([...args, "--verbose"]), /<level:2>\/AGENTS\.md,\s+<level:3>\/AGENTS\.override\.md/);
});

test("RC02 fingerprints survive unrelated insertions, whitespace and private renames", t => {
  const { put, audit } = fixture(t);
  put(local, "{?");
  put("CLAUDE.md", `@missing.md @${marker}.md`);
  const previous = audit([], 1).findings.map(f => f.fingerprint);
  assert.equal(new Set(previous).size, 3);
  put(model, "{}");
  put(local, "\n\n{?");
  put("CLAUDE.md", "\n@different.md\n@renamed.md");
  assert.deepEqual(audit([], 1).findings.map(f => f.fingerprint), previous);
  put(model, "{?");
  assert.equal(new Set(audit([], 1).findings.map(f => f.fingerprint)).size, 4);
});

test("RC declaration locations, permissions inventory and honest target exclusions", t => {
  const { put, audit, json } = fixture(t);
  put(model, `{"permissions":{\n"deny":["${marker}"],\n"allow":["${marker}"]},"hooks":{\n"Stop":[],\n"SessionStart":[]}}`);
  put(".mcp.json", '{"mcpServers":{\n"one":{"command":"hidden"},\n"two":{"command":"hidden"}}}');
  put(toml, `# model = "ignored"\n  model = "gpt-5"\napproval_policy="on-request"\nsandbox_mode="${marker}"\n` +
    `[mcp_servers.first]\ncommand="hidden"\n  [mcp_servers."second"]\nurl="hidden"`);
  put(".claude/rules/t.md", '---\npaths: ["src/**/*.ts"]\n---\nbody');
  const r = audit(["--target", "src/guide.md"]);
  assert.deepEqual(trace(r, "hooks", "claude").map(c => c.location.line), [4, 5]);
  assert.deepEqual(trace(r, "mcp", "claude").map(c => c.location.line), [2, 3]);
  assert.deepEqual(trace(r, "mcp", "codex").map(c => [c.location.line, c.location.column]), [[5, 1], [7, 3]]);
  assert.equal(trace(r, "model", "codex")[0].location.column, 3);
  assert.equal(trace(r, "instructions", "claude")[0].status, "excluded");
  assert.equal(trace(r, "sandbox_mode", "codex")[0].status, "unsupported");
  assert.equal(trace(r, "approval_policy", "codex")[0].value, "on-request");
  const permissions = json(["explain", "setting:permissions"]);
  assert.deepEqual(trace(permissions, "permissions", "claude").map(c => c.location.line), [2, 3]);
  assert.equal(permissions.entries[0].runtime, "unknown");
});

test("RC06 opening may change ctime, but a later descriptor mutation invalidates the read", t => {
  const { put, root } = fixture(t);
  const file = put("CLAUDE.md", "fixture");
  const original = fs.fstatSync;
  let calls = 0;
  const stats = t.mock.method(fs, "fstatSync", fd => {
    const result = original(fd);
    result.ctimeMs = ++calls <= 3 ? 42 : 43;
    return result;
  });
  syncBuiltinESMExports();
  try {
    assert.deepEqual(new SafeFS().read(root, file), { text: "fixture", bytes: 7 });
    assert.equal(new SafeFS().read(root, file), "limit");
  } finally {
    stats.mock.restore();
    syncBuiltinESMExports();
  }
});

test("RC03 losing an entire provider fails the gate with otherwise complete coverage", t => {
  const { put, audit, run, root } = fixture(t);
  put(model, "{}");
  const project = put(toml, 'model="gpt-5"');
  run(["audit", "--format", "baseline", "--out", "base.json"]);
  const saved = JSON.parse(readFileSync(join(root, "base.json")));
  assert.deepEqual(saved.providers, ["claude", "codex"]);
  rmSync(project);
  const report = audit(["--baseline", "base.json", "--fail-on", "none"], 2);
  assert.equal(report.coverage.status, "complete-for-declared-scope");
  assert.equal(report.policy.coverageRegression, true);
});

test("RC03/04 opaque skill replacements and repeated declarations cannot inherit a waiver", t => {
  const { put, audit, root, run } = fixture(t);
  const unused = put(".claude/skills/first/README.md", "placeholder");
  put("CLAUDE.md", "@a.md @b.md");
  const initial = audit();
  assert.equal(initial.findings.length, 3);
  assert.ok(initial.findings.every(f => f.binding === "scan-only"));
  run(["audit", "--format", "baseline", "--out", "base.json"]);
  assert.deepEqual(JSON.parse(readFileSync(join(root, "base.json"))).fingerprints, []);
  rmSync(unused);
  rmSync(dirname(unused), { recursive: true });
  put(".claude/skills/second/README.md", "placeholder");
  const now = audit(["--baseline", "base.json", "--fail-on", "warning"], 1);
  assert.equal(now.policy.newFindings, 3);
  const fingerprint = initial.findings.find(f => f.id === "AL1004").fingerprint;
  put("policy.json", JSON.stringify({ schemaVersion: "1.0", suppressions: [
    { fingerprint, reason: "manual review", expires: "2099-01-01" }
  ] }));
  run(["audit", "--config", "policy.json"], 2);
});
