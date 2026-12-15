import { createHash } from "node:crypto";
import { baseStyle, detailStyle } from "./html-style.js";
import type { Contribution, Entry, Location, Source } from "./ir.js";
import { modelLabel } from "./redact.js";
import type { inspect } from "./report.js";
import { rules } from "./rules.js";

type Audit = ReturnType<typeof inspect>;
type Sources = Map<string, Source>;
type Comparison = NonNullable<Audit["comparison"]>[number];

const filters = `
const controls = document.getElementById("filters");
if (controls) {
  const severity = document.getElementById("severity");
  const provider = document.getElementById("provider");
  const rows = document.querySelectorAll("#findings [data-severity]");
  function update() {
    let shown = 0;
    for (const row of rows) {
      row.hidden = (severity.value !== "" && severity.value !== row.dataset.severity)
        || (provider.value !== "" && !row.dataset.provider.split(" ").includes(provider.value));
      if (!row.hidden) shown++;
    }
    document.getElementById("showing").textContent = "Showing " + shown + " of " + rows.length;
    document.getElementById("no-matches").hidden = shown !== 0;
  }
  controls.addEventListener("change", update);
  document.getElementById("reset").addEventListener("click", () => {
    severity.value = provider.value = "";
    update();
  });
  controls.hidden = false;
  update();
}
`;

function escape(value: string | number) {
  return String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}
const provider = (agent: string) => agent === "claude" ? "Claude Code" : agent === "codex" ? "Codex" : "Unknown";
const topic = (key: Entry["key"]) => key === "mcp" ? "MCP" : escape(key[0]!.toUpperCase() + key.slice(1).replaceAll("_", " "));
const digest = (asset: string) => `'sha256-${createHash("sha256").update(asset).digest("base64")}'`;

