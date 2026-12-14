import axe from "axe-core";
import { JSDOM } from "jsdom";
import type { ChangedFile, Finding, IssueKind, IssueType } from "../types.js";

/** axe-core rules used, and the issue type each maps to. */
const AXE_RULES: Record<string, { issueType: IssueType; kind: IssueKind }> = {
  "image-alt": { issueType: "img-alt", kind: "missing" },
  "input-image-alt": { issueType: "img-alt", kind: "missing" },
  "button-name": { issueType: "button-name", kind: "missing" },
  "input-button-name": { issueType: "button-name", kind: "missing" },
  label: { issueType: "form-label", kind: "missing" },
  "select-name": { issueType: "form-label", kind: "missing" },
};

/**
 * Runs axe-core on a static HTML file inside jsdom. jsdom has no layout engine,
 * so axe can only check markup, not what is visually rendered.
 */
export async function runAxe(file: ChangedFile): Promise<Finding[]> {
  const dom = new JSDOM(file.content, { includeNodeLocations: true, runScripts: "outside-only" });
  const { window } = dom;
  window.eval(axe.source);
  const windowAxe = (window as unknown as { axe: typeof axe }).axe;
  const results = await windowAxe.run(window.document, {
    runOnly: { type: "rule", values: Object.keys(AXE_RULES) },
    resultTypes: ["violations"],
  });

  const lines = file.content.split("\n");
  const findings: Finding[] = [];
  for (const violation of results.violations) {
    const type = AXE_RULES[violation.id];
    if (!type) continue;
    for (const node of violation.nodes) {
      const selector = node.target.join(" ");
      const el = typeof node.target[0] === "string" ? window.document.querySelector(String(selector)) : null;
      const location = el ? dom.nodeLocation(el) : null;
      const line = location?.startLine ?? 1;
      findings.push({
        file: file.path,
        line,
        ...type,
        source: "rules",
        ruleId: `axe:${violation.id}`,
        message: violation.help,
        snippet: (lines[line - 1] ?? node.html).trim(),
      });
    }
  }
  window.close();
  return findings;
}
