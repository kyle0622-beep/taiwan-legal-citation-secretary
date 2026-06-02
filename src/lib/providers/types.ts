import type { CitationImageInput } from "@/lib/citation/types";

export type CitationProviderName = "openai" | "anthropic";

export type GenerateCitationParams = {
  systemPrompt: string;
  userPrompt: string;
  images: CitationImageInput[];
  urls: string[];
  enableWebSearch: boolean;
};

export type CitationProvider = {
  name: CitationProviderName;
  model: string;
  generateCitation(params: GenerateCitationParams): Promise<string>;
};
