import type { ChangedFile, Finding, IssueKind, IssueType } from "../types.js";
import type { AiProvider } from "./provider.js";

/**
 * Stage (b). Two tasks:
 * - "context": the combined pipeline. Rules already catch MISSING names, so the
 *   model only judges names that exist (alt text, button text, aria-label,
 *   label text) and reports the ones that are not meaningful.
 * - "full": the AI-only baseline for the evaluation. The model looks for all
 *   three issue types, missing and meaningless, with no help from the rules.
 */
export type AiTask = "context" | "full";

const ISSUE_TYPES: IssueType[] = ["img-alt", "button-name", "form-label"];

const SCOPE = `You review frontend code changes for exactly three accessibility problems and nothing else:
- img-alt: an image (<img>, role="img", <input type="image">) whose text alternative is missing, or present but meaningless
- button-name: a button whose accessible name is missing, or present but does not say what the button does
- form-label: a form input, select or textarea whose label is missing, or present but does not say what to enter
alt="" on a purely decorative image is correct and must not be reported.`;

const TASKS: Record<AiTask, string> = {
  context: `Only report names that EXIST but are not meaningful (kind "meaningless"), such as a file name, "image", "photo", "button", "click here", or text that clearly does not match the element's purpose in context. Do not report missing names; another tool handles those.`,
  full: `Report both missing names (kind "missing") and names that exist but are not meaningful (kind "meaningless").`,
};

const OUTPUT = `Only report problems on the lines marked with ">>" (lines this pull request changed).
Answer with a JSON array and nothing else. Each item: {"line": <number>, "issueType": "img-alt"|"button-name"|"form-label", "kind": "missing"|"meaningless", "reason": "<one short sentence>"}.
If there are no problems, answer [].`;

export function buildPrompt(file: ChangedFile, task: AiTask): { system: string; user: string } {
  const numbered = file.content
    .split("\n")
    .map((text, i) => `${file.addedLines.has(i + 1) ? ">>" : "  "} ${String(i + 1).padStart(4)} | ${text}`)
    .join("\n");
  return {
    system: `${SCOPE}\n\n${TASKS[task]}\n\n${OUTPUT}`,
    user: `File: ${file.path}\n\n${numbered}`,
  };
}

interface RawItem {
  line?: unknown;
  issueType?: unknown;
  kind?: unknown;
  reason?: unknown;
}

/** Parse the model's answer defensively: anything malformed is dropped, never guessed. */
export function parseResponse(text: string, file: ChangedFile, task: AiTask): Finding[] {
  const start = text.indexOf("[");
  const end = text.lastIndexOf("]");
  if (start < 0 || end < start) return [];
  let items: RawItem[];
  try {
    items = JSON.parse(text.slice(start, end + 1));
  } catch {
    return [];
  }
  if (!Array.isArray(items)) return [];
  const lines = file.content.split("\n");
  const findings: Finding[] = [];
  for (const item of items) {
    const line = Number(item.line);
    const issueType = item.issueType as IssueType;
    const kind = item.kind as IssueKind;
    if (!Number.isInteger(line) || !file.addedLines.has(line)) continue;
    if (!ISSUE_TYPES.includes(issueType)) continue;
    if (kind !== "missing" && kind !== "meaningless") continue;
    if (task === "context" && kind !== "meaningless") continue;
    findings.push({
      file: file.path,
      line,
      issueType,
      kind,
      source: "ai",
      ruleId: `ai:${task}`,
      message: `AI ${kind} ${issueType}`,
      snippet: (lines[line - 1] ?? "").trim(),
      reason: typeof item.reason === "string" ? item.reason.slice(0, 300) : undefined,
    });
  }
  return findings;
}

export async function runAi(
  files: ChangedFile[],
  provider: AiProvider,
  options: { task: AiTask; checks: IssueType[] },
): Promise<Finding[]> {
  const findings: Finding[] = [];
  for (const file of files) {
    if (file.addedLines.size === 0) continue;
    const response = await provider.complete(buildPrompt(file, options.task));
    findings.push(...parseResponse(response, file, options.task).filter((f) => options.checks.includes(f.issueType)));
  }
  return findings;
}
