/**
 * The only thing the AI module needs from a model: text in, text out.
 * Swapping the model or provider means writing one new class; nothing else changes.
 */
export interface AiProvider {
  /** A stable name recorded with results, e.g. "anthropic:claude-haiku-5-5". */
  readonly name: string;
  complete(prompt: { system: string; user: string }): Promise<string>;
}
