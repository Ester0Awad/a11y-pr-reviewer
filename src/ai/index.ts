import type { AiProvider } from "./provider.js";

/**
 * Picks the AI provider from the environment. Returns undefined when none is
 * configured; the Action then runs rules only and says so in the comment.
 *
 * NOTE: no concrete model provider is wired in yet; the choice is pending.
 */
export function providerFromEnv(_env: NodeJS.ProcessEnv): AiProvider | undefined {
  return undefined;
}
