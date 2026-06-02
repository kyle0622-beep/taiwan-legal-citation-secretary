import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { getTodayParts } from "@/lib/citation/date";
import { buildUserPrompt } from "@/lib/citation/prompt";
import { loadCitationRules, renderCitationRules } from "@/lib/citation/rules";
import {
  MAX_REQUEST_BYTES,
  validateCitationRequest,
} from "@/lib/citation/validation";
import { createCitationProvider } from "@/lib/providers";
import type { CitationProviderName } from "@/lib/providers/types";

export const runtime = "nodejs";

const GENERIC_GENERATION_ERROR = "Citation generation failed.";
const REQUEST_TOO_LARGE_ERROR = "Request too large.";
const API_TOKEN_REQUIRED_ERROR =
  "Unauthorized. CITATION_API_TOKEN is for server-to-server API clients; leave it unset for browser UI deployments or protect the app with platform authentication.";
const DEFAULT_RATE_LIMIT_MAX = 10;
const DEFAULT_RATE_LIMIT_WINDOW_MS = 10 * 60_000;
const MAX_RATE_LIMIT_BUCKETS = 1_000;
const MAX_PROVIDER_API_KEY_CHARS = 512;

type JsonBodyResult =
  | { ok: true; value: unknown }
  | { ok: false; response: NextResponse };

type RateLimitBucket = {
  count: number;
  resetAt: number;
};

type ProviderCredentials =
  | { ok: true; providerName: CitationProviderName; providerApiKey: string }
  | { ok: false; response: NextResponse };

const rateLimitBuckets = new Map<string, RateLimitBucket>();

function getEnvInt(name: string, fallback: number): number {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value >= 0 ? value : fallback;
}

function isSafeEqual(actual: string, expected: string): boolean {
  const actualBuffer = Buffer.from(actual);
  const expectedBuffer = Buffer.from(expected);
  if (actualBuffer.length !== expectedBuffer.length) return false;
  return timingSafeEqual(actualBuffer, expectedBuffer);
}

function hasValidApiToken(request: Request, expectedToken: string): boolean {
  const authorization = request.headers.get("authorization") ?? "";
  const bearerToken = authorization.startsWith("Bearer ")
    ? authorization.slice("Bearer ".length).trim()
    : "";
  const headerToken = request.headers.get("x-citation-api-token")?.trim();

  return Boolean(
    (bearerToken && isSafeEqual(bearerToken, expectedToken)) ||
      (headerToken && isSafeEqual(headerToken, expectedToken))
  );
}

function getApiTokenResponse(request: Request): NextResponse | null {
  const expectedToken = process.env.CITATION_API_TOKEN?.trim();
  if (!expectedToken || hasValidApiToken(request, expectedToken)) return null;
  return NextResponse.json({ error: API_TOKEN_REQUIRED_ERROR }, { status: 401 });
}

function getRequestTooLargeResponse(): NextResponse {
  return NextResponse.json(
    { error: REQUEST_TOO_LARGE_ERROR },
    { status: 413 }
  );
}

function getClientKey(request: Request): string {
  const forwardedFor = request.headers
    .get("x-forwarded-for")
    ?.split(",")[0]
    ?.trim();
  return (
    forwardedFor ||
    request.headers.get("x-real-ip")?.trim() ||
    request.headers.get("cf-connecting-ip")?.trim() ||
    "anonymous"
  );
}

function cleanupRateLimitBuckets(now: number) {
  if (rateLimitBuckets.size < MAX_RATE_LIMIT_BUCKETS) return;

  for (const [key, bucket] of rateLimitBuckets) {
    if (bucket.resetAt <= now) {
      rateLimitBuckets.delete(key);
    }
  }
}

function getRateLimitResponse(request: Request): NextResponse | null {
  const maxRequests = getEnvInt(
    "CITATION_RATE_LIMIT_MAX",
    DEFAULT_RATE_LIMIT_MAX
  );
  if (maxRequests === 0) return null;

  const windowMs = getEnvInt(
    "CITATION_RATE_LIMIT_WINDOW_MS",
    DEFAULT_RATE_LIMIT_WINDOW_MS
  );
  const now = Date.now();
  const clientKey = getClientKey(request);
  cleanupRateLimitBuckets(now);

  const current = rateLimitBuckets.get(clientKey);
  if (!current || current.resetAt <= now) {
    rateLimitBuckets.set(clientKey, { count: 1, resetAt: now + windowMs });
    return null;
  }

  if (current.count >= maxRequests) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((current.resetAt - now) / 1000)
    );
    return NextResponse.json(
      { error: "Too many requests. Please try again later." },
      {
        status: 429,
        headers: { "retry-after": String(retryAfterSeconds) },
      }
    );
  }

  current.count += 1;
  return null;
}

