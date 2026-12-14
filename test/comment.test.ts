import { describe, expect, it } from "vitest";
import { formatComment, MARKER } from "../src/comment/format.js";
import { upsertComment } from "../src/comment/github.js";
import type { Finding } from "../src/types.js";

const finding = (over: Partial<Finding>): Finding => ({
  file: "src/A.tsx",
  line: 3,
  issueType: "button-name",
  kind: "missing",
  source: "rules",
  ruleId: "eslint:x",
  message: "",
  snippet: "<button><svg /></button>",
  ...over,
});

describe("formatComment", () => {
  it("groups by issue type and gives why + fix for each item", () => {
    const body = formatComment(
      [finding({}), finding({ issueType: "img-alt", line: 1, kind: "meaningless", source: "ai", reason: "Alt is a file name." })],
      { checkedFiles: 2, link: (f, l) => `https://x/${f}#L${l}` },
    );
    expect(body.startsWith(MARKER)).toBe(true);
    expect(body).toContain("### Images without useful alt text (1)");
    expect(body).toContain("### Buttons without a clear name (1)");
    expect(body.indexOf("Images")).toBeLessThan(body.indexOf("Buttons"));
    expect(body).toContain("[`src/A.tsx:1`](https://x/src/A.tsx#L1) · *AI*");
    expect(body).toContain("**Why it matters:** Alt is a file name.");
    expect(body).toContain("aria-label");
  });

  it("says clearly when nothing was found", () => {
    expect(formatComment([], { checkedFiles: 3 })).toContain("No problems found in 3 changed frontend file(s)");
  });
});

describe("upsertComment", () => {
  function fakeGitHub(existing: { id: number; body: string }[]) {
    const calls: { method: string; url: string }[] = [];
    const impl = (async (url: string, init?: RequestInit) => {
      calls.push({ method: init?.method ?? "GET", url });
      const json = init?.method ? {} : existing;
      return new Response(JSON.stringify(json), { status: 200 });
    }) as typeof fetch;
    return { calls, impl };
  }
  const pr = { owner: "o", repo: "r", number: 7 };

  it("updates its own earlier comment instead of adding a new one", async () => {
    const gh = fakeGitHub([{ id: 1, body: "unrelated" }, { id: 42, body: `${MARKER}\nold` }]);
    const result = await upsertComment(pr, "new", { token: "t", hasFindings: true, fetchImpl: gh.impl });
    expect(result).toBe("updated");
    expect(gh.calls.at(-1)).toEqual({ method: "PATCH", url: "https://api.github.com/repos/o/r/issues/comments/42" });
  });

  it("creates a comment when there is none", async () => {
    const gh = fakeGitHub([]);
    expect(await upsertComment(pr, "new", { token: "t", hasFindings: true, fetchImpl: gh.impl })).toBe("created");
    expect(gh.calls.at(-1)?.method).toBe("POST");
  });

  it("stays silent on a clean PR it never commented on", async () => {
    const gh = fakeGitHub([]);
    expect(await upsertComment(pr, "none", { token: "t", hasFindings: false, fetchImpl: gh.impl })).toBe("skipped");
    expect(gh.calls.every((c) => c.method === "GET")).toBe(true);
  });
});
