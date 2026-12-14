import { readFile } from "node:fs/promises";
import type { IssueType } from "./types.js";

/** Settings a team can put in `.a11y-review.json` at the repo root. */
export interface ReviewConfig {
  /** Which of the three checks to run. Default: all three. */
  checks: IssueType[];
  /** Path prefixes to skip, e.g. ["dist/", "vendor/"]. */
  ignore: string[];
}

export const DEFAULT_CONFIG: ReviewConfig = {
  checks: ["img-alt", "button-name", "form-label"],
  ignore: ["node_modules/", "dist/", "build/"],
};

export async function loadConfig(path: string): Promise<ReviewConfig> {
  let raw: string;
  try {
    raw = await readFile(path, "utf8");
  } catch {
    return DEFAULT_CONFIG;
  }
  const parsed = JSON.parse(raw) as Partial<ReviewConfig>;
  return {
    checks: parsed.checks ?? DEFAULT_CONFIG.checks,
    ignore: parsed.ignore ?? DEFAULT_CONFIG.ignore,
  };
}

export function isIgnored(path: string, config: ReviewConfig): boolean {
  return config.ignore.some((prefix) => path.startsWith(prefix));
}
