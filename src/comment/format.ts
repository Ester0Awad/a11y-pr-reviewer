import type { Finding, IssueKind, IssueType } from "../types.js";

/** Hidden marker so the Action updates its own comment instead of adding a new one each push. */
export const MARKER = "<!-- a11y-pr-reviewer -->";

const TITLES: Record<IssueType, string> = {
  "img-alt": "Images without useful alt text",
  "button-name": "Buttons without a clear name",
  "form-label": "Form fields without a label",
};

/** Problem, why it matters, how to fix: one line each. */
const ADVICE: Record<IssueType, Record<IssueKind, { why: string; fix: string }>> = {
  "img-alt": {
    missing: {
      why: "Screen readers have nothing to read for this image, so they may read the file name or skip it.",
      fix: 'Add `alt` that says what the image shows or does. If it is only decoration, use `alt=""`.',
    },
    meaningless: {
      why: "The alt text does not tell a screen reader user what the image shows.",
      fix: 'Describe the content or purpose (e.g. `alt="Ester presenting the demo"`), and leave out words like "image of".',
    },
  },
  "button-name": {
    missing: {
      why: 'A screen reader announces this only as "button", so users cannot tell what it does.',
      fix: 'Add visible text, or for an icon-only button an `aria-label` such as `aria-label="Close dialog"`.',
    },
    meaningless: {
      why: "The button has a name, but it does not say what will happen.",
      fix: 'Name the action, e.g. "Save changes" instead of "Click here".',
    },
  },
  "form-label": {
    missing: {
      why: "A screen reader user hears an empty field and does not know what to type.",
      fix: "Add a `<label>` linked with `for`/`htmlFor`, wrap the field in a `<label>`, or add `aria-label`.",
    },
    meaningless: {
      why: "The label exists but does not say what to enter.",
      fix: 'Make the label specific, e.g. "Email address" instead of "Field 1".',
    },
  },
};

export interface FormatOptions {
  /** Number of changed frontend files that were checked. */
  checkedFiles: number;
  /** Builds a link to a file line, e.g. on the PR head commit. */
  link?: (file: string, line: number) => string;
}

/** Stage (c), part 1: turn findings into ONE grouped Markdown comment. Pure function, no network. */
export function formatComment(findings: Finding[], options: FormatOptions): string {
  const lines = [MARKER, "## Accessibility review", ""];
  if (findings.length === 0) {
    lines.push(`No problems found in ${options.checkedFiles} changed frontend file(s) for the three checks this tool runs (image alt text, button names, form labels).`);
    return lines.join("\n");
  }
  lines.push(
    `Found **${findings.length}** possible problem(s) in ${options.checkedFiles} changed frontend file(s). ` +
      "Items marked *AI* are judgement calls: please double-check them.",
    "",
  );
  for (const type of Object.keys(TITLES) as IssueType[]) {
    const group = findings.filter((f) => f.issueType === type);
    if (group.length === 0) continue;
    lines.push(`### ${TITLES[type]} (${group.length})`, "");
    for (const f of group) {
      const where = options.link ? `[\`${f.file}:${f.line}\`](${options.link(f.file, f.line)})` : `\`${f.file}:${f.line}\``;
      const advice = ADVICE[type][f.kind];
      lines.push(
        `- ${where}${f.source === "ai" ? " · *AI*" : ""}`,
        `  \`${f.snippet.replace(/`/g, "'").slice(0, 160)}\``,
        `  - **Why it matters:** ${f.reason ?? advice.why}`,
        `  - **Fix:** ${advice.fix}`,
      );
    }
    lines.push("");
  }
  lines.push("<sub>Checks only lines changed in this PR, for three issue types. It is not a full accessibility audit.</sub>");
  return lines.join("\n");
}
