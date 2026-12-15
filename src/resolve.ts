import type { Layer } from "./discovery.js";
import { at, entry, type Agent, type Contribution, type Scan } from "./ir.js";
import { docs, flag } from "./rules.js";
import { modelLabel } from "./redact.js";

export function resolveModel(scan: Scan, agent: Agent, layers: Layer[]) {
  const contributions: Contribution[] = [];
  const order = agent === "claude" ? "Local overrides shared, then user." :
    "Closest trusted project overrides ancestors and user.";
  let higher: "unknown" | "selected" | undefined;
  for (const { source, config } of layers.toReversed()) {
    const value = config?.data.model;
    if (source.state === "read" && value === undefined) continue;
    const location = at(source, config?.point("model"));
    if (source.state !== "read" || typeof value !== "string") {
      contributions.unshift({ location, status: "unknown", reason: "Cannot establish this layer's model." });
      higher ??= "unknown";
      continue;
    }
    const status = higher === "selected" ? "shadowed" : higher ?? "selected";
    if (status === "shadowed") flag(scan, "AL2001", location,
      contributions.find(c => c.status === "selected")!.location);
    contributions.unshift({ location, status, value: modelLabel(value),
      reason: status === "unknown" ? "Higher layer unreadable or invalid." : order });
    higher ??= "selected";
  }
  if (contributions.length) scan.entries.push(entry(agent, "model", "scalar", "inventory", docs[agent].settings, contributions));
}
