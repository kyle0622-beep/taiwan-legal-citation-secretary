import type { CitationProvider, GenerateCitationParams } from "./types";

const ANTHROPIC_MESSAGES_ENDPOINT = "https://api.anthropic.com/v1/messages";

function getMaxOutputTokens(): number {
  const value = Number(process.env.MAX_OUTPUT_TOKENS ?? 1500);
  return Number.isFinite(value) && value > 0 ? value : 1500;
}

export function createAnthropicProvider(): CitationProvider {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  const model = process.env.ANTHROPIC_MODEL || "claude-sonnet-4-20250514";

  if (!apiKey) {
    throw new Error("ANTHROPIC_API_KEY is required when LLM_PROVIDER=anthropic.");
  }

  return {
    name: "anthropic",
    model,
    async generateCitation(params: GenerateCitationParams): Promise<string> {
      const content: Array<Record<string, unknown>> = [];

      params.images.forEach((image) => {
        content.push({
          type: "image",
          source: {
            type: "base64",
            media_type: image.mediaType,
            data: image.base64,
          },
        });
      });

      content.push({ type: "text", text: params.userPrompt });

      const tools =
        params.enableWebSearch && params.urls.length > 0
          ? [{ type: "web_search_20250305", name: "web_search" }]
          : undefined;

      const response = await fetch(ANTHROPIC_MESSAGES_ENDPOINT, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model,
          max_tokens: getMaxOutputTokens(),
          system: params.systemPrompt,
          messages: [{ role: "user", content }],
          ...(tools ? { tools } : {}),
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Anthropic API error (${response.status}): ${errorText}`);
      }

      const data = (await response.json()) as {
        content?: Array<{ type?: string; text?: string }>;
      };
      const outputText = (data.content ?? [])
        .filter((block) => block.type === "text" && block.text)
        .map((block) => block.text)
        .join("\n")
        .trim();

      if (!outputText) {
        throw new Error("Anthropic response did not include output text.");
      }

      return outputText;
    },
  };
}
