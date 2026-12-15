import type { Source } from "./ir.js";

const models = new Set([
  "sonnet", "opus", "haiku", "opusplan", "default", "claude-sonnet-4-5", "claude-opus-4-6",
  "claude-sonnet-4-6", "claude-sonnet-5", "claude-opus-5-5", "gpt-5", "gpt-5-codex",
  "gpt-5.1", "gpt-5.2", "gpt-5.3-codex", "gpt-5.4", "gpt-5.4-mini", "gpt-5.5"
]);
export const modelLabel = (value: string) => models.has(value) ? value : "[redacted]";

const known = new Set([
  ".claude/settings.json", ".claude/settings.local.json", ".codex/config.toml",
  ".codex/hooks.json", "CLAUDE.md", ".claude/CLAUDE.md", "CLAUDE.local.md",
  "AGENTS.md", "AGENTS.override.md", ".claude/AGENTS.md", ".codex/AGENTS.md",
  ".codex/AGENTS.override.md", ".mcp.json"
]);
export function sourceLabel(source: Omit<Source, "path">, name: string) {
  const base = source.scope === "user" ? "<user>/" : source.level ? `<level:${source.level}>/` : "";
  if (known.has(name)) return base + name;
  const token = `<${source.kind}:${source.id}>`;
  if (source.kind === "skill") {
    return base + (source.agent === "claude" ? ".claude" : ".agents") + `/skills/${token}/SKILL.md`;
  }

  if (source.kind === "rule") return base + `.claude/rules/${token}.md`;
  return base + token;
}

// Use public discovery slots, never a digest of paths, keys or values.
export function identity(s: Source, name: string) {
  const slot = known.has(name) ? name.replaceAll(/[^a-z0-9]/gi, "-").replace(/^-/, "") : s.kind;
  return {
    slot: `${s.agent}-${s.scope}-${s.level}-${slot}${s.state === "missing" ? "-missing" : ""}`,
    persistent: known.has(name) && s.level === 0 && s.kind !== "import" && s.scope !== "target"
  };
}
