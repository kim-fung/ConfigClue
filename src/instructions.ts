import { dirname, join, relative, resolve, sep } from "node:path";
import type { Discovery, Input, Layer, Site } from "./discovery.js";
import { contains, Usage, validPart } from "./fs.js";
import { frontmatter } from "./frontmatter.js";
import { at, entry, limits, type Agent, type Contribution, type Location, type Mode } from "./ir.js";
import { docs, flag } from "./rules.js";

function guidance(d: Discovery, agent: Agent) {
  const seen = new Map<string, Location>();
  return (input: Input, mode: Mode, reason: string, status: Contribution["status"], bytes = input.source.bytes) => {
    const location = at(input.source);
    if (mode === "always" && input.text?.trim() && status === "selected") {
      const earlier = seen.get(input.text);
      if (earlier) flag(d.scan, "AL2103", location, earlier);
      else seen.set(input.text, location);
      if (bytes > 16384) flag(d.scan, "AL2102", location);
    }
    d.scan.entries.push(entry(agent, "instructions", agent === "claude" ? "concatenate" : "first-per-level",
      mode, docs[agent].instructions, [{ location, status, reason, bytes }]));
  };
}

export function codexGuidance(d: Discovery, layers: Layer[]) {
  const add = guidance(d, "codex");
  let cap: number | null = 32768;
  let fallbacks: string[] | null = [];
  for (const { source, config } of layers) {
    if (!config) { cap = null; fallbacks = null; continue; }
    const size = config.data.project_doc_max_bytes;
    if (size !== undefined) {
      if (typeof size === "number" && Number.isSafeInteger(size) && size >= 0) cap = size;
      else { cap = null; flag(d.scan, "AL1002", at(source, config.point("project_doc_max_bytes"))); }
    }
    const files = config.data.project_doc_fallback_filenames;
    if (files !== undefined) {
      if (!Array.isArray(files) || !files.every(f => typeof f === "string")) {
        fallbacks = null;
        flag(d.scan, "AL1002", at(source, config.point("project_doc_fallback_filenames")));
      } else if (files.length > 16 || files.some(f => !validPart(f) || !/^[\w.-]+\.md$/i.test(f))) {
        fallbacks = null;
        flag(d.scan, files.length > 16 ? "AL1004" : "AL5105", at(source, config.point("project_doc_fallback_filenames")));
      } else fallbacks = files;
    }
  }
  let remaining = cap;
  for (const site of d.sites("codex")) {
    const global = site.scope === "user";
    let uncertain = false;
    const names = ["AGENTS.override.md", "AGENTS.md", ...(global ? [] : fallbacks ?? [])];
    for (const name of new Set(names)) {
      const input = d.input(site, "instruction", global ? `.codex/${name}` : name);
      if (!input) continue;
      if (input.text === undefined) { uncertain = true; continue; }
      if (!input.text.trim()) {
        add(input, "inventory", "Blank candidate; docs and pinned client can differ on fallback.", "excluded", 0);
        if (!global) uncertain = true;
        continue;
      }
      const size = input.source.bytes;
      if (uncertain || !global && remaining === null) {
        add(input, "conditional", "Unknown higher candidate or project budget.", "unknown");
        if (!global) remaining = null;
      } else if (global) {
        add(input, "always", "First nonempty global candidate, outside the project cap.", "selected");
      } else {
        const allowed = Math.min(remaining!, size);
        if (allowed < size) flag(d.scan, "AL2101", at(input.source));
        add(input, "always", allowed === size ? "First candidate at this level, assuming project trust." :
          "Project cap clips or excludes this file under the trusted scenario.",
          allowed === size ? "selected" : allowed ? "truncated" : "excluded", allowed);
        remaining = remaining! - allowed;
      }
      break;
    }
  }
  return cap;
}

