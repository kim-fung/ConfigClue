import { isAbsolute, join, relative } from "node:path";
import type { Discovery, Layer, Site } from "./discovery.js";
import { validPart } from "./fs.js";
import { at, entry, limits, type Agent, type Contribution, type Location, type Status } from "./ir.js";
import { filled, table, type Table } from "./parse.js";
import { docs, flag } from "./rules.js";
import { frontmatter } from "./frontmatter.js";

type Selector = { name?: string; path?: string; enabled: boolean; location: Location };
function selectors(d: Discovery, layers: Layer[]) {
  const list: Selector[] = [];
  for (const { source, config } of layers) {
    if (source.scope !== "user" || !config || !("skills" in config.data)) continue;
    const loc = at(source, config.point("skills"));
    const skills = config.data.skills;
    if (!table(skills) || ("config" in skills && !Array.isArray(skills.config))) {
      flag(d.scan, "AL1002", loc);
      continue;
    }
    if (!Array.isArray(skills.config)) continue;
    for (const item of skills.config) {
      if (!table(item) || typeof item.enabled !== "boolean" || ("path" in item) === ("name" in item)) {
        flag(d.scan, "AL1002", loc);
        break;
      }
      const base = { location: loc, enabled: item.enabled };
      if (filled(item.name)) list.push({ ...base, name: item.name });
      else if (filled(item.path) && isAbsolute(item.path)) list.push({ ...base, path: item.path });
      else d.scan.gaps.add("Unsupported skill selector; use a name or absolute SKILL.md path");
    }
  }
  return list;
}

function validFields(agent: Agent, data: Table) {
  if (agent === "codex") return filled(data.name) && filled(data.description);
  return (!("name" in data) || filled(data.name)) && (!("description" in data) || filled(data.description)) &&
    ["disable-model-invocation", "user-invocable"].every(k => !(k in data) || typeof data[k] === "boolean");
}

export function skills(d: Discovery, agent: Agent, layers: Layer[], sites: Site[]) {
  const candidates = new Map<string, Location>();
  const personal = new Map<string, Location>();
  const contributions: Contribution[] = [];
  const controls = agent === "codex" ? selectors(d, layers) : [];
  const dir = agent === "claude" ? ".claude/skills" : ".agents/skills";
  for (const site of sites) {
    const folders = d.fs.list(d.root(site), join(site.base, dir));
    if (!folders) continue;
    if (typeof folders === "string") {
      d.input(site, "skill", dir, undefined, folders);
      continue;
    }
    for (const folder of folders) {
      const file = `${dir}/${folder.name}/SKILL.md`;
      if (!validPart(folder.name) || folder.isSymbolicLink() || !folder.isDirectory() && !folder.isFile()) {
        d.input(site, "skill", dir, undefined, "unsafe");
        continue;
      }
      if (!folder.isDirectory()) continue;
      const input = d.input(site, "skill", file);
      if (!input) {
        d.scan.gaps.add("Undiscoverable skill directory: no SKILL.md");
        continue;
      }
      const { source, text, path } = input;
      if (text === undefined) continue;
      const meta = frontmatter(text);
      const location = at(source, meta?.point("name"));
      let status: Status = "candidate";
      let reason = site.scope === "target" ? "Nested skill; discovery depends on file access." :
        "Skill body is only used on demand.";
      if (agent === "claude" && /^(synced|anthropic-skills)$/i.test(folder.name)) {
        status = "undiscoverable";
        reason = "Reserved Claude skill directory.";
      } else if (!meta || !validFields(agent, meta.data)) {
        flag(d.scan, "AL3101", location);
        source.state = "invalid";
        status = "invalid";
        reason = "Check metadata, required fields and safe YAML subset.";
      } else {
        const data = meta.data;
        const name = filled(data.name) ? data.name : folder.name;
        if (agent === "codex" && name !== folder.name) flag(d.scan, "AL3102", location);
        const selector = controls.findLast(s => s.name === name || !!s.path && relative(s.path, path) === "");
        if (selector?.enabled === false) {
          status = "disabled";
          reason = "Last matching Codex selector disables this skill if applied.";
          flag(d.scan, "AL3202", location, selector.location);
        } else if (agent === "claude" && data["disable-model-invocation"] === true) {
          status = data["user-invocable"] === false ? "disabled" : "manual-only";
          reason = "Automatic invocation disabled; user visibility is separate.";
          flag(d.scan, "AL3202", at(source, meta.point("disable-model-invocation")));
        } else if (agent === "claude" && data["user-invocable"] === false) {
          reason = "Hidden from the user menu; model invocation is separate.";
          flag(d.scan, "AL3202", at(source, meta.point("user-invocable")));
        }
        const higher = personal.get(folder.name);
        if (higher) {
          status = "shadowed";
          reason = "A personal Claude skill has this directory name; no automatic fallback assumed.";
          flag(d.scan, "AL3201", location, higher);
        } else if (status !== "disabled") {
          const previous = candidates.get(name);
          if (previous) flag(d.scan, "AL3201", location, previous);
          else candidates.set(name, location);
        }
        if (agent === "claude" && site.scope === "user") personal.set(folder.name, location);
      }
      contributions.push({ location, status, reason, bytes: meta?.bodyBytes ?? 0 });
    }
  }
  if (contributions.length) d.scan.entries.push(entry(agent, "skills", "inventory", "on-demand", docs[agent].skills, contributions));
}

