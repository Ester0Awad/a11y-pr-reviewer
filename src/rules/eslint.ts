import { ESLint, type Linter } from "eslint";
import jsxA11y from "eslint-plugin-jsx-a11y";
import tsParser from "@typescript-eslint/parser";
import type { ChangedFile, Finding, IssueKind, IssueType } from "../types.js";

/**
 * jsx-a11y rules used, and the issue type each maps to.
 * control-has-associated-label covers both buttons and form controls, so the
 * element name decides the type (see classifyControl).
 */
const RULES: Linter.RulesRecord = {
  "jsx-a11y/alt-text": "error",
  "jsx-a11y/img-redundant-alt": "error",
  "jsx-a11y/control-has-associated-label": ["error", { ignoreElements: [], includeRoles: [] }],
};

const FORM_CONTROLS = new Set(["input", "select", "textarea"]);

let linter: ESLint | null = null;
function getLinter(): ESLint {
  linter ??= new ESLint({
    overrideConfigFile: true,
    overrideConfig: [
      {
        files: ["**/*.jsx", "**/*.tsx"],
        plugins: { "jsx-a11y": jsxA11y as unknown as ESLint.Plugin },
        languageOptions: { parser: tsParser, parserOptions: { ecmaFeatures: { jsx: true } } },
        rules: RULES,
      },
    ],
  });
  return linter;
}

function elementAt(lineText: string, column: number): string {
  const match = /^<\s*([A-Za-z][\w.]*)/.exec(lineText.slice(column - 1));
  return match ? match[1] : "";
}

function classify(ruleId: string, element: string): { issueType: IssueType; kind: IssueKind } | null {
  if (ruleId === "jsx-a11y/alt-text") return { issueType: "img-alt", kind: "missing" };
  if (ruleId === "jsx-a11y/img-redundant-alt") return { issueType: "img-alt", kind: "meaningless" };
  if (ruleId === "jsx-a11y/control-has-associated-label") {
    return FORM_CONTROLS.has(element.toLowerCase())
      ? { issueType: "form-label", kind: "missing" }
      : { issueType: "button-name", kind: "missing" };
  }
  return null;
}

export async function runEslint(file: ChangedFile): Promise<Finding[]> {
  const [result] = await getLinter().lintText(file.content, { filePath: file.path });
  const lines = file.content.split("\n");
  const findings: Finding[] = [];
  for (const msg of result?.messages ?? []) {
    if (msg.fatal) {
      // A file we cannot parse would otherwise look "clean". Say so loudly instead.
      console.warn(`a11y-pr-reviewer: could not parse ${file.path} (line ${msg.line}): ${msg.message}. It was not checked.`);
      continue;
    }
    if (!msg.ruleId) continue;
    const lineText = lines[msg.line - 1] ?? "";
    const type = classify(msg.ruleId, elementAt(lineText, msg.column));
    if (!type) continue;
    findings.push({
      file: file.path,
      line: msg.line,
      ...type,
      source: "rules",
      ruleId: `eslint:${msg.ruleId}`,
      message: msg.message,
      snippet: lineText.trim(),
    });
  }
  return findings;
}
