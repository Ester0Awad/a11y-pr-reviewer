import { runAi } from "./ai/review.js";
import type { AiProvider } from "./ai/provider.js";
import { runRules } from "./rules/index.js";
import type { ChangedFile, Finding, IssueType } from "./types.js";

/** The three set-ups the evaluation compares. "combined" is what the Action runs. */
export type Mode = "rules" | "ai" | "combined";

export async function review(
  files: ChangedFile[],
  options: { mode: Mode; checks: IssueType[]; ai?: AiProvider },
): Promise<Finding[]> {
  const { mode, checks, ai } = options;
  if (mode !== "rules" && !ai) throw new Error(`Mode "${mode}" needs an AI provider.`);
  const rules = mode === "ai" ? [] : await runRules(files, { checks });
  const aiFindings = mode === "rules" ? [] : await runAi(files, ai!, { task: mode === "ai" ? "full" : "context", checks });

  // Rules win on duplicates: they are deterministic and easier to trust.
  const seen = new Set(rules.map((f) => `${f.file}:${f.line}:${f.issueType}`));
  const merged = [...rules, ...aiFindings.filter((f) => !seen.has(`${f.file}:${f.line}:${f.issueType}`))];
  return merged.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);
}
