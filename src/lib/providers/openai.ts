import OpenAI from "openai";
import type { CitationProvider, GenerateCitationParams } from "./types";

function getMaxOutputTokens(): number {
  const value = Number(process.env.MAX_OUTPUT_TOKENS ?? 1500);
  return Number.isFinite(value) && value > 0 ? value : 1500;
}

export function createOpenAIProvider(): CitationProvider {
  const apiKey = process.env.OPENAI_API_KEY;
  const model = process.env.OPENAI_MODEL || "gpt-5.4-mini";

  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is required when LLM_PROVIDER=openai.");
  }

  const client = new OpenAI({ apiKey });

  return {
    name: "openai",
    model,
    async generateCitation(params: GenerateCitationParams): Promise<string> {
      const content: Array<Record<string, unknown>> = [
        { type: "input_text", text: params.userPrompt },
      ];

      params.images.forEach((image) => {
        content.push({
          type: "input_image",
          image_url: `data:${image.mediaType};base64,${image.base64}`,
        });
      });

      const tools =
        params.enableWebSearch && params.urls.length > 0
          ? [{ type: "web_search" }]
          : undefined;

      const response = await client.responses.create({
        model,
        instructions: params.systemPrompt,
        input: [{ role: "user", content }],
        max_output_tokens: getMaxOutputTokens(),
        ...(tools ? { tools, tool_choice: "auto" } : {}),
      } as never);

      const outputText = response.output_text?.trim();
      if (!outputText) {
        throw new Error("OpenAI response did not include output text.");
      }

      return outputText;
    },
  };
}
