import { join, relative, sep } from "node:path";
import { SafeFS, type Skip, type Workspace } from "./fs.js";
import { at, type Agent, type Kind, type Location, type Scan, type Source } from "./ir.js";
import { identity, sourceLabel } from "./redact.js";
import { flag } from "./rules.js";
import { filled, parseConfig, table, type Config } from "./parse.js";

export interface Site {
  agent: Agent;
  level: number;
  base: string;
  scope: Source["scope"];
}
export interface Input {
  source: Source;
  text?: string;
  path: string;
}
export interface Layer extends Input { config?: Config }
export class Discovery {
  readonly scan: Scan = { sources: [], entries: [], findings: [], occurrences: new Map(), identities: new Map(), gaps: new Set() };
  readonly lookup = new Map<string, string>();
  projectTrust: "unknown" | "trusted" | "untrusted" = "unknown";
  private count = { claude: 0, codex: 0 };
  constructor(readonly fs: SafeFS, readonly ws: Workspace, readonly includeUser: boolean) {}

  sites(agent: Agent) {
    const levels = agent === "codex" && this.projectTrust === "untrusted" ? [] : this.ws.levels;
    const sites: Site[] = levels.map((base, level) => ({ agent, base, level, scope: "project" }));
    if (this.includeUser) sites.unshift({ agent, base: this.ws.home, level: 0, scope: "user" });
    return sites;
  }

  root(site: Site) { return site.scope === "user" ? this.ws.home : this.ws.root; }

  input(site: Site, kind: Kind, name: string, via?: Location, skipped?: Skip): Input | undefined {
    const path = join(site.base, name);
    const root = this.root(site);
    const read = skipped ?? this.fs.read(root, path);
    if (read === undefined && kind !== "skill") return;
    const source: Source = {
      id: site.agent + ++this.count[site.agent], path: "", kind, agent: site.agent,
      scope: site.scope, level: site.level, state: !read ? "missing" : typeof read === "string" ? "skipped" : "read",
      bytes: typeof read === "object" ? read.bytes : 0, via
    };
    source.path = sourceLabel(source, name);
    this.scan.sources.push(source);
    this.scan.identities.set(source.id, identity(source, name));
    this.lookup.set(source.id, (site.scope === "user" ? "<user>/" : "") + relative(root, path).split(sep).join("/"));
    if (!read || typeof read === "string") {
      flag(this.scan, read === "unsafe" ? "AL5105" : "AL1004", at(source));
      return { source, path };
    }
    return { source, path, text: read.text };
  }

  config(site: Site, name: string, kind: Kind = "settings"): Layer | undefined {
    const input = this.input(site, kind, name);
    if (!input || input.text === undefined) return input;
    const { source, text } = input;
    const parsed = parseConfig(text, name.endsWith(".toml") ? "toml" : "json");
    if (site.agent === "codex" && site.scope !== "user" && this.projectTrust === "unknown") flag(this.scan, "AL2003", at(source));
    if ("id" in parsed) {
      flag(this.scan, parsed.id, at(source, parsed.point));
      source.state = "invalid";
      return input;
    }
    if (parsed.sensitive) flag(this.scan, "AL5103", at(source, parsed.sensitive));
    if (site.agent === "codex" && site.scope === "user" && kind === "settings" && table(parsed.data.projects)) {
      for (const base of [this.ws.cwd, this.ws.root]) {
        const project = parsed.data.projects[base];
        if (table(project) && (project.trust_level === "untrusted" || project.trust_level === "trusted")) {
          this.projectTrust = project.trust_level;
          break;
        }
      }
    }
    if (kind === "settings" && "model" in parsed.data && !filled(parsed.data.model)) {
      source.state = "invalid";
      flag(this.scan, "AL1002", at(source, parsed.point("model")));
    }
    return { ...input, config: parsed };
  }

  settings(agent: Agent) {
    const layers: Layer[] = [];
    const sites = this.sites(agent);
    const load = (site: Site, name: string) => {
      const layer = this.config(site, name);
      if (layer) layers.push(layer);
    };
    if (agent === "codex") {
      for (const site of sites) {
        if (this.projectTrust === "untrusted") break;
        load(site, ".codex/config.toml");
      }
    } else {
      if (this.includeUser) load(sites[0]!, ".claude/settings.json");
      const cwd = sites.at(-1)!;
      load({ ...cwd, scope: "shared" }, ".claude/settings.json");
      load({ ...cwd, scope: "local" }, ".claude/settings.local.json");
      if (this.ws.git && cwd.level && process.platform !== "win32" && !this.ws.worktree) {
        load({ ...cwd, level: 0, scope: "local", base: this.ws.root }, ".claude/settings.local.json");
      }
    }
    if (this.ws.worktree) this.scan.gaps.add("Main checkout layers for a Git file marker are not inspected");
    return layers;
  }
}
