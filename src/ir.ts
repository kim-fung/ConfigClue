import type { Finding } from "./rules.js";

export const tool = { name: "configclue", version: "0.2.0-rc.2" } as const;
export const limits = {
  files: 1000, fileBytes: 524288, totalBytes: 20971520, directoryEntries: 1000,
  importDepth: 32, claudeHops: 4, parseDepth: 32, nodes: 10000, references: 1000
};
export const agents = ["claude", "codex"] as const;
export type Agent = typeof agents[number];
export type Command = "audit" | "compare" | "explain" | "demo";
export type FailOn = "none" | "warning" | "error";
export type Kind = "settings" | "instruction" | "rule" | "import" | "skill" | "mcp" | "hooks";
export type Mode = "always" | "conditional" | "on-demand" | "inventory";
export type Status = "selected" | "shadowed" | "unknown" | "invalid" | "disabled" |
  "manual-only" | "undiscoverable" | "candidate" | "excluded" | "truncated" | "unsupported";
export interface Point { line: number; column: number }
export interface Location extends Point { source: string }
export interface Source {
  id: string;
  agent: Agent;
  kind: Kind;
  path: string;
  scope: "user" | "project" | "shared" | "local" | "target";
  level: number;
  bytes: number;
  state: "read" | "invalid" | "skipped" | "missing";
  via?: Location;
}
export interface Contribution {
  location: Location;
  status: Status;
  reason: string;
  evidence?: Location;
  value?: string;
  bytes?: number;
}
export interface Entry {
  agent: Agent;
  key: "model" | "instructions" | "skills" | "mcp" | "hooks" | "permissions" | "approval_policy" | "sandbox_mode";
  strategy: "scalar" | "concatenate" | "first-per-level" | "inventory";
  activation: Mode;
  runtime: "unknown";
  docs: string;
  contributions: Contribution[];
}
export interface Scenario {
  agents: Agent[];
  cwdDepth: number;
  target: "none" | "contained";
  includeUser: boolean;
  boundary: "git" | "cwd" | "demo";
  projectTrust: "unknown" | "trusted" | "untrusted";
  platform: "windows" | "macos" | "linux" | "other";
  failOn: FailOn;
  strictCoverage: boolean;
}
export interface Scan {
  sources: Source[];
  entries: Entry[];
  findings: Finding[];
  occurrences: Map<string, number>;
  identities: Map<string, { slot: string; persistent: boolean }>;
  gaps: Set<string>;
}
export const start: Point = { line: 1, column: 1 };
export const at = (s: Source, point = start): Location => ({ source: s.id, ...point });
export function entry(agent: Agent, key: Entry["key"], strategy: Entry["strategy"],
                      activation: Mode, docs: string, contributions: Contribution[]): Entry {
  return { agent, key, strategy, activation, docs, runtime: "unknown", contributions };
}
