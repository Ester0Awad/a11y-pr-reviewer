import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildPrompt, parseResponse, runAi } from "../src/ai/review.js";
import type { AiProvider } from "../src/ai/provider.js";
import { ReplayProvider } from "../src/ai/replay.js";
import { review } from "../src/review.js";
import type { ChangedFile } from "../src/types.js";

const content = [
  "export const A = () => (<div>",
  '<img src="a.png" alt="IMG_2041.jpg" />',
  '<img src="b.png" />',
  "<button>Save</button>",
  "</div>);",
].join("\n");
const file: ChangedFile = { path: "A.tsx", content, addedLines: new Set([2, 3]) };
const CHECKS = ["img-alt", "button-name", "form-label"] as const;

/** A fake model that returns a fixed answer and remembers what it was asked. */
class FakeProvider implements AiProvider {
  readonly name = "fake";
  calls: { system: string; user: string }[] = [];
  constructor(private readonly answer: string) {}
  async complete(prompt: { system: string; user: string }) {
    this.calls.push(prompt);
    return this.answer;
  }
}

describe("AI step", () => {
  it("marks changed lines in the prompt", () => {
    const { user } = buildPrompt(file, "context");
    expect(user).toContain(">>    2 |");
    expect(user).toContain("      4 |");
  });

  it("drops malformed items, unchanged lines and unknown types", () => {
    const answer = JSON.stringify([
      { line: 2, issueType: "img-alt", kind: "meaningless", reason: "File name, not a description." },
      { line: 4, issueType: "button-name", kind: "meaningless" }, // line not changed
      { line: 3, issueType: "color-contrast", kind: "missing" }, // out of scope
      { line: "x", issueType: "img-alt", kind: "missing" },
    ]);
    const out = parseResponse(`Here you go:\n${answer}`, file, "full");
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ line: 2, source: "ai", kind: "meaningless", reason: "File name, not a description." });
  });

  it("context task keeps only 'meaningless' findings", () => {
    const answer = JSON.stringify([
      { line: 2, issueType: "img-alt", kind: "meaningless" },
      { line: 3, issueType: "img-alt", kind: "missing" },
    ]);
    expect(parseResponse(answer, file, "context").map((f) => f.line)).toEqual([2]);
  });

  it("returns nothing for non-JSON answers instead of guessing", () => {
    expect(parseResponse("I could not find problems.", file, "full")).toEqual([]);
  });

  it("combined mode: rules find the missing alt, AI adds the meaningless one, no duplicates", async () => {
    const fake = new FakeProvider(
      JSON.stringify([
        { line: 2, issueType: "img-alt", kind: "meaningless" },
        { line: 3, issueType: "img-alt", kind: "missing" },
      ]),
    );
    const out = await review([file], { mode: "combined", checks: [...CHECKS], ai: fake });
    expect(out.map((f) => [f.line, f.source, f.kind])).toEqual([
      [2, "ai", "meaningless"],
      [3, "rules", "missing"],
    ]);
  });

  it("rules mode never calls the model", async () => {
    const fake = new FakeProvider("[]");
    await review([file], { mode: "rules", checks: [...CHECKS], ai: fake });
    expect(fake.calls).toHaveLength(0);
  });
});

describe("ReplayProvider", () => {
  it("records with a live provider, then replays without one", async () => {
    const dir = await mkdtemp(join(tmpdir(), "replay-"));
    const path = join(dir, "rec.json");
    const live = new FakeProvider('[{"line":2,"issueType":"img-alt","kind":"meaningless"}]');
    await runAi([file], new ReplayProvider(path, live), { task: "full", checks: [...CHECKS] });
    expect(JSON.parse(await readFile(path, "utf8"))).toBeTypeOf("object");

    const replayed = await runAi([file], new ReplayProvider(path), { task: "full", checks: [...CHECKS] });
    expect(replayed.map((f) => f.line)).toEqual([2]);
    await expect(runAi([file], new ReplayProvider(path), { task: "context", checks: [...CHECKS] })).rejects.toThrow(/No recorded response/);
  });
});
