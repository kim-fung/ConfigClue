#!/usr/bin/env node
import { SafeFS, Usage } from "./fs.js";
import { tool } from "./ir.js";
import { help, parseOptions } from "./options.js";
import { catalog, inspect } from "./report.js";
import { render, wrap } from "./render.js";
import { renderHtml } from "./html.js";
import { renderSarif } from "./sarif.js";
import { createBaseline } from "./policy.js";

function main() {
  const fs = new SafeFS();
  const options = parseOptions(process.argv.slice(2), fs);
  const width = Math.max(60, Math.min(100, process.stdout.columns || Number(process.env.COLUMNS) || 80));
  if (!("format" in options)) {
    console.log(options.action === "help" ? wrap(help, width) : tool.version);
    return 0;
  }
  const report = options.action === "rules" ? catalog(options.argument) : inspect(options, fs);
  let data: string;
  if (report.command !== "rules" && options.format === "html") data = renderHtml(report, options.share);
  else if (report.command !== "rules" && options.format === "sarif") data = renderSarif(report) + "\n";
  else if (report.command !== "rules" && options.format === "baseline") data = JSON.stringify(createBaseline(report)) + "\n";
  else if (options.format === "json") data = JSON.stringify(report) + "\n";
  else data = render(report, options.verbose, width, options.action === "scan" ? options.followUp : undefined) + "\n";
  if (options.out) fs.write(options.out, options.overwrite, data);
  else process.stdout.write(data);
  if (report.command !== "rules" && report.policy.coverageRegression) {
    console.error(`${tool.name}: coverage regressed from the baseline.`);
  }
  return report.exitCode;
}

try {
  process.exitCode = main();
} catch (error) {
  console.error(`${tool.name}:`, error instanceof Usage ? error.message : "Inspection failed. Check local inputs and permissions.");
  process.exitCode = 2;
}
