import { createAnthropicProvider } from "./anthropic";
import { createOpenAIProvider } from "./openai";
import type { CitationProvider } from "./types";

export function createCitationProvider(): CitationProvider {
  const provider = (process.env.LLM_PROVIDER || "openai").toLowerCase();

  if (provider === "anthropic") {
    return createAnthropicProvider();
  }

  if (provider !== "openai") {
    throw new Error(`Unsupported LLM_PROVIDER: ${provider}`);
  }

  return createOpenAIProvider();
}
