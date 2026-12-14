import { MARKER } from "./format.js";

export interface PrRef {
  owner: string;
  repo: string;
  number: number;
}

type Fetch = typeof fetch;

/**
 * Stage (c), part 2: post the comment. Keeps exactly one comment per PR:
 * updates the earlier one if it exists, otherwise creates it.
 * If there are no findings and no earlier comment, it posts nothing (no noise on clean PRs).
 */
export async function upsertComment(
  pr: PrRef,
  body: string,
  options: { token: string; hasFindings: boolean; apiUrl?: string; fetchImpl?: Fetch },
): Promise<"created" | "updated" | "skipped"> {
  const api = options.apiUrl ?? "https://api.github.com";
  const f = options.fetchImpl ?? fetch;
  const headers = {
    Authorization: `Bearer ${options.token}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "Content-Type": "application/json",
  };
  const base = `${api}/repos/${pr.owner}/${pr.repo}/issues`;

  let existingId: number | undefined;
  for (let page = 1; page <= 10 && existingId === undefined; page++) {
    const res = await f(`${base}/${pr.number}/comments?per_page=100&page=${page}`, { headers });
    if (!res.ok) throw new Error(`Listing comments failed: ${res.status} ${await res.text()}`);
    const comments = (await res.json()) as { id: number; body?: string }[];
    existingId = comments.find((c) => c.body?.includes(MARKER))?.id;
    if (comments.length < 100) break;
  }

  if (existingId !== undefined) {
    const res = await f(`${base}/comments/${existingId}`, { method: "PATCH", headers, body: JSON.stringify({ body }) });
    if (!res.ok) throw new Error(`Updating comment failed: ${res.status} ${await res.text()}`);
    return "updated";
  }
  if (!options.hasFindings) return "skipped";
  const res = await f(`${base}/${pr.number}/comments`, { method: "POST", headers, body: JSON.stringify({ body }) });
  if (!res.ok) throw new Error(`Creating comment failed: ${res.status} ${await res.text()}`);
  return "created";
}
