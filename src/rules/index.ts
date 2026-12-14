import { HTML_EXTENSIONS, JSX_EXTENSIONS } from "../diff.js";
import type { ChangedFile, Finding, IssueType } from "../types.js";
import { runAxe } from "./axe.js";
import { runEslint } from "./eslint.js";

export interface RulesOptions {
  checks: IssueType[];
  /** Report only findings on lines the diff added or changed. Default true. */
  changedLinesOnly?: boolean;
}

/** Stage (a): deterministic rules. No network, no AI. */
export async function runRules(files: ChangedFile[], options: RulesOptions): Promise<Finding[]> {
  const findings: Finding[] = [];
  for (const file of files) {
    const lower = file.path.toLowerCase();
    let fileFindings: Finding[] = [];
    if (JSX_EXTENSIONS.some((ext) => lower.endsWith(ext))) fileFindings = await runEslint(file);
    else if (HTML_EXTENSIONS.some((ext) => lower.endsWith(ext))) fileFindings = await runAxe(file);
    findings.push(
      ...fileFindings.filter(
        (f) =>
          options.checks.includes(f.issueType) &&
          (options.changedLinesOnly === false || file.addedLines.has(f.line)),
      ),
    );
  }
  return dedupe(findings).sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);
}

/** axe can report the same element under two rules (e.g. button-name and input-button-name). */
function dedupe(findings: Finding[]): Finding[] {
  const seen = new Set<string>();
  return findings.filter((f) => {
    const key = `${f.file}:${f.line}:${f.issueType}:${f.kind}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
