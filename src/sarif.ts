import { tool, type Location, type Source } from "./ir.js";
import type { inspect } from "./report.js";
import { rules, type Finding } from "./rules.js";

// A display label is not a URI. Only fixed, root-relative project files can be linked.
const repoFiles = new Set([
  ".claude/settings.json", ".claude/settings.local.json", ".codex/config.toml",
  ".codex/hooks.json", ".mcp.json", "CLAUDE.md", ".claude/CLAUDE.md", "CLAUDE.local.md",
  "AGENTS.md", "AGENTS.override.md", ".claude/AGENTS.md"
]);

function physical(source: Source | undefined, { line, column }: Location) {
  if (!source || source.level !== 0 || source.state === "skipped" || source.state === "missing" ||
      !repoFiles.has(source.path) || !Number.isSafeInteger(line) || line < 1 ||
      !Number.isSafeInteger(column) || column < 1) return;
  // The IR gives a point, not a span. Equal columns also work at end of file.
  return { physicalLocation: {
    artifactLocation: { uri: source.path },
    region: { startLine: line, startColumn: column, endLine: line, endColumn: column }
  } };
}

const level = (severity: Finding["severity"]) => severity === "error" || severity === "warning" ? severity : "note";
const descriptors = rules.map(rule => ({
  id: rule.id,
  shortDescription: { text: rule.title },
  fullDescription: { text: rule.why },
  defaultConfiguration: { level: level(rule.severity) },
  help: { text: [rule.remediation, ...rule.docs].join("\n") }
}));
const indexes = new Map(rules.map((rule, i) => [rule.id, i]));

export function renderSarif(report: ReturnType<typeof inspect>): string {
  const sources = new Map(report.sources.map(s => [s.id, s]));
  function personal(loc: Location) {
    const source = sources.get(loc.source);
    return source?.scope === "user" || source?.path.startsWith("<user>/");
  }
  const results = report.findings.flatMap(finding => {
    const ruleIndex = indexes.get(finding.id);
    if (ruleIndex === undefined || finding.suppressed || finding.locations.some(personal)) return [];
    const rule = rules[ruleIndex]!;
    const sites = finding.locations.map(loc => physical(sources.get(loc.source), loc));
    const [site, ...related] = sites.filter(s => s !== undefined);
    const note = !sites[0] && site ? " Showing related evidence; the primary location is withheld." : "";
    return [{
      ruleId: rule.id, ruleIndex, level: level(finding.severity),
      message: { text: `${rule.title}. ${rule.remediation}${note}` },
      // No source-content hashes. GitHub's uploader can add its own primaryLocationLineHash.
      partialFingerprints: { [`${tool.name}/v1`]: finding.fingerprint },
      locations: site ? [site] : [],
      relatedLocations: related.length ? related : undefined,
      properties: { unlocated: !site, isNew: finding.isNew }
    }];
  });
  const { status, gaps } = report.coverage;
  const coverage = status === "none" || status === "partial" || status === "complete-for-declared-scope" ? status : "unknown";
  return JSON.stringify({
    $schema: "https://json.schemastore.org/sarif-2.1.0.json",
    version: "2.1.0",
    runs: [{
      tool: { driver: { name: tool.name, version: tool.version, rules: descriptors } },
      columnKind: "utf16CodeUnits",
      properties: { coverage: { status: coverage, gapCount: gaps.length } },
      results
    }]
  });
}