async function readLimitedJsonBody(request: Request): Promise<JsonBodyResult> {
  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const contentLength = Number(contentLengthHeader);
    if (!Number.isFinite(contentLength) || contentLength < 0) {
      return {
        ok: false,
        response: NextResponse.json(
          { error: "Invalid content-length header." },
          { status: 400 }
        ),
      };
    }

    if (contentLength > MAX_REQUEST_BYTES) {
      return { ok: false, response: getRequestTooLargeResponse() };
    }
  }

  if (!request.body) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Request body is required." },
        { status: 400 }
      ),
    };
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;

    totalBytes += value.byteLength;
    if (totalBytes > MAX_REQUEST_BYTES) {
      await reader.cancel();
      return { ok: false, response: getRequestTooLargeResponse() };
    }

    chunks.push(value);
  }

  const bodyBytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bodyBytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  try {
    return {
      ok: true,
      value: JSON.parse(new TextDecoder().decode(bodyBytes)) as unknown,
    };
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Invalid JSON body." },
        { status: 400 }
      ),
    };
  }
}

function getProviderCredentials(body: unknown): ProviderCredentials {
  if (!body || typeof body !== "object") {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Provider API key is required." },
        { status: 401 }
      ),
    };
  }

  const candidate = body as Record<string, unknown>;
  const providerApiKey =
    typeof candidate.providerApiKey === "string"
      ? candidate.providerApiKey.trim()
      : "";
  const provider =
    typeof candidate.provider === "string"
      ? candidate.provider.trim().toLowerCase()
      : (process.env.LLM_PROVIDER || "openai").toLowerCase();

  if (!providerApiKey) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Provider API key is required." },
        { status: 401 }
      ),
    };
  }

  if (providerApiKey.length > MAX_PROVIDER_API_KEY_CHARS) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Provider API key is invalid." },
        { status: 400 }
      ),
    };
  }

  if (provider !== "openai" && provider !== "anthropic") {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Unsupported provider." },
        { status: 400 }
      ),
    };
  }

  return {
    ok: true,
    providerName: provider,
    providerApiKey,
  };
}

function redactSecret(value: string | undefined, secret: string): string | undefined {
  if (!value) return value;
  return value.split(secret).join("[redacted]");
}

function getLoggableError(error: unknown, providerApiKey: string) {
  if (error instanceof Error) {
    return {
      name: error.name,
      message: redactSecret(error.message, providerApiKey),
      stack: redactSecret(error.stack, providerApiKey),
    };
  }

  return {
    name: "UnknownError",
    message: redactSecret(String(error), providerApiKey),
  };
}

export async function POST(request: Request) {
  const apiTokenResponse = getApiTokenResponse(request);
  if (apiTokenResponse) return apiTokenResponse;

  const rateLimitResponse = getRateLimitResponse(request);
  if (rateLimitResponse) return rateLimitResponse;

  const body = await readLimitedJsonBody(request);
  if (!body.ok) return body.response;

  const credentials = getProviderCredentials(body.value);
  if (!credentials.ok) return credentials.response;

  const validation = validateCitationRequest(body.value);
  if (!validation.ok) {
    return NextResponse.json(
      { error: validation.message },
      { status: validation.status ?? 400 }
    );
  }

  try {
    const today = getTodayParts();
    const ruleTemplate = await loadCitationRules();
    const systemPrompt = renderCitationRules(ruleTemplate, today);
    const prompt = buildUserPrompt(validation.value);
    const provider = createCitationProvider({
      apiKey: credentials.providerApiKey,
      provider: credentials.providerName,
    });
    const enableWebSearch = process.env.ENABLE_WEB_SEARCH === "true";

    const output = await provider.generateCitation({
      systemPrompt,
      userPrompt: prompt.userPrompt,
      images: validation.value.images,
      urls: prompt.urls,
      enableWebSearch,
    });

    return NextResponse.json({
      output,
      provider: provider.name,
      model: provider.model,
      urls: prompt.urls,
      webSearchEnabled: enableWebSearch && prompt.urls.length > 0,
    });
  } catch (error) {
    console.error(
      "Citation generation failed",
      getLoggableError(error, credentials.providerApiKey)
    );
    return NextResponse.json(
      { error: GENERIC_GENERATION_ERROR },
      { status: 502 }
    );
  }
}
