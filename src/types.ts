/**
 * Shared types. These are the only things the rules module, the AI module and
 * the comment module agree on, so each one can change without the others.
 */

/** The three issue types in scope. Anything else is out of scope on purpose. */
export type IssueType = "img-alt" | "button-name" | "form-label";

/** "missing" = no accessible name at all; "meaningless" = a name exists but does not help. */
export type IssueKind = "missing" | "meaningless";

export type FindingSource = "rules" | "ai";

export interface Finding {
  file: string;
  /** 1-based line in the new version of the file. */
  line: number;
  issueType: IssueType;
  kind: IssueKind;
  source: FindingSource;
  /** Which tool or rule produced it, e.g. "eslint:jsx-a11y/alt-text" or "axe:image-alt". */
  ruleId: string;
  /** The tool's own message, kept for traceability. The comment module writes the developer-facing text. */
  message: string;
  /** The source line the finding points at, trimmed. */
  snippet: string;
  /** AI findings only: the model's one-sentence reason. */
  reason?: string;
}

/** A file changed in the diff, with its full new content. */
export interface ChangedFile {
  path: string;
  /** Lines added or modified in the diff (1-based, new-file numbering). */
  addedLines: Set<number>;
  content: string;
}
