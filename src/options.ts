import { parseArgs } from "node:util";
import { isAbsolute } from "node:path";
import { fileURLToPath } from "node:url";
import { absolute, contains, SafeFS, Usage, workspace } from "./fs.js";
import { agents, tool, type Agent, type Command, type FailOn } from "./ir.js";
import { readBaseline, readPolicy } from "./policy.js";

const string = { type: "string" } as const;
const bool = { type: "boolean" } as const;
const options = {
  cwd: string, target: string, agent: { ...string, multiple: true }, agents: string,
  "include-user": bool, format: string, out: string, overwrite: bool, "fail-on": string,
  "strict-coverage": bool, config: string, verbose: bool, "no-color": bool, help: bool, version: bool,
  share: bool, baseline: string, ci: bool
} as const;
export const help = `ConfigClue - offline configuration inspector
Usage: ${tool.name} <command> [options]

  ${tool.name} audit [path]          Inspect project inputs
  ${tool.name} explain <selector>    Trace matching evidence
  ${tool.name} compare --agents claude,codex
  ${tool.name} rules [ALid]          Describe supported checks
  ${tool.name} demo                  Run the packaged scenario

Selectors: ALid, fingerprint, setting:<key>, source:<relative-path>
  --cwd <directory>            Launch directory instead of path
  --target <file>              Scenario file, not a new cwd
  --agent claude|codex         Repeat to include both
  --include-user               Add known user locations
  --config <file.json>         Explicit local policy v1
  --format text|json           All commands; default text
  --format html --out <file>   Offline audit or demo report
  --share                      Aggregate HTML only
  --format sarif               Repository audit, SARIF 2.1.0
  --format baseline --out <file.json>
                               Save repository audit fingerprints
  --baseline <file.json>       Gate new findings and coverage loss
  --ci                         Reject user scope and suppressions
  --out <file> [--overwrite]   Write instead of stdout
  --fail-on error|warning|none Default: error
  --strict-coverage            Incomplete coverage exits 2
  --verbose --no-color --version --help

Exit 0: threshold not met; 1: findings; 2: usage,
strict coverage or operational failure. No agent is run.`;

function argumentsFor(args: string[]) {
  try {
    return parseArgs({ args, options, allowPositionals: true, tokens: true });
  } catch (e) {
    if (e instanceof TypeError) throw new Usage("Invalid option or missing value. See --help.");
    throw e;
  }
}
function isFail(value: unknown): value is FailOn {
  return value === "none" || value === "error" || value === "warning";
}
export function parseOptions(args: string[], fs: SafeFS) {
  const { values: v, positionals, tokens } = argumentsFor(args);
  const seen = new Set<string>();
  for (const t of tokens) if (t.kind === "option") {
    if (t.name !== "agent" && seen.has(t.name) || t.value === "") throw new Usage("Repeated or empty option.");
    seen.add(t.name);
  }
  const [command, argument] = positionals;
  if (v.help || v.version) {
    if (seen.size > 1 || positionals.length > (v.help ? 1 : 0)) throw new Usage("Conflicting options.");
    return { action: v.help ? "help" : "version" } as const;
  }
  if (command !== "audit" && command !== "compare" && command !== "demo" &&
      command !== "rules" && command !== "explain") throw new Usage("Choose a command. See --help.");
  const format = v.format ?? "text";
  if (positionals.length > 2 || argument === "" || (argument && ["compare", "demo"].includes(command)) ||
      command === "explain" && !argument || v.overwrite && !v.out ||
      !["json", "text", "html", "sarif", "baseline"].includes(format) ||
      v["fail-on"] && !isFail(v["fail-on"])) throw new Usage("Invalid arguments. See --help.");
  if (format === "html" && (!v.out || command !== "audit" && command !== "demo") || v.share && format !== "html") {
    throw new Usage("HTML requires audit or demo and --out. Use --share only with HTML.");
  }
  if ((v.ci || v.baseline || format === "baseline" || format === "sarif") && (command !== "audit" || v["include-user"])) {
    throw new Usage("CI, baseline and SARIF require audit without --include-user.");
  }
  if (format === "baseline" && (!v.out?.endsWith(".json") || v.baseline)) {
    throw new Usage("Write a baseline with --out <file.json> and no --baseline input.");
  }
  const output = { format, share: !!v.share, out: v.out, overwrite: !!v.overwrite, verbose: !!v.verbose };
  if (command === "rules") {
    if ([...seen].some(k => !["format", "out", "overwrite", "verbose", "no-color"].includes(k))) {
      throw new Usage("Rules does not inspect a project.");
    }
    return { action: "rules", argument, ...output } as const;
  }
  const demo = command === "demo";
  if (command === "audit" && argument && v.cwd || v.target && isAbsolute(v.target) ||
      command === "explain" && (v.agent?.length ?? 0) > 1) throw new Usage("Conflicting scope. See --help.");
  if (demo && (v.cwd || v.target || v["include-user"] || v.config || v.agent)) throw new Usage("Demo uses packaged inputs only.");
  if (command === "compare" ? v.agent || !["claude,codex", "codex,claude"].includes(v.agents ?? "") : v.agents) {
    throw new Usage("Use --agents claude,codex only with compare.");
  }
  const selected: Agent[] = agents.filter(a => !v.agent || v.agent.includes(a));
  if (v.agent && selected.length !== v.agent.length) throw new Usage("Choose distinct supported agents.");
  const input = demo ? fileURLToPath(new URL("../demo/", import.meta.url)) : command === "audit" ? argument : undefined;
  const ws = workspace(v.cwd ?? input, v.target, demo);
  if (format === "baseline" && v.out && !contains(ws.root, absolute(process.cwd(), v.out))) {
    throw new Usage("Choose a baseline destination inside the project.");
  }
  const policy = readPolicy(fs, ws.root, ws.cwd, v.config, !!v.ci);
  const baseline = v.baseline ? readBaseline(fs, ws.root, ws.cwd, v.baseline) : undefined;
  const failOn = v["fail-on"] ?? policy.failOn ?? "error";
  if (!isFail(failOn)) throw new Usage("Invalid failure threshold.");
  // Only fixed option names cross the text-rendering boundary, never the original arguments.
  const repeat = ["cwd", "target", "agent", "include-user", "config"]
    .filter(name => seen.has(name) && (name !== "agent" || selected.length === 1))
    .map(name => `--${name}`);
  return { action: "scan", command: command satisfies Command, ws, selected, explicitAgents: !!v.agent, includeUser: !!v["include-user"],
    followUp: { auditPath: command === "audit" && !!argument, repeat },
    selector: command === "explain" ? argument : undefined, failOn, policy, baseline,
    strictCoverage: v["strict-coverage"] ?? policy.strictCoverage ?? false, ...output } as const;
}
export type Options = Extract<ReturnType<typeof parseOptions>, { action: "scan" }>;
