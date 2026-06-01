import type { CitationImageInput } from "@/lib/citation/types";

export type GenerateCitationParams = {
  systemPrompt: string;
  userPrompt: string;
  images: CitationImageInput[];
  urls: string[];
  enableWebSearch: boolean;
};

export type CitationProvider = {
  name: "openai" | "anthropic";
  model: string;
  generateCitation(params: GenerateCitationParams): Promise<string>;
};