function serverValid(value: unknown) {
  if (!table(value)) return false;
  const byCommand = "command" in value;
  if (byCommand === ("url" in value)) return false;
  if (byCommand && !filled(value.command) || !byCommand && !filled(value.url)) return false;
  return !("args" in value) || Array.isArray(value.args) && value.args.every(a => typeof a === "string");
}
export function extensions(d: Discovery, agent: Agent, layers: Layer[]) {
  const mcp: Contribution[] = [];
  const hooks: Contribution[] = [];
  const disabled = new Set<string>();
  if (agent === "claude") for (const layer of layers) {
    const names = layer.config?.data.disabledMcpjsonServers;
    if (Array.isArray(names)) for (const name of names) if (filled(name)) disabled.add(name);
  }
  const sites = d.sites(agent);
  const extra = agent === "claude" ? sites.filter(s => s.scope !== "user").map(s => d.config(s, ".mcp.json", "mcp")) :
    sites.map(s => d.config(s, ".codex/hooks.json", "hooks"));
  for (const layer of [...layers, ...extra]) {
    if (!layer?.config) continue;
    const { source, config: { data, point } } = layer;
    if (source.kind !== "mcp" && ("hooks" in data || source.kind === "hooks")) {
      const location = at(source, point("hooks"));
      const valid = table(data.hooks);
      if (!valid) flag(d.scan, "AL1002", location);
      if (!valid || table(data.hooks) && Object.keys(data.hooks).length) {
        hooks.push({ location, status: valid ? "candidate" : "invalid", reason: "Hook map inventory only; no handlers executed." });
      }
    }
    const key = agent === "claude" ? "mcpServers" : "mcp_servers";
    if (source.kind !== "mcp" && !(agent === "codex" && source.kind === "settings" && key in data)) continue;
    const location = at(source, point(key));
    const servers = data[key];
    if (!table(servers)) {
      flag(d.scan, "AL4101", location);
      mcp.push({ location, status: "invalid", reason: "Expected an MCP server map." });
      continue;
    }
    const definitions = Object.entries(servers);
    if (definitions.length > limits.directoryEntries) {
      flag(d.scan, "AL1004", location);
      continue;
    }
    for (const [name, server] of definitions) {
      const loc = agent === "claude" ? at(source, point(name)) : location;
      const valid = serverValid(server) && !(agent === "codex" && table(server) && "enabled" in server && typeof server.enabled !== "boolean");
      if (!valid) flag(d.scan, "AL4101", loc);
      const off = agent === "claude" ? disabled.has(name) : table(server) && server.enabled === false;
      mcp.push({ location: loc, status: !valid ? "invalid" : off ? "disabled" : "candidate",
        reason: off ? "A disable declaration was observed; runtime state unknown." :
          "Server declaration only; availability and approval unknown." });
    }
  }
  if (mcp.length) d.scan.entries.push(entry(agent, "mcp", "inventory", "inventory", docs[agent].mcp, mcp));
  if (hooks.length) d.scan.entries.push(entry(agent, "hooks", "inventory", "inventory", docs[agent].hooks, hooks));
}
