// Research only: run the already-built local ConfigClue CLI, never a provider or competitor.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve, sep } from "node:path";

const project = resolve(import.meta.dirname, "..", "..");
const dist = join(project, "dist");
const guard = join(project, "tests", "acceptance", "guard.cjs");
const cases = JSON.parse(readFileSync(join(import.meta.dirname, "cases.json"), "utf8"));
const { name, version } = JSON.parse(readFileSync(join(project, "package.json"), "utf8"));
assert.equal(name, "configclue", "Expected a ConfigClue checkout");

function buildId() {
  const hash = createHash("sha256");
  for (const name of readdirSync(dist).filter(n => n.endsWith(".js")).sort()) {
    hash.update(name).update("\0").update(readFileSync(join(dist, name))).update("\0");
  }
  return hash.digest("hex");
}

function replay(id, { cwd, target, files }) {
  const base = mkdtempSync(join(realpathSync(tmpdir()), "configclue-research-"));
  try {
    const repo = join(base, "repo");
    const home = join(base, "home");
    mkdirSync(join(repo, ".git"), { recursive: true });
    mkdirSync(home);
    const include = Object.keys(files).some(key => key.startsWith("home/"));
    for (const [key, text] of Object.entries(files)) {
      assert.match(key, /^(repo|home)\/[\w./-]+$/);
      assert(!key.split("/").includes(".."));
      const file = resolve(base, key);
      assert(file.startsWith(base + sep));
      const body = text
        .replaceAll("@REPO@", () => JSON.stringify(repo.split(sep).join("/")).slice(1, -1))
        .replaceAll("@NATIVE_REPO@", () => JSON.stringify(repo).slice(1, -1));
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, body, { flag: "wx" });
    }
    const launch = resolve(repo, cwd);
    assert(launch === repo || launch.startsWith(repo + sep));
    const compare = ["compare", "--agents", "claude,codex"];
    const runs = [compare];
    if (target) {
      assert(resolve(launch, target).startsWith(repo + sep));
      runs.push([...compare, "--target", target]);
    }
    if (id === "F01") {
      for (const agent of ["claude", "codex"]) runs.push(["explain", "setting:model", "--agent", agent]);
    }
    for (const args of runs) {
      const result = spawnSync(process.execPath, [
        "--permission", `--allow-fs-read=${base}`, `--allow-fs-read=${project}`,
        "--require", guard, join(dist, "cli.js"), ...args,
        ...(include ? ["--include-user"] : []), "--format", "json"
      ], {
        cwd: launch, encoding: "utf8", timeout: 10000, stdio: ["ignore", "pipe", "pipe", "pipe"],
        env: {
          HOME: home, USERPROFILE: home, TEMP: base, TMP: base, TMPDIR: base,
          CODEX_HOME: join(home, ".codex"), CLAUDE_CONFIG_DIR: join(home, ".claude"),
          CONFIGCLUE_QA_GUARD: JSON.stringify({ root: base, forbidden: include ? [] : [home] })
        }
      });
      if (result.error) throw result.error;
      assert.match(result.output[3], /^ready\nreads:\d+\n$/, `${id}: check guard`);
      assert([0, 1].includes(result.status), `${id}: unexpected exit ${result.status}`);
      assert(!/fixture-never-run|fixture-opaque-arg|configclue-research-/.test(result.stdout + result.stderr),
        `${id}: possible fixture data leak`);
      const report = JSON.parse(result.stdout);
      assert(report.tool?.name === name && report.tool.version === version, `${id}: rebuild the local ConfigClue CLI`);
      assert.equal(report.exitCode, result.status);
      const sources = new Map(report.sources.map(s => [s.id, s]));
      const entries = report.entries.map(({ agent, key, contributions }) => {
        const states = contributions.map(c => {
          const source = sources.get(c.location.source);
          assert(source, `${id}: missing contribution source`);
          return `${source.scope}/${c.status}${c.bytes === undefined ? "" : `:${c.bytes}`}`;
        });
        return `${agent}.${key}=${states.join(",")}`;
      });
      console.log(id, args[0], report.scenario.target, report.scenario.projectTrust, report.coverage.status,
        entries.join(" "), report.findings.map(f => f.id).join(","));
      if (id === "F01") console.log(JSON.stringify({
        sources: Object.fromEntries(report.sources.map(s => [s.id, s.path])),
        evidence: report.comparison ?? report.entries
      }));
      if (id === "F11") console.log(JSON.stringify({
        summary: report.comparison.find(row => row.key === "mcp"),
        declarations: report.entries.filter(entry => entry.key === "mcp")
      }));
    }
  } finally {
    rmSync(base, { recursive: true });
  }
}

const before = buildId();
console.log(`${name}@${version}`, process.platform, process.version, "CLI modules SHA-256", before);
for (const [id, row] of Object.entries(cases)) replay(id, row);
assert.equal(buildId(), before, "CLI changed during replay; discard this run");
