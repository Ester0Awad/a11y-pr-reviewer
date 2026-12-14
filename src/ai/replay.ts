import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import type { AiProvider } from "./provider.js";

/**
 * Saved model responses, keyed by a hash of the exact prompt.
 * - Replay mode (no `live` provider): answers only from the file. CI uses this, so it needs no API key
 *   and gives the same results on every run.
 * - Record mode (with `live`): calls the real model on a miss and saves the answer.
 * If the prompt or a test case changes, its hash changes and it must be recorded again.
 */
export class ReplayProvider implements AiProvider {
  readonly name: string;
  private cache: Record<string, { provider: string; response: string }> | null = null;

  constructor(
    private readonly file: string,
    private readonly live?: AiProvider,
  ) {
    this.name = live ? live.name : "replay";
  }

  static key(prompt: { system: string; user: string }): string {
    return createHash("sha256").update(prompt.system).update("\u0000").update(prompt.user).digest("hex");
  }

  private async load() {
    if (this.cache) return this.cache;
    try {
      this.cache = JSON.parse(await readFile(this.file, "utf8"));
    } catch {
      this.cache = {};
    }
    return this.cache!;
  }

  async complete(prompt: { system: string; user: string }): Promise<string> {
    const cache = await this.load();
    const key = ReplayProvider.key(prompt);
    if (cache[key]) return cache[key].response;
    if (!this.live) throw new Error(`No recorded response for prompt ${key.slice(0, 12)} in ${this.file}. Re-record with a live provider.`);
    const response = await this.live.complete(prompt);
    cache[key] = { provider: this.live.name, response };
    await mkdir(dirname(this.file), { recursive: true });
    await writeFile(this.file, JSON.stringify(cache, null, 2) + "\n");
    return response;
  }
}
