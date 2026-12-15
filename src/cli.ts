#!/usr/bin/env node
import { SafeFS, Usage } from "./fs.js";
import { tool } from "./ir.js";
import { help, parseOptions } from "./options.js";
import { catalog, inspect } from "./report.js";
import { render, wrap } from "./render.js";

function main() {
  const fs = new SafeFS();
  const options = parseOptions(process.argv.slice(2), fs);
  const width = Math.max(60, Math.min(100, process.stdout.columns || Number(process.env.COLUMNS) || 80));
  if (!("json" in options)) {
    console.log(options.action === "help" ? wrap(help, width) : tool.version);
    return 0;
  }
  const report = options.action === "rules" ? catalog(options.argument) : inspect(options, fs);
  const data = (options.json ? JSON.stringify(report) : render(report, options.verbose, width)) + "\n";
  if (options.out) fs.write(options.out, options.overwrite, data);
  else process.stdout.write(data);
  return report.exitCode;
}

try {
  process.exitCode = main();
} catch (error) {
  console.error("agentlens:", error instanceof Usage ? error.message : "Inspection failed. Check local inputs and permissions.");
  process.exitCode = 2;
}
