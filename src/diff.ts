/** Parse a unified diff (as produced by `git diff` or the GitHub API) into changed paths and added line numbers. */

export interface DiffFile {
  path: string;
  addedLines: Set<number>;
  deleted: boolean;
}

export function parseUnifiedDiff(diff: string): DiffFile[] {
  const files: DiffFile[] = [];
  let current: DiffFile | null = null;
  let newLine = 0;

  for (const raw of diff.split("\n")) {
    const line = raw.replace(/\r$/, "");
    if (line.startsWith("diff --git ")) {
      current = null;
      continue;
    }
    if (line.startsWith("+++ ")) {
      const target = line.slice(4).trim();
      if (target === "/dev/null") {
        current = null; // deleted file: nothing to review
        continue;
      }
      current = { path: target.replace(/^b\//, ""), addedLines: new Set(), deleted: false };
      files.push(current);
      continue;
    }
    if (line.startsWith("--- ")) continue;
    const hunk = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(line);
    if (hunk) {
      newLine = Number(hunk[1]);
      continue;
    }
    if (!current) continue;
    if (line.startsWith("+")) {
      current.addedLines.add(newLine);
      newLine++;
    } else if (line.startsWith("-")) {
      // removed line: does not advance the new-file counter
    } else if (line.startsWith(" ") || line === "") {
      newLine++;
    }
  }
  return files;
}

export const JSX_EXTENSIONS = [".jsx", ".tsx"];
export const HTML_EXTENSIONS = [".html", ".htm"];

export function isFrontendFile(path: string): boolean {
  const lower = path.toLowerCase();
  return [...JSX_EXTENSIONS, ...HTML_EXTENSIONS].some((ext) => lower.endsWith(ext));
}
