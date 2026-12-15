import type { Report } from "./report.js";
import type { Location } from "./ir.js";
import type { Options } from "./options.js";

export function wrap(text: string, width: number) {
  const lines: string[] = [];
  for (let line of text.split("\n")) {
    while (line.length > width) {
      const space = line.lastIndexOf(" ", width);
      const end = space > 2 ? space : width;
      lines.push(line.slice(0, end));
      line = line.slice(end).trimStart();
    }
    lines.push(line);
  }
  return lines.join("\n");
}
export function render(report: Report, verbose: boolean, width: number, followUp?: Options["followUp"]) {
  const lines = [`ConfigClue ${report.tool.version} | ${report.command}`];
  if (report.command === "rules") {
    for (const r of report.rules) {
      lines.push("", `${r.id} ${r.severity} (${r.confidence}): ${r.title}`, r.why, `Next: ${r.remediation}`,
        `${r.baseline} | ${r.risk}`, ...r.docs);
    }
  } else {
    const paths = new Map(report.sources.map(s => [s.id, s.path]));
    const where = (loc: Location) => `${paths.get(loc.source) ?? loc.source}:${loc.line}:${loc.column}`;
    const detail = verbose || report.command === "explain";
    const findings = report.findings;
    lines.push(`Coverage: ${report.coverage.status} | ${report.sources.length} sources | ${findings.length} findings`,
      `Static scenario: ${report.scenario.agents.join(", ") || "no agents detected"} | runtime unknown`,
      ...report.coverage.gaps.map(g => `Gap: ${g}`));
    if (report.policy.baseline) lines.push(`Baseline: ${report.policy.newFindings} new findings` +
      (report.policy.coverageRegression ? " | coverage regressed" : ""));
    if (report.policy.suppressed) lines.push(`Policy: ${report.policy.suppressed} suppressed (still visible).`);
    if (report.policy.expired) lines.push(`Warning: ${report.policy.expired} expired suppressions ignored.`);
    if (report.coverage.status === "none") lines.push(`No supported configuration found in this scope. Try ${report.tool.name} demo, --include-user or choose an agent.`);
    if (report.comparison && report.command !== "audit") {
      lines.push("", "Compare: Claude Code vs Codex (conditional, not equivalent)");
      for (const row of report.comparison) {
        const name = row.key === "model" ? "settings: model" : row.key;
        const side = (view: typeof row.claude) => {
          const notes = Object.entries(view.inactive).filter(([, n]) => n).map(([state, n]) => `${n} ${state}`);
          return `${view.model ?? view.count}${notes.length ? ` (${notes.join(", ")})` : ""}`;
        };
        lines.push(`${name}: ${side(row.claude)} vs ${side(row.codex)} | ${row.difference}`);
        if (row.key === "instructions") {
          for (const side of ["claude", "codex"] as const) {
            const sources = row[side].sources;
            const items = sources.map(id => paths.get(id));
            if (!detail && items.length > 3) items.splice(2, items.length - 3, `... (+${items.length - 3} more)`);
            if (items.length) lines.push(`  ${side}: ${items.join(", ")}`);
          }
        }
      }
      if (report.entries.some(e => e.contributions.some(c => c.reason.includes("2.1.277")))) {
        lines.push("Claude 2.1.277+ AGENTS.md fallback depends on plugin and mode.");
      }
    }
    for (const c of report.context) {
      const bytes = c.bytes;
      lines.push(`${c.agent} UTF-8 bytes: ${bytes.always} startup, ${bytes.conditional} conditional, ${bytes["on-demand"]} on demand`);
      if (detail && c.agent === "codex") lines.push(`  Project cap: ${c.projectDocMaxBytes ?? "unknown"} bytes`);
    }
    for (const e of report.entries) {
      if (!detail && (e.key !== "model" || report.command !== "audit")) continue;
      lines.push("", `${e.agent} / ${e.key} (${e.strategy}, ${e.activation})`);
      for (const c of e.contributions) {
        const size = c.bytes === undefined ? "" : ` (${c.bytes} bytes)`;
        lines.push(`  ${c.status}${c.value ? " " + c.value : ""} at ${where(c.location)}${size}`, `  ${c.reason}`);
        if (c.evidence) lines.push(`  Evidence: ${where(c.evidence)}`);
      }
      lines.push(e.docs);
    }
    const shown = detail ? findings : findings.slice(0, report.command === "audit" ? 3 : 1);
    for (const [index, f] of shown.entries()) {
      const state = f.suppressed ? " [suppressed]" : f.isNew === undefined ? "" : f.isNew ? " [new]" : " [existing]";
      lines.push("", `${f.id} ${f.severity} (${f.confidence})${state}: ${f.title}`, ...f.locations.map(where), `Why: ${f.why}`,
        `Next: ${f.remediation}`);
      if (report.command === "audit" || report.command === "compare") {
        if (index === 0) {
          lines.push("Use the same working directory and original launcher.",
            "From source, replace configclue with node dist/cli.js.");
          if (followUp?.auditPath) lines.push("Pass the original audit path as --cwd.");
          if (followUp?.repeat.length) lines.push(`Reuse: ${followUp.repeat.join(", ")}.`);
        }
        lines.push(`  ${report.tool.name} explain ${f.fingerprint}`);
      } else if (report.command === "explain") lines.push(`Fingerprint: ${f.fingerprint}`);
      if (detail) {
        lines.push(`Impact: ${f.impact}`);
        if (report.command !== "demo" || f.id !== "AL2001") lines.push(`Confirm: ${f.confirmation}`);
        lines.push(...f.docs);
      }
      if (detail && f.binding === "scan-only") lines.push("Scan-only identity: cannot be waived or matched to a baseline.");
    }
    const omitted = findings.length - shown.length;
    if (omitted) {
      const hint = report.command === "demo" ? "Use the same launcher with demo --verbose." : "Use --verbose.";
      lines.push(`${omitted} more finding${omitted === 1 ? "" : "s"}. ${hint}`);
    }
    if (detail) {
      lines.push("", "Sources", ...report.sources.map(s => `${s.id} ${s.agent} ${s.scope} ${s.path} (${s.state})`));
      lines.push("", ...report.coverage.assumptions, "Not inspected:", ...report.coverage.notInspected);
    } else {
      lines.push("", report.scenario.projectTrust === "untrusted" ? "Codex project excluded: untrusted. Policy and session overrides unknown." :
        "Assumes trust. Policy and session overrides not inspected.");
      if (report.command !== "demo") {
        lines.push(report.scenario.includeUser ? "Use --verbose for the full trace." : "User files excluded. Use --verbose for the full trace.");
      }
    }
  }
  return wrap(lines.join("\n"), width);
}