function* references(text: string) {
  let fence = "";
  let span = 0;
  let line = 0;
  for (const row of text.split(/\r?\n/)) {
    line++;
    const delimiter = /^ {0,3}(`{3,}|~{3,})/.exec(row)?.[1];
    if (fence) {
      if (delimiter?.startsWith(fence) && row.trim() === delimiter) fence = "";
      continue;
    }
    if (delimiter) { fence = delimiter; span = 0; continue; }
    for (const token of row.matchAll(/`+|(?:^|\s)@((?:\\ |[^\s`"'])+)/g)) {
      if (token[0].startsWith("`")) {
        if (!span || span === token[0].length) span = span ? 0 : token[0].length;
      } else if (!span && token[1]) {
        yield { name: token[1].replaceAll("\\ ", " ").replace(/[.,;!?)]$/, ""), point: { line, column: token.index + token[0].indexOf("@") + 1 } };
      }
    }
  }
}

function* ruleFiles(d: Discovery, site: Site) {
  let remaining = limits.directoryEntries;
  const queue = [".claude/rules"];
  while (queue.length) {
    const dir = queue.shift()!;
    const items = d.fs.list(d.root(site), join(site.base, dir), remaining);
    if (!items) continue;
    if (typeof items === "string") { d.input(site, "rule", dir, undefined, items); break; }
    remaining -= items.length;
    for (const item of items) {
      const name = `${dir}/${item.name}`;
      if (!validPart(item.name) || item.isSymbolicLink() || !item.isFile() && !item.isDirectory()) {
        d.input(site, "rule", dir, undefined, "unsafe");
      } else if (item.isDirectory()) {
        if (dir.split("/").length > limits.parseDepth) d.input(site, "rule", dir, undefined, "limit");
        else queue.push(name);
      } else if (name.endsWith(".md")) yield name;
    }
  }
}

function ruleScope(d: Discovery, site: Site, text: string) {
  const meta = frontmatter(text);
  if (meta && !("paths" in meta.data)) return "unconditional";
  const paths = meta?.data.paths;
  if (!Array.isArray(paths) || !paths.length || !paths.every(p => typeof p === "string" && p.length < 256)) {
    d.scan.gaps.add("Unsupported rule frontmatter or paths");
    return "unknown";
  }
  if (!d.ws.file) return "conditional";
  const path = relative(site.scope === "user" ? d.ws.cwd : site.base, d.ws.file).split(sep).join("/");
  let supported = true;
  for (const p of paths) {
    const pattern = p.replace(/^\//, "");
    if (pattern === "**/*" || pattern === "**") return "matches";
    if (/^[\w./-]+$/.test(pattern)) {
      if (pattern === path) return "matches";
      continue;
    }
    if (/^[\w./-]+\/\*\*$/.test(pattern)) {
      if (path.startsWith(pattern.slice(0, -2))) return "matches";
      continue;
    }
    const simple = /^((?:[\w.-]+\/)*)(\*\*\/)?\*\.([\w-]+)$/.exec(pattern);
    if (!simple) supported = false;
    if (simple && path.startsWith(simple[1]!) && path.endsWith("." + simple[3]) &&
        (simple[2] || !path.slice(simple[1]!.length).includes("/"))) return "matches";
  }
  return supported ? "outside" : "unknown";
}

export function claudeGuidance(d: Discovery) {
  const add = guidance(d, "claude");
  const sites = d.sites("claude");
  const project = sites.filter(s => s.scope !== "user");
  const files = new Map<Site, Input[]>();
  const seen = new Set<string>();
  const active = new Map<string, Location>();
  let referencesLeft = limits.references;
  function include(site: Site, input: Input, mode: Mode, reason: string, depth = 0) {
    if (input.text === undefined || seen.has(input.path)) return;
    seen.add(input.path);
    active.set(input.path, at(input.source));
    add(input, mode, reason, mode === "always" ? "selected" : "candidate");
    for (const { name, point } of references(input.text)) {
      const loc = at(input.source, point);
      if (--referencesLeft < 0 || depth >= Math.min(limits.claudeHops, limits.importDepth)) {
        flag(d.scan, "AL1004", loc);
        break;
      }
      if (site.scope === "user" || name.length > 512 || !/^[\w ./-]+\.(?:md|txt)$/i.test(name) ||
          name.startsWith("/") || !name.split("/").every(p => p === "." || p === ".." || validPart(p))) {
        flag(d.scan, "AL5105", loc);
        continue;
      }
      const path = resolve(dirname(input.path), name);
      if (!contains(d.ws.root, path)) { flag(d.scan, "AL5105", loc); continue; }
      const ancestor = active.get(path);
      if (ancestor) { flag(d.scan, "AL1102", loc, ancestor); continue; }
      if (seen.has(path)) continue;
      const next = d.input(site, "import", relative(site.base, path), loc);
      if (!next) flag(d.scan, "AL1101", loc);
      else include(site, next, contains(d.ws.cwd, path) ? mode : "conditional",
        "Literal relative import; outside cwd may require approval.", depth + 1);
    }
    active.delete(input.path);
  }
  for (const site of sites) {
    const list: Input[] = [];
    for (const name of site.scope === "user" ? [".claude/CLAUDE.md"] : ["CLAUDE.md", ".claude/CLAUDE.md", "CLAUDE.local.md"]) {
      const input = d.input(site, "instruction", name);
      if (input) list.push(input);
    }
    files.set(site, list);
  }
  const fallback = !project.some(s => files.get(s)!.length);
  if (d.ws.file && contains(d.ws.cwd, d.ws.file)) {
    const parts = relative(d.ws.cwd, dirname(d.ws.file)).split(sep).filter(Boolean);
    if (parts.length > 32) throw new Usage("Choose a target within 32 directory levels.");
    let base = d.ws.cwd;
    for (const part of parts) {
      base = join(base, part);
      sites.push({ agent: "claude", base, level: sites.length - Number(d.includeUser), scope: "target" });
    }
  }
  for (const site of sites) {
    const target = site.scope === "target";
    const list = files.get(site) ?? [];
    if (target) {
      for (const name of ["CLAUDE.md", ".claude/CLAUDE.md", "CLAUDE.local.md"]) {
        const input = d.input(site, "instruction", name);
        if (input) list.push(input);
      }
    }
    for (const input of list) include(site, input, target ? "conditional" : "always",
      target ? "Nested guidance depends on target access." : "Additive launch guidance; not a scalar override.");
    if (site.scope !== "user" && (target ? !list.length : fallback)) {
      for (const name of target ? ["AGENTS.md"] : ["AGENTS.md", ".claude/AGENTS.md"]) {
        const input = d.input(site, "instruction", name);
        if (input) include(site, input, "conditional",
          "Claude 2.1.277+ fallback: plugin, mode and outside ancestors unknown.");
      }
    }
    for (const name of ruleFiles(d, site)) {
      const input = d.input(site, "rule", name);
      if (input?.text === undefined) continue;
      const scope = ruleScope(d, site, input.text);
      if (scope === "unconditional" && !target) add(input, "always", "Unscoped project or user rule.", "selected");
      else if (scope === "outside") add(input, "conditional", "Target does not match the supported paths.", "excluded", 0);
      else if (scope === "unknown") add(input, "conditional", "Unsupported path expression; activation unknown.", "unsupported");
      else add(input, "conditional", scope === "matches" ? "Target matches a supported rule; activation depends on access." :
        "Path or access condition; activation unknown.", scope === "matches" ? "candidate" : "unknown");
    }
  }
  return sites;
}
