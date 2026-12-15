import type { Agent, Location, Scan } from "./ir.js";

const claude = "https://code.claude.com/docs/en/";
const codex = "https://learn.chatgpt.com/docs/";
export const docs = {
  claude: {
    settings: claude + "settings", instructions: claude + "memory", skills: claude + "skills",
    mcp: claude + "mcp", hooks: claude + "hooks", reference: claude + "settings-reference"
  },
  codex: {
    settings: codex + "config-file/config-basic", instructions: codex + "agent-configuration/agents-md",
    skills: codex + "build-skills", mcp: codex + "extend/mcp", hooks: codex + "hooks",
    reference: codex + "config-file/config-reference"
  }
};
export function adapter(agent: Agent) {
  return { agent, name: agent === "claude" ? "Claude Code" : "Codex", surface: "CLI",
    baseline: "local-files-v1", providerVersion: "unknown", confidence: "conditional",
    reviewed: "2026-12-14", docs: docs[agent] };
}

function rule(severity: "error" | "warning" | "info", confidence: "high" | "conditional" | "heuristic",
              title: string, why: string, next: string, topic: keyof typeof docs.claude) {
  return { severity, confidence, title, why, remediation: next, risk: "manual review", baseline: "local-files-v1",
    docs: [...new Set([docs.claude[topic], docs.codex[topic]])] };
}
const catalog = {
  AL1001: rule("error", "high", "Invalid syntax", "This file cannot be parsed as strict JSON or TOML.", "Repair syntax at the reported position and rescan.", "settings"),
  AL1002: rule("error", "high", "Invalid field type", "A supported field or document has the wrong shape.", "Check the provider reference and correct its type.", "reference"),
  AL1003: rule("warning", "high", "Repeated key", "Multiple definitions make the file ambiguous.", "Keep one definition in this scope.", "settings"),
  AL1004: rule("warning", "high", "Input not fully inspected", "A read, encoding or resource limit interrupted inspection.", "Check permissions, UTF-8 and limits; narrow the scenario.", "settings"),
  AL1101: rule("warning", "high", "Missing instruction import", "A literal local reference has no file.", "Repair the relative path or remove the reference.", "instructions"),
  AL1102: rule("warning", "high", "Circular import", "The reference returns to an active ancestor.", "Remove the back edge from the import chain.", "instructions"),
  AL2001: rule("info", "conditional", "Shadowed model", "A higher inspected layer sets the scalar in this scenario.", "Review both layers; remove an override only if unintended.", "settings"),
  AL2003: rule("info", "conditional", "Project trust unknown", "Codex skips project configuration in untrusted workspaces.", "Verify workspace trust before relying on this layer.", "settings"),
  AL2101: rule("warning", "conditional", "Project guidance exceeds budget", "The modeled Codex byte cap excludes guidance.", "Shorten project guidance or review project_doc_max_bytes.", "instructions"),
  AL2102: rule("info", "heuristic", "Large startup guidance", "More than 16 KiB may consume unnecessary context.", "Move occasional procedures to a skill.", "instructions"),
  AL2103: rule("info", "high", "Repeated guidance", "An earlier active file has identical contents.", "Keep one copy if repetition is unintended.", "instructions"),
  AL3101: rule("error", "high", "Invalid skill metadata", "Required metadata is missing or malformed.", "Check frontmatter syntax and provider-specific fields.", "skills"),
  AL3102: { ...rule("warning", "conditional", "Nonportable skill name", "The Agent Skills standard requires a name matching the directory.", "Align the folder and name for portability; runtime rejection is not assumed.", "skills"), docs: ["https://agentskills.io/specification"] },
  AL3201: rule("warning", "conditional", "Repeated skill name", "Multiple candidates share a name within one agent.", "Disambiguate names or review scope; do not assume a merge.", "skills"),
  AL3202: rule("info", "conditional", "Skill invocation restricted", "Metadata or an inspected selector restricts invocation.", "Check explicit versus automatic invocation and the last matching selector.", "skills"),
  AL4101: rule("error", "high", "Malformed MCP declaration", "A server map or supported transport is malformed.", "Check the server map and command or URL fields.", "mcp"),
  AL5103: rule("warning", "heuristic", "Possible sensitive field present", "A credential-like field was observed; its value was not verified.", "Review privately and avoid storing sensitive values in shared files.", "settings"),
  AL5105: rule("info", "high", "Skipped unsafe or external input", "The input falls outside the safe local file subset.", "Use an ordinary in-root file with a supported literal path.", "instructions")
};
export type RuleId = keyof typeof catalog;
export const rules = (Object.keys(catalog) as RuleId[]).map(id => ({ id, ...catalog[id] }));
export type Finding = typeof rules[number] & { locations: Location[]; fingerprint: string };
export function flag(scan: Scan, id: RuleId, location: Location, ...related: Location[]) {
  const prefix = `${id}-${location.source}`;
  const occurrence = (scan.occurrences.get(prefix) ?? 0) + 1;
  scan.occurrences.set(prefix, occurrence);
  const fingerprint = `${prefix}-${occurrence}`;
  scan.findings.push({ id, ...catalog[id], locations: [location, ...related], fingerprint });
  if (catalog[id].severity === "error" || ["AL1003", "AL1004", "AL5105", "AL1101", "AL1102"].includes(id)) {
    scan.gaps.add(catalog[id].title);
  }
}
