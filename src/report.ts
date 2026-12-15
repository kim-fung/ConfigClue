import { Discovery } from "./discovery.js";
import { SafeFS, Usage } from "./fs.js";
import { at, entry, limits, tool, type Agent, type Entry, type Scan, type Scenario } from "./ir.js";
import { adapter, docs, finalizeIdentities, rules } from "./rules.js";
import { resolveModel } from "./resolve.js";
import type { Options } from "./options.js";
import { accessSettings, extensions, skills } from "./inventory.js";
import { claudeGuidance, codexGuidance } from "./instructions.js";
import { applyPolicy } from "./policy.js";

const header = { schemaVersion: "1.0", tool, redactionMode: "default" };
export function catalog(id?: string) {
  const selected = rules.filter(rule => !id || id === rule.id);
  if (!selected.length) throw new Usage(`Unknown rule. Use ${tool.name} rules.`);
  return { ...header, command: "rules", rules: selected, exitCode: 0 } as const;
}

function focus(discovery: Discovery, selector?: string) {
  const { findings, entries, sources } = discovery.scan;
  if (!selector) return { entries, findings, sources };
  const match = selector.startsWith("source:") ? selector.slice(7).replaceAll("\\", "/").replace(/^\.\//, "") : "";
  const setting = selector.startsWith("setting:") ? selector.slice(8) : undefined;
  const ids = new Set(sources.filter(s => match === discovery.lookup.get(s.id) || match === s.path).map(s => s.id));
  const selected = findings.filter(f => f.id === selector || f.fingerprint === selector);
  for (const f of selected) for (const loc of f.locations) ids.add(loc.source);
  const related = entries.flatMap(e => {
    if (setting) return e.key === setting ? [e] : [];
    const contributions = e.contributions.filter(c => ids.has(c.location.source));
    if (!contributions.length) return [];
    return e.strategy === "inventory" ? [{ ...e, contributions }] : [e];
  });
  if (setting && new Set(related.map(e => e.agent)).size > 1) throw new Usage("Ambiguous setting; choose one --agent.");
  for (const e of related) for (const c of e.contributions) {
    ids.add(c.location.source);
    if (c.evidence) ids.add(c.evidence.source);
  }
  if (!ids.size) throw new Usage("No matching evidence. Check audit output and the scenario.");
  const diagnostics = selected.length ? selected : findings.filter(f => f.locations.some(l => ids.has(l.source)));
  for (const f of diagnostics) for (const loc of f.locations) ids.add(loc.source);
  for (const s of sources.toReversed()) if (ids.has(s.id) && s.via) ids.add(s.via.source);
  return { entries: related, sources: sources.filter(s => ids.has(s.id)), findings: diagnostics };
}

function context(scan: Scan, agent: Agent, cap: number | null) {
  const bytes = { always: 0, conditional: 0, "on-demand": 0 };
  for (const e of scan.entries) {
    if (e.agent !== agent || e.activation === "inventory") continue;
    for (const c of e.contributions) {
      if (!["disabled", "invalid", "undiscoverable", "unsupported", "excluded", "shadowed"].includes(c.status)) bytes[e.activation] += c.bytes ?? 0;
    }
  }
  return { agent, unit: "UTF-8 bytes", bytes, projectDocMaxBytes: agent === "codex" ? cap : null };
}

const topics = ["instructions", "skills", "mcp", "hooks", "model"] as const;
function compare(d: Discovery) {
  const missing = new Set(d.scan.sources.filter(s => s.state === "missing").map(s => s.id));
  function view(agent: Agent, key: Entry["key"]) {
    const observed = d.scan.entries.filter(e => e.agent === agent && e.key === key).flatMap(e => e.contributions);
    const inactive = { disabled: 0, invalid: 0, ineligible: 0, unknown: 0, shadowed: 0, missing: 0, unsupported: 0 };
    const candidates = observed.filter(c => {
      switch (c.status) {
        case "disabled": case "invalid": case "unknown": case "shadowed": case "unsupported": inactive[c.status]++; return false;
        case "undiscoverable": inactive[missing.has(c.location.source) ? "missing" : "unsupported"]++; return false;
        case "excluded": inactive.ineligible++; return false;
        default: return true;
      }
    });
    return { sources: [...new Set(observed.map(c => c.location.source))], inactive,
      count: candidates.length, model: candidates.find(c => c.status === "selected")?.value };
  }
  return topics.map(key => {
    const claude = view("claude", key);
    const codex = view("codex", key);
    const left = new Set(claude.sources.map(id => d.lookup.get(id)));
    const sharedFiles = codex.sources.filter(id => left.has(d.lookup.get(id))).length;
    const difference = d.projectTrust === "untrusted" && key === "instructions" ?
      "Codex project excluded: untrusted; user guidance remains eligible" :
      !claude.sources.length && !codex.sources.length ? "not observed" :
      !claude.count && !codex.count ? "observed; no eligible candidates" :
      !claude.count ? "Codex candidates only" : !codex.count ? "Claude candidates only" :
      key === "model" ? "provider-specific; not equivalent" :
      sharedFiles === claude.sources.length && sharedFiles === codex.sources.length ? "shared files; activation may differ" : "different sources";
    return { key, claude, codex, sharedFiles, difference };
  });
}

export function inspect(o: Options, fs: SafeFS) {
  const { ws, selected, includeUser, strictCoverage, failOn, command } = o;
  const discovery = new Discovery(fs, ws, includeUser);
  const { scan } = discovery;
  let cap: number | null = null;
  for (const agent of selected) {
    const layers = discovery.settings(agent);
    resolveModel(scan, agent, layers);
    accessSettings(discovery, agent, layers);
    extensions(discovery, agent, layers);
    const sites = agent === "claude" ? claudeGuidance(discovery) : discovery.sites(agent);
    if (agent === "codex") cap = codexGuidance(discovery, layers);
    skills(discovery, agent, layers, sites);
  }
  for (const s of scan.sources) {
    if (s.kind === "settings" || !(s.state === "skipped" || s.state === "invalid" && s.kind !== "skill")) continue;
    const key = s.kind === "skill" ? "skills" : s.kind === "mcp" || s.kind === "hooks" ? s.kind : "instructions";
    scan.entries.push(entry(s.agent, key, "inventory", "inventory", docs[s.agent][key], [{
      location: at(s), status: s.state === "invalid" ? "invalid" : "unsupported",
      reason: s.state === "invalid" ? "Invalid document; declarations unavailable." : "Outside supported inspection limits."
    }]));
  }
  const active = command === "audit" && !o.explicitAgents ? selected.filter(a => scan.sources.some(s => s.agent === a)) : selected;
  const status = !scan.sources.length ? "none" : scan.gaps.size ? "partial" : "complete-for-declared-scope";
  finalizeIdentities(scan);
  const policy = { ...applyPolicy(scan.findings, o.policy, status, o.baseline, scan.sources), baseline: !!o.baseline };
  const paths = new Map(scan.sources.map(s => [s.id, s.path]));
  const severity = { error: 0, warning: 1, info: 2 };
  const confidence = { high: 0, conditional: 1, heuristic: 2 };
  const order = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
  scan.findings.sort((a, b) => severity[a.severity] - severity[b.severity] || confidence[a.confidence] - confidence[b.confidence] ||
    order(a.id, b.id) || order(paths.get(a.locations[0]!.source)!, paths.get(b.locations[0]!.source)!) ||
    a.locations[0]!.line - b.locations[0]!.line || a.locations[0]!.column - b.locations[0]!.column);
  const scenario: Scenario = {
    agents: active, cwdDepth: ws.levels.length - 1, target: ws.file ? "contained" : "none", includeUser,
    boundary: ws.demo ? "demo" : ws.git ? "git" : "cwd", projectTrust: discovery.projectTrust,
    platform: process.platform === "win32" ? "windows" : process.platform === "darwin" ? "macos" :
      process.platform === "linux" ? "linux" : "other",
    failOn, strictCoverage
  };
  const assumptions = ["Selected means among inspected files only. Runtime winners are unknown.",
    "Higher policy, environment, flags, profiles and session overrides may change results."];
  if (active.includes("codex")) assumptions.push(discovery.projectTrust === "unknown" ?
    "Codex project layers assume trust; actual trust is unknown." : "Codex trust uses the exact cwd or project-root entry in the user file.");
  if (active.includes("claude")) assumptions.push("Claude local placement assumes ordinary ownership and a fresh launch.");
  const notInspected = ["Managed and system policy, runtime state, plugins, authentication and ancestors outside the boundary.",
    "Installed versions, custom provider homes, permission matches, hook execution and server connectivity."];
  if (!includeUser) notInspected.push("User files (opt in with --include-user).");
  if (discovery.projectTrust === "untrusted") notInspected.push("Codex project files excluded by the untrusted scenario.");
  const coverage = { status, assumptions, notInspected, gaps: [...scan.gaps].sort(), limits };
  const focusResult = focus(discovery, o.selector);
  const failed = focusResult.findings.some(f => !f.suppressed && f.isNew !== false &&
    (f.severity === "error" || failOn === "warning" && f.severity === "warning"));
  const exitCode = policy.coverageRegression || strictCoverage && status !== "complete-for-declared-scope" ?
    2 : failOn !== "none" && failed ? 1 : 0;
  const comparison = command === "compare" || command === "demo" || command === "audit" && active.length === 2 ?
    compare(discovery) : undefined;
  return { ...header, command, scenario, adapters: active.map(adapter), ...focusResult, comparison,
    context: active.map(a => context(scan, a, cap)), coverage, policy, exitCode };
}
export type Report = ReturnType<typeof inspect> | ReturnType<typeof catalog>;
