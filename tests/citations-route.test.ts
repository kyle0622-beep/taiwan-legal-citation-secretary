import { afterEach, describe, expect, it } from "vitest";
import { POST } from "../src/app/api/citations/route";
import { MAX_TEXT_CHARS } from "../src/lib/citation/validation";

const originalEnv = { ...process.env };

function makeRequest(
  body: unknown,
  headers: Record<string, string> = {}
): Request {
  return new Request("http://localhost/api/citations", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...headers,
    },
    body: JSON.stringify(body),
  });
}

describe("/api/citations", () => {
  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("requires a user-supplied provider API key", async () => {
    process.env.CITATION_RATE_LIMIT_MAX = "0";
    delete process.env.CITATION_API_TOKEN;

    const response = await POST(
      makeRequest({ provider: "openai", text: "吳庚", images: [] })
    );

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({
      error: "Provider API key is required.",
    });
  });

  it("returns 413 for oversized text before calling a provider", async () => {
    process.env.CITATION_RATE_LIMIT_MAX = "0";
    delete process.env.CITATION_API_TOKEN;

    const response = await POST(
      makeRequest({
        provider: "openai",
        providerApiKey: "sk-user-test",
        text: "x".repeat(MAX_TEXT_CHARS + 1),
        images: [],
      })
    );

    expect(response.status).toBe(413);
    await expect(response.json()).resolves.toEqual({
      error: "Request too large.",
    });
  });

  it("explains that CITATION_API_TOKEN is not for browser UI requests", async () => {
    process.env.CITATION_RATE_LIMIT_MAX = "0";
    process.env.CITATION_API_TOKEN = "test-token";

    const response = await POST(
      makeRequest({
        provider: "openai",
        providerApiKey: "sk-user-test",
        text: "p.234",
        images: [],
      })
    );

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({
      error: expect.stringContaining("CITATION_API_TOKEN"),
    });
  });

  it("rate limits repeated requests from the same client key", async () => {
    process.env.CITATION_RATE_LIMIT_MAX = "1";
    process.env.CITATION_RATE_LIMIT_WINDOW_MS = "600000";
    delete process.env.CITATION_API_TOKEN;
    const headers = { "x-forwarded-for": "203.0.113.77" };

    const first = await POST(makeRequest({}, headers));
    const second = await POST(makeRequest({}, headers));

    expect(first.status).toBe(401);
    expect(second.status).toBe(429);
    await expect(second.json()).resolves.toEqual({
      error: "Too many requests. Please try again later.",
    });
  });
});
