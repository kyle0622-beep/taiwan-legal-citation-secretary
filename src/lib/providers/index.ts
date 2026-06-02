import { createAnthropicProvider } from "./anthropic";
import { createOpenAIProvider } from "./openai";
import type { CitationProvider, CitationProviderName } from "./types";

export function createCitationProvider({
  apiKey,
  provider,
}: {
  apiKey: string;
  provider: CitationProviderName;
}): CitationProvider {
  if (provider === "anthropic") {
    return createAnthropicProvider(apiKey);
  }

  if (provider !== "openai") {
    throw new Error(`Unsupported LLM provider: ${provider}`);
  }

  return createOpenAIProvider(apiKey);
}
