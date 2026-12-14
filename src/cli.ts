#!/usr/bin/env node
/**
 * Local entry point for stage (a). This is also the backup demo if the GitHub
 * integration is not ready: it needs only a git checkout and a terminal.
 *
 *   npm run check-diff -- --base origin/main          # diff of HEAD against a base
 *   npm run check-diff -- --diff changes.patch        # an existing patch file
 *   add --json for machine-readable output
 */
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { isIgnored, loadConfig } from "./config.js";
import { isFrontendFile, parseUnifiedDiff } from "./diff.js";
import { runRules } from "./rules/index.js";
import type { ChangedFile } from "./types.js";

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

async function main(): Promise<void> {
  const root = resolve(arg("--root") ?? process.cwd());
  const diffPath = arg("--diff");
  const base = arg("--base") ?? "origin/main";
  const diff = diffPath
    ? await readFile(diffPath, "utf8")
    : execFileSync("git", ["diff", "--unified=0", `${base}...HEAD`], { cwd: root, encoding: "utf8" });

  const config = await loadConfig(join(root, ".a11y-review.json"));
  const files: ChangedFile[] = [];
  for (const f of parseUnifiedDiff(diff)) {
    if (!isFrontendFile(f.path) || isIgnored(f.path, config)) continue;
    files.push({ path: f.path, addedLines: f.addedLines, content: await readFile(join(root, f.path), "utf8") });
  }

  const findings = await runRules(files, { checks: config.checks });
  if (process.argv.includes("--json")) {
    console.log(JSON.stringify(findings, null, 2));
    return;
  }
  if (findings.length === 0) {
    console.log(`Checked ${files.length} changed frontend file(s): no issues found.`);
    return;
  }
  for (const f of findings) console.log(`${f.file}:${f.line}  [${f.issueType}/${f.kind}]  ${f.ruleId}\n    ${f.snippet}`);
  console.log(`\n${findings.length} issue(s) in ${files.length} changed frontend file(s).`);
  process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 2;
});
