import { absolute, type SafeFS, Usage } from "./fs.js";
import { agents, type Agent, type FailOn, type Source } from "./ir.js";
import { filled, parseConfig, table, type Table } from "./parse.js";
import { rules, type Finding, type RuleId } from "./rules.js";

const levels = { info: 0, warning: 1, error: 2 };
const coverageRank = { none: 0, partial: 1, "complete-for-declared-scope": 2 };
type Coverage = keyof typeof coverageRank;
const known = new Map<string, typeof rules[number]>(rules.map(rule => [rule.id, rule]));
// Even maximum-length fingerprints must round-trip within SafeFS's 512 KiB input limit.
const maxFingerprints = 3000;
const baselineKind = "configclue-baseline";

export interface Policy {
  failOn?: FailOn;
  strictCoverage?: boolean;
  severities?: Partial<Record<RuleId, Finding["severity"]>>;
  suppressions?: { fingerprint: string; expires: string }[];
}
export interface Baseline {
  schemaVersion: "1.0";
  kind: typeof baselineKind;
  version: 1;
  coverage: Coverage;
  providers: Agent[];
  fingerprints: string[];
}

function read(fs: SafeFS, root: string, cwd: string, path: string, bad: Usage) {
  if (!path.endsWith(".json")) throw bad;
  const file = fs.read(root, absolute(cwd, path));
  if (!file || typeof file === "string") throw bad;
  const parsed = parseConfig(file.text, "json");
  if ("id" in parsed) throw bad;
  return parsed.data;
}

function fields(data: unknown, allowed: string[], bad: Usage): Table {
  if (!table(data) || Object.keys(data).some(key => !allowed.includes(key))) throw bad;
  return Object.assign(Object.create(null) as Table, data);
}

function fingerprint(value: unknown): value is string {
  return typeof value === "string" && /^AL[0-9]{4}-[a-zA-Z0-9-]{1,120}$/.test(value) && known.has(value.slice(0, 6));
}

function date(value: unknown): value is string {
  if (typeof value !== "string" || !/^(?!0000)[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value)) return false;
  const parsed = new Date(value);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function readPolicy(fs: SafeFS, root: string, cwd: string, path: string | undefined, ci: boolean): Policy {
  if (path === undefined) return {};
  const bad = new Usage("Expected a valid in-project JSON policy v1. Check rule IDs, severity and dated suppressions.");
  const { schemaVersion, failOn, strictCoverage, severities, suppressions } = fields(read(fs, root, cwd, path, bad),
    ["schemaVersion", "failOn", "strictCoverage", "severities", "suppressions"], bad);
  if (schemaVersion !== "1.0" || failOn !== undefined && failOn !== "none" && failOn !== "warning" && failOn !== "error" ||
      strictCoverage !== undefined && typeof strictCoverage !== "boolean") throw bad;
  const policy: Policy = { failOn, strictCoverage };
  if (severities !== undefined) {
    if (!table(severities)) throw bad;
    policy.severities = {};
    for (const [id, severity] of Object.entries(severities)) {
      const rule = known.get(id);
      if (!rule || severity !== "info" && severity !== "warning" && severity !== "error") throw bad;
      if (id.startsWith("AL5") && levels[severity] < levels[rule.severity]) {
        throw new Usage("Policy cannot lower a security rule's severity.");
      }
      policy.severities[rule.id] = severity;
    }
  }
  if (suppressions !== undefined) {
    if (!Array.isArray(suppressions) || suppressions.length > 1000) throw bad;
    if (ci && suppressions.length) throw new Usage("Suppressions are not allowed in CI.");
    const seen = new Set<string>();
    policy.suppressions = [];
    for (const item of suppressions) {
      const { fingerprint: key, reason, expires } = fields(item, ["fingerprint", "reason", "expires"], bad);
      if (!fingerprint(key) || key.endsWith("-scan") || seen.has(key) || !filled(reason) || [...reason].length > 256 ||
          /[\x00-\x1f\x7f-\x9f]/.test(reason) || !date(expires)) throw bad;
      seen.add(key);
      // The justification is private; only the validated match and date leave this boundary.
      policy.suppressions.push({ fingerprint: key, expires });
    }
  }
  return policy;
}

function baseline(data: Table, bad: Usage): Baseline {
  const { schemaVersion, kind, version, coverage, fingerprints, providers } = fields(data,
    ["schemaVersion", "kind", "version", "coverage", "fingerprints", "providers"], bad);
  if (schemaVersion !== "1.0" || (kind !== baselineKind && kind !== "agentlens-baseline") || version !== 1 ||
      coverage !== "none" && coverage !== "partial" && coverage !== "complete-for-declared-scope" ||
      !Array.isArray(providers) || !providers.every((a): a is Agent => a === "claude" || a === "codex") ||
      new Set(providers).size !== providers.length ||
      !Array.isArray(fingerprints) || fingerprints.length > maxFingerprints || !fingerprints.every(fingerprint) ||
      fingerprints.some(fp => fp.endsWith("-scan")) || new Set(fingerprints).size !== fingerprints.length) throw bad;
  return { schemaVersion, kind: baselineKind, version, coverage, fingerprints, providers };
}

export function readBaseline(fs: SafeFS, root: string, cwd: string, path: string): Baseline {
  const bad = new Usage("Expected a valid in-project ConfigClue JSON baseline v1.");
  return baseline(read(fs, root, cwd, path, bad), bad);
}

function represented(sources: Source[]) {
  return agents.filter(a => sources.some(s => s.agent === a && s.scope !== "user" && s.state !== "missing" && s.state !== "skipped"));
}

export function createBaseline(report: {
  coverage: { status: string }; sources: Source[]; findings: Pick<Finding, "fingerprint" | "binding">[]
}): Baseline {
  const unique = new Set<string>();
  for (const finding of report.findings) {
    if (finding.binding === "scan-only") continue;
    unique.add(finding.fingerprint);
    if (unique.size > maxFingerprints) throw new Usage(`Narrow the audit to at most ${maxFingerprints} fingerprints.`);
  }
  return baseline({ schemaVersion: "1.0", kind: baselineKind, version: 1, coverage: report.coverage.status,
    providers: represented(report.sources), fingerprints: [...unique].sort() }, new Usage("Cannot export these findings as a baseline v1."));
}

export function applyPolicy(findings: Finding[], policy: Policy, coverage: Coverage, baseline?: Baseline, sources: Source[] = []) {
  const today = new Date().toISOString().slice(0, 10);
  const active = new Set<string>();
  let expired = 0;
  for (const item of policy.suppressions ?? []) {
    if (item.expires < today) expired++;
    else active.add(item.fingerprint);
  }
  const previous = baseline && new Set(baseline.fingerprints);
  let suppressed = 0;
  let newFindings = 0;
  for (const f of findings) {
    f.severity = policy.severities?.[f.id] ?? f.severity;
    if (f.binding !== "scan-only" && active.has(f.fingerprint)) {
      f.suppressed = true;
      suppressed++;
    } else delete f.suppressed;
    if (previous) {
      f.isNew = f.binding === "scan-only" || !previous.has(f.fingerprint);
      if (f.isNew) newFindings++;
    } else delete f.isNew;
  }
  const providers = represented(sources);
  return { suppressed, expired, newFindings, coverageRegression: !!baseline &&
    (coverageRank[coverage] < coverageRank[baseline.coverage] || baseline.providers.some(a => !providers.includes(a))) };
}