function page(title: string, body: string, share: boolean) {
  const css = share ? baseStyle : baseStyle + detailStyle;
  const script = share ? "'none'" : digest(filters);
  const nav = share ? "" : `<nav class="line" aria-label="Report sections">
    <a href="#overview">Overview</a><a href="#findings">Findings</a><a href="#compare">Compare</a>
    <a href="#context">Context</a><a href="#trace">Trace</a><a href="#coverage">Coverage</a></nav>`;
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; connect-src 'none'; base-uri 'none'; form-action 'none'; style-src ${digest(css)}; script-src ${script}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · ConfigClue</title>
<style>${css}</style>
</head><body>
<a href="#main" class="skip">Skip to report</a>
<header class="mast"><div class="wrap row"><div class="brand">ConfigClue</div>${nav}
<span class="label">${share ? "Share summary" : "Offline report"}</span></div></header>
<main class="wrap${share ? " share" : ""}" id="main" tabindex="-1">${body}</main>
${share ? "" : `<script>${filters}</script>`}
</body></html>
`;
}

function coverageLabel(status: string) {
  return status === "complete-for-declared-scope" ? "Complete for scope" : status === "partial" ? "Partial" :
    status === "none" ? "None" : "Unknown";
}

// Build a fresh aggregate from fixed labels and catalog IDs, never a filtered copy of the full report.
function shareSummary(report: Audit) {
  const findings = report.findings ?? [];
  const count = (severity: string) => findings.filter(f => f.severity === severity).length;
  const rows = rules.map(({ id }) => {
    const n = findings.filter(f => f.id === id).length;
    return n ? `<tr><th scope="row" class="mono">${id}</th><td class="total">${n}</td></tr>` : "";
  }).join("");
  return `<section><div class="intro"><p class="label">Static scenario</p><h1>Inspection summary</h1>
  <p>Aggregate counts only. This is not a model capture. Runtime behavior is unknown.</p></div>
  <dl class="panel facts pad">
    <div><dt>Coverage</dt><dd>${coverageLabel(report.coverage?.status)}</dd></div>
    <div><dt>Sources</dt><dd>${(report.sources ?? []).length}</dd></div>
    <div><dt>Findings</dt><dd>${findings.length}</dd></div>
    <div><dt>Errors</dt><dd class="error">${count("error")}</dd></div>
    <div><dt>Warnings</dt><dd class="warn">${count("warning")}</dd></div>
    <div><dt>Info</dt><dd>${count("info")}</dd></div>
  </dl></section>
  <section><h2>Findings by known rule</h2>${rows ?
    `<div class="panel"><table aria-label="Totals by known rule"><thead><tr><th scope="col">Rule</th>
    <th scope="col" class="total">Count</th></tr></thead><tbody>${rows}</tbody></table></div>` :
    `<p class="intro">No findings from known rules.</p>`}</section>`;
}

function badge(status: string) {
  const tone = ["error", "invalid"].includes(status) ? "error" :
    ["info", "selected", "new"].includes(status) ? "accent" :
    ["candidate", "suppressed", "existing"].includes(status) ? "small" : "warn";
  return `<span class="badge ${tone}">${escape(status)}</span>`;
}

function where(sources: Sources, loc: Location) {
  const source = sources.get(loc.source);
  return `<span class="where"><code>${escape(source?.path ?? "Unknown source")}:${escape(loc.line)}:${escape(loc.column)}</code>` +
    `<small>${escape(loc.source)}${source ? ` · ${escape(source.scope)}` : ""}</small></span>`;
}

function declaration(key: Entry["key"], c: Contribution) {
  if (!c.value) return;
  if (key === "model") return modelLabel(c.value);
  if (key === "approval_policy" || key === "sandbox_mode") return c.value;
}

function spotlight(entries: Entry[], sources: Sources) {
  const items = entries.flatMap(entry => entry.contributions.map(c => ({ entry, c })));
  const pair = entries.find(e => e.strategy === "scalar" && e.contributions.some(c => c.status === "shadowed") &&
    e.contributions.some(c => c.status === "selected"));
  const focus = items.find(({ c }) => !["selected", "candidate"].includes(c.status)) ??
    items.find(({ entry }) => entry.key === "instructions") ?? items[0];
  if (!focus) return `<p class="panel pad">${sources.size ? "No contributions could be established. Review coverage and source states." :
    "No supported configuration found. Check the project directory or try the packaged demo."}</p>`;
  const entry = pair ?? focus.entry;
  const selected = pair?.contributions.find(c => c.status === "selected") ?? focus.c;
  const shadowed = pair?.contributions.findLast(c => c.status === "shadowed");
  function card(c: Contribution) {
    const value = declaration(entry.key, c);
    return `<div class="decision">${badge(c.status)}${value ? `<strong class="value">${escape(value)}</strong>` : ""}
      ${where(sources, c.location)}</div>`;
  }
  return `<article class="panel pad spotlight stack">
    <div class="row"><h2>${provider(entry.agent)} · ${topic(entry.key)}${pair ? " precedence" : ""}</h2>
      <a class="jump" href="#trace">View full trace</a></div>
    <div class="pair">${card(selected)}${shadowed ? card(shadowed) : ""}</div>
    <p><strong>Why:</strong> ${escape(selected.reason)}</p>
  </article>`;
}

function findings(report: Audit, sources: Sources) {
  const list = report.findings ?? [];
  const providers = new Set<string>(report.scenario?.agents);
  const rows = list.map(f => {
    const agents = [...new Set(f.locations.map(loc => sources.get(loc.source)?.agent ?? "unknown"))];
    for (const a of agents) providers.add(a);
    return `<li class="finding" data-severity="${escape(f.severity)}" data-provider="${escape(agents.join(" "))}">
      <div class="row"><div class="line">${badge(f.severity)}<code>${escape(f.id)}</code><h3>${escape(f.title)}</h3>
        ${f.suppressed ? badge("suppressed") : ""}${f.isNew === undefined ? "" : badge(f.isNew ? "new" : "existing")}</div>
        <small>${agents.map(provider).join(", ")} · ${escape(f.confidence)} confidence</small></div>
      <div>${f.locations.map(loc => where(sources, loc)).join("")}</div>
      <dl class="steps"><dt>Why</dt><dd>${escape(f.why)}</dd>
        ${f.impact ? `<dt>Impact</dt><dd>${escape(f.impact)}</dd>` : ""}
        <dt class="accent">Manual fix</dt><dd>${escape(f.remediation)}</dd>
        ${f.confirmation ? `<dt>Confirm</dt><dd>${escape(f.confirmation)}</dd>` : ""}
      </dl></li>`;
  }).join("");
  const p = report.policy;
  const policy = p ? [
    p.suppressed ? `${escape(p.suppressed)} suppressed` : "",
    p.expired ? `${escape(p.expired)} expired suppressions` : "",
    list.some(f => f.isNew !== undefined) ? `${escape(p.newFindings)} new since baseline` : "",
    p.coverageRegression ? "Coverage regressed since baseline" : ""
  ].filter(Boolean).join(" · ") : "";
  return `<section id="findings"><div class="row"><h2>Findings (${list.length})</h2>
    <p class="small">Review manually. No changes applied.</p></div>
    ${policy ? `<p class="note warn">${policy}</p>` : ""}
    ${!rows ? `<p class="panel pad">No findings in the inspected scope. Check coverage before drawing conclusions.</p>` :
    `<div class="line filters" id="filters" hidden>
      <label>Severity<select id="severity"><option value="">All severities</option><option value="error">Error</option>
        <option value="warning">Warning</option><option value="info">Info</option></select></label>
      <label>Provider<select id="provider"><option value="">All providers</option>
        ${[...providers].map(a => `<option value="${escape(a)}">${provider(a)}</option>`).join("")}</select></label>
      <button type="button" id="reset">Reset filters</button><span id="showing" role="status" class="small"></span>
    </div>
    <noscript>Showing all findings. Filters require JavaScript.</noscript>
    <p id="no-matches" hidden>No findings match these filters. Reset filters to see all findings.</p>
    <ol class="panel records" role="list">${rows}</ol>`}</section>`;
}

function matrix(label: string, columns: string[], rows: string[][]) {
  return `<div class="panel"><table class="matrix" role="table" aria-label="${label}"><thead role="rowgroup"><tr role="row">
    ${columns.map(c => `<th scope="col" role="columnheader">${c}</th>`).join("")}</tr></thead><tbody role="rowgroup">
    ${rows.map(([name, ...cells]) => `<tr role="row"><th scope="row" role="rowheader">${name}</th>${cells.map((cell, i) =>
      `<td role="cell"><span class="cell-label" aria-hidden="true">${columns[i + 1]}</span>${cell}</td>`).join("")}</tr>`).join("")}
  </tbody></table></div>`;
}

function compare(comparison: Audit["comparison"], sources: Sources) {
  function side(row: Comparison, view: Comparison["claude"]) {
    const inactive = Object.entries(view.inactive).filter(([, count]) => count)
      .map(([state, count]) => `${escape(count)} ${escape(state)}`).join(" · ");
    const files = row.key === "instructions" ? view.sources.map(id =>
      `<code>${escape(sources.get(id)?.path ?? id)}</code>`).join("") : "";
    const value = row.key === "model" && view.model ? ` · ${escape(modelLabel(view.model))}` : "";
    return `<strong>${escape(view.count)} eligible${value}</strong>${inactive ? `<small>${inactive}</small>` : ""}${files}`;
  }
  return `<section id="compare"><h2>Provider comparison</h2>${!comparison?.length ?
    `<p class="intro">No comparison available. Inspect both Claude Code and Codex to compare sources.</p>` :
    `<p class="intro">Eligible candidates are not confirmed activations. Shared files and equal counts do not imply equivalent behavior.</p>
    ${matrix("Eligible candidates and differences", ["Topic", "Claude Code", "Codex", "Difference"],
      comparison.map(row => [topic(row.key), side(row, row.claude), side(row, row.codex),
        `${escape(row.difference)}<small>Shared files: ${escape(row.sharedFiles)}</small>`]))}`}</section>`;
}

function context(rows: Audit["context"]) {
  const max = Math.max(1, ...rows.flatMap(row => Object.values(row.bytes)));
  const labels = ["Startup", "Conditional", "On demand"];
  return `<section id="context"><h2>Context by activation</h2>
    <p class="intro">UTF-8 input bytes, not tokens or final prompt size. Bars use the largest category as a common scale, not the project cap.</p>
    ${!rows.length ? `<p>No byte estimates available.</p>` :
    matrix("UTF-8 bytes by provider", ["Provider", ...labels, "Project cap"], rows.map(row => {
      const name = provider(row.agent);
      const bytes = [row.bytes.always, row.bytes.conditional, row.bytes["on-demand"]];
      return [name, ...bytes.map((n, i) => `${escape(n)} B<meter min="0" max="${escape(max)}" value="${escape(n)}"
        aria-label="${name} ${labels[i]} bytes"></meter>`),
        row.agent !== "codex" ? "Not applicable" : row.projectDocMaxBytes === null ? "Unknown" : `${escape(row.projectDocMaxBytes)} B`];
    }))}</section>`;
}

function trace(entries: Entry[], sources: Sources) {
  const seen = new Set<string>();
  const rows = entries.map(e => e.contributions.map(c => {
    const source = sources.get(c.location.source);
    const value = declaration(e.key, c);
    seen.add(c.location.source);
    return `<li class="entry"><div><strong>${provider(e.agent)} · ${topic(e.key)}</strong>
      <small>${escape(e.strategy)} · ${escape(e.activation)}</small></div>
      <div>${where(sources, c.location)}${source?.via ? `<small>Imported from</small>${where(sources, source.via)}` : ""}
        ${c.evidence ? `<small>Related evidence</small>${where(sources, c.evidence)}` : ""}</div>
      <div><div class="line">${badge(c.status)}
        ${value ? `<code>${escape(value)}</code>` : ""}
        ${c.bytes !== undefined ? `<small>${escape(c.bytes)} B</small>` : ""}</div>
        <p>${escape(c.reason)}</p></div></li>`;
  }).join("")).join("");
  const other = [...sources.values()].filter(s => !seen.has(s.id)).map(s =>
    `<li class="entry"><strong>${provider(s.agent)} · ${escape(s.kind)}</strong>
    <div><code>${escape(s.path)}</code><small>${escape(s.id)} · ${escape(s.scope)}</small></div>
    <div>${badge(s.state)}<p>No contribution recorded.</p></div></li>`).join("");
  return `<section id="trace"><h2>Source trace</h2><p class="intro">Source labels use one-based line and column numbers.
    A whole-file observation starts at 1:1. Runtime behavior remains unknown.</p>
    ${rows || other ? `<ol class="panel records" role="list">${rows}${other}</ol>` : "<p>No source evidence available.</p>"}</section>`;
}

function coverage(report: Audit) {
  const c = report.coverage;
  const s = report.scenario;
  const list = (items: string[]) => `<ul>${items.map(item => `<li>${escape(item)}</li>`).join("")}</ul>`;
  return `<section id="coverage"><h2>Coverage · ${coverageLabel(c?.status)}</h2>
    ${s ? `<p class="intro">Boundary: ${escape(s.boundary)} · Launch depth: ${escape(s.cwdDepth)} · Target: ${escape(s.target)} ·
      User files: ${s.includeUser ? "included" : "excluded"} · Project trust: ${escape(s.projectTrust)}</p>` : ""}
    ${c?.gaps?.length ? `<div class="warn"><h3>Inspection gaps</h3>${list(c.gaps)}</div>` : ""}
    <div class="columns panel pad"><div><h3>Assumptions</h3>${list(c?.assumptions ?? [])}</div>
      <div><h3>Not inspected</h3>${list(c?.notInspected ?? [])}</div></div></section>`;
}

export function renderHtml(report: ReturnType<typeof inspect>, share: boolean): string {
  if (share) return page("Inspection summary", shareSummary(report), true);
  const sources = new Map((report.sources ?? []).map(s => [s.id, s]));
  const entries = report.entries ?? [];
  const status = coverageLabel(report.coverage?.status);
  const agents = report.scenario?.agents.map(provider).join(" + ") || "No providers detected";
  const overview = `<section id="overview"><div class="row lead"><div class="intro">
    <p class="label">${report.command === "demo" ? "Demo" : "Audit"} · ${agents}</p>
    <h1>Configuration inspector</h1>
    <p>Static scenario computed from inspected files, not a model capture. Runtime choices are unknown.</p></div>
    <dl class="facts"><div><dt>Sources</dt><dd>${sources.size}</dd></div>
      <div><dt>Findings</dt><dd>${report.findings?.length ?? 0}</dd></div>
      <div><dt>Coverage</dt><dd><a href="#coverage" class="${status === "Complete for scope" ? "accent" : "warn"}">${status}</a></dd></div></dl></div>
    ${spotlight(entries, sources)}</section>`;
  return page("Configuration inspector", overview + findings(report, sources) + compare(report.comparison, sources) +
    context(report.context ?? []) + trace(entries, sources) + coverage(report), false);
}
