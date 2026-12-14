/**
 * Stage (d): GitHub Action entry point. Glue only: it reads the PR, runs the
 * review pipeline and hands the result to the comment module.
 */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { providerFromEnv } from "./ai/index.js";
import { formatComment } from "./comment/format.js";
import { upsertComment } from "./comment/github.js";
import { isIgnored, loadConfig } from "./config.js";
import { isFrontendFile, parseUnifiedDiff } from "./diff.js";
import { review } from "./review.js";
import type { ChangedFile } from "./types.js";

async function main(): Promise<void> {
  const token = process.env.GITHUB_TOKEN;
  const eventPath = process.env.GITHUB_EVENT_PATH;
  const workspace = process.env.GITHUB_WORKSPACE ?? process.cwd();
  const api = process.env.GITHUB_API_URL ?? "https://api.github.com";
  const server = process.env.GITHUB_SERVER_URL ?? "https://github.com";
  if (!token || !eventPath) throw new Error("GITHUB_TOKEN and GITHUB_EVENT_PATH are required.");

  const event = JSON.parse(await readFile(eventPath, "utf8"));
  const pull = event.pull_request;
  if (!pull) {
    console.log("Not a pull_request event; nothing to review.");
    return;
  }
  const [owner, repo] = String(event.repository.full_name).split("/");
  const pr = { owner, repo, number: Number(pull.number) };

  const diffRes = await fetch(`${api}/repos/${owner}/${repo}/pulls/${pr.number}`, {
    headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github.v3.diff" },
  });
  if (!diffRes.ok) throw new Error(`Fetching the PR diff failed: ${diffRes.status}`);
  const diff = await diffRes.text();

  const config = await loadConfig(join(workspace, ".a11y-review.json"));
  const files: ChangedFile[] = [];
  for (const f of parseUnifiedDiff(diff)) {
    if (!isFrontendFile(f.path) || isIgnored(f.path, config)) continue;
    try {
      files.push({ path: f.path, addedLines: f.addedLines, content: await readFile(join(workspace, f.path), "utf8") });
    } catch {
      console.warn(`Could not read ${f.path} from the checkout; skipped.`);
    }
  }

  const ai = providerFromEnv(process.env);
  const mode = ai ? "combined" : "rules";
  if (!ai) console.log("No AI provider configured: running rules only.");
  const findings = await review(files, { mode, checks: config.checks, ai });

  const headSha = String(pull.head.sha);
  let body = formatComment(findings, {
    checkedFiles: files.length,
    link: (file, line) => `${server}/${owner}/${repo}/blob/${headSha}/${file}#L${line}`,
  });
  if (!ai) body += "\n<sub>AI context check was off for this run (no provider configured).</sub>";

  const result = await upsertComment(pr, body, { token, hasFindings: findings.length > 0, apiUrl: api });
  console.log(`${findings.length} finding(s) in ${files.length} file(s); comment ${result}.`);
  if (findings.length > 0 && process.env.INPUT_FAIL_ON_FINDINGS === "true") process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
