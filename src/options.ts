import { parseArgs } from "node:util";
import { isAbsolute } from "node:path";
import { fileURLToPath } from "node:url";
import { absolute, SafeFS, Usage, workspace } from "./fs.js";
import { agents, type Agent, type Command, type FailOn } from "./ir.js";
import { parseConfig } from "./parse.js";

const string = { type: "string" } as const;
const bool = { type: "boolean" } as const;
const options = {
  cwd: string, target: string, agent: { ...string, multiple: true }, agents: string,
  "include-user": bool, format: string, out: string, overwrite: bool, "fail-on": string,
  "strict-coverage": bool, config: string, verbose: bool, "no-color": bool, help: bool, version: bool
} as const;
export const help = `AgentLens - offline configuration inspector
Usage: agentlens <command> [options]

  audit [path]                 Inspect bounded project inputs
  explain <selector>           Trace the matching evidence
  compare --agents claude,codex
  rules [ALid]                 Describe supported checks
  demo                         Run the packaged scenario

Selectors: ALid, fingerprint, setting:model, source:<relative-path>
  --cwd <directory>            Launch directory instead of path
  --target <file>              Scenario file, not a new cwd
  --agent claude|codex         Repeat to include both
  --include-user               Add known user locations
  --config <file.json>         Explicit local policy v1
  --format text|json           Default: text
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
function policy(fs: SafeFS, root: string, cwd: string, path?: string) {
  if (path === undefined) return {};
  const bad = new Usage("Expected an in-project JSON policy v1 with only failOn and strictCoverage.");
  if (!path.endsWith(".json")) throw bad;
  const file = fs.read(root, absolute(cwd, path));
  if (!file || typeof file === "string") throw bad;
  const parsed = parseConfig(file.text, "json");
  if ("id" in parsed) throw bad;
  const { schemaVersion, failOn, strictCoverage, ...rest } = parsed.data;
  if (schemaVersion !== "1.0" || Object.keys(rest).length || failOn !== undefined && !isFail(failOn) ||
      strictCoverage !== undefined && typeof strictCoverage !== "boolean") throw bad;
  return { failOn, strictCoverage };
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
  if (positionals.length > 2 || argument === "" || (argument && ["compare", "demo"].includes(command)) ||
      command === "explain" && !argument || v.overwrite && !v.out || v.format && !["json", "text"].includes(v.format) ||
      v["fail-on"] && !isFail(v["fail-on"])) throw new Usage("Invalid arguments. See --help.");
  const output = { json: v.format === "json", out: v.out, overwrite: !!v.overwrite, verbose: !!v.verbose };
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
  const config = policy(fs, ws.root, ws.cwd, v.config);
  const failOn = v["fail-on"] ?? config.failOn ?? "error";
  if (!isFail(failOn)) throw new Usage("Invalid failure threshold.");
  return { action: "scan", command: command satisfies Command, ws, selected, explicitAgents: !!v.agent, includeUser: !!v["include-user"],
    selector: command === "explain" ? argument : undefined, failOn,
    strictCoverage: v["strict-coverage"] ?? config.strictCoverage ?? false, ...output } as const;
}
export type Options = Extract<ReturnType<typeof parseOptions>, { action: "scan" }>;
