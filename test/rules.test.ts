import { describe, expect, it } from "vitest";
import { parseUnifiedDiff } from "../src/diff.js";
import { runRules } from "../src/rules/index.js";
import type { ChangedFile } from "../src/types.js";

const ALL = { checks: ["img-alt", "button-name", "form-label"] as const };
const allLines = (content: string) => new Set(content.split("\n").map((_, i) => i + 1));
const file = (path: string, content: string, added?: number[]): ChangedFile => ({
  path,
  content,
  addedLines: added ? new Set(added) : allLines(content),
});

describe("parseUnifiedDiff", () => {
  it("tracks added lines in new-file numbering and skips deleted files", () => {
    const diff = [
      "diff --git a/src/A.tsx b/src/A.tsx",
      "--- a/src/A.tsx",
      "+++ b/src/A.tsx",
      "@@ -10,2 +10,3 @@",
      " unchanged",
      "-old",
      "+new one",
      "+new two",
      "diff --git a/gone.html b/gone.html",
      "--- a/gone.html",
      "+++ /dev/null",
      "@@ -1 +0,0 @@",
      "-bye",
    ].join("\n");
    const files = parseUnifiedDiff(diff);
    expect(files).toHaveLength(1);
    expect(files[0].path).toBe("src/A.tsx");
    expect([...files[0].addedLines]).toEqual([11, 12]);
  });
});

describe("runRules on JSX (eslint-plugin-jsx-a11y)", () => {
  const jsx = [
    "export const A = () => (<div>",
    '<img src="a.png" />',
    '<img src="b.png" alt="image of a cat" />',
    "<button><svg /></button>",
    '<button aria-label="Close"><svg /></button>',
    '<input type="text" />',
    '<input type="text" aria-label="Name" />',
    "</div>);",
  ].join("\n");

  it("maps findings to the three issue types", async () => {
    const out = await runRules([file("A.tsx", jsx)], { ...ALL, checks: [...ALL.checks] });
    expect(out.map((f) => [f.line, f.issueType, f.kind])).toEqual([
      [2, "img-alt", "missing"],
      [3, "img-alt", "meaningless"],
      [4, "button-name", "missing"],
      [6, "form-label", "missing"],
    ]);
  });

  it("only reports lines the diff touched", async () => {
    const out = await runRules([file("A.tsx", jsx, [4])], { checks: [...ALL.checks] });
    expect(out.map((f) => f.line)).toEqual([4]);
  });

  it("respects the checks setting", async () => {
    const out = await runRules([file("A.tsx", jsx)], { checks: ["form-label"] });
    expect(out.map((f) => f.issueType)).toEqual(["form-label"]);
  });
});

it("warns instead of silently passing a file it cannot parse", async () => {
  const warnings: string[] = [];
  const original = console.warn;
  console.warn = (msg: string) => warnings.push(msg);
  try {
    const out = await runRules([file("Broken.tsx", "<img src='a.png' />\n<div")], { checks: [...ALL.checks] });
    expect(out).toEqual([]);
    expect(warnings.join()).toMatch(/could not parse Broken\.tsx/);
  } finally {
    console.warn = original;
  }
});

describe("runRules on HTML (axe-core in jsdom)", () => {
  const html = [
    "<!doctype html><html lang=\"en\"><head><title>t</title></head><body>",
    '<img src="a.png">',
    '<img src="b.png" alt="Team photo at the 2026 hackathon">',
    "<button></button>",
    "<button>Save</button>",
    '<input type="text" id="q">',
    '<label for="e">Email</label><input type="email" id="e">',
    "</body></html>",
  ].join("\n");

  it("finds missing alt, unnamed button and unlabeled input with correct lines", async () => {
    const out = await runRules([file("index.html", html)], { checks: [...ALL.checks] });
    expect(out.map((f) => [f.line, f.issueType, f.ruleId])).toEqual([
      [2, "img-alt", "axe:image-alt"],
      [4, "button-name", "axe:button-name"],
      [6, "form-label", "axe:label"],
    ]);
  });
});
