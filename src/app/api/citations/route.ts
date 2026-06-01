import { NextResponse } from "next/server";
import { getTodayParts } from "@/lib/citation/date";
import { buildUserPrompt } from "@/lib/citation/prompt";
import { loadCitationRules, renderCitationRules } from "@/lib/citation/rules";
import {
  MAX_REQUEST_BYTES,
  validateCitationRequest,
} from "@/lib/citation/validation";
import { createCitationProvider } from "@/lib/providers";

export const runtime = "nodejs";

const GENERIC_GENERATION_ERROR = "Citation generation failed.";
const DEFAULT_RATE_LIMIT_MAX = 60;
const DEFAULT_RATE_LIMIT_WINDOW_MS = 60_000;
const MAX_RATE_LIMIT_BUCKETS = 1_000;

type JsonBodyResult =
  | { ok: true; value: unknown }
  | { ok: false; response: NextResponse };

type RateLimitBucket = {
  count: number;
  resetAt: number;
};

const rateLimitBuckets = new Map<string, RateLimitBucket>();

function getEnvInt(name: string, fallback: number): number {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value >= 0 ? value : fallback;
}

function getUnauthorizedResponse(request: Request): NextResponse | null {
  const expectedToken = process.env.CITATION_API_TOKEN?.trim();
  if (!expectedToken) return null;

  const authorization = request.headers.get("authorization") ?? "";
  const bearerToken = authorization.startsWith("Bearer ")
    ? authorization.slice("Bearer ".length).trim()
    : "";
  const headerToken = request.headers.get("x-citation-api-token")?.trim();

  if (bearerToken === expectedToken || headerToken === expectedToken) {
    return null;
  }

  return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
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
      return {
        ok: false,
        response: NextResponse.json(
          { error: "Request body is too large." },
          { status: 413 }
        ),
      };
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
      return {
        ok: false,
        response: NextResponse.json(
          { error: "Request body is too large." },
          { status: 413 }
        ),
      };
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

export async function POST(request: Request) {
  const unauthorizedResponse = getUnauthorizedResponse(request);
  if (unauthorizedResponse) return unauthorizedResponse;

  const rateLimitResponse = getRateLimitResponse(request);
  if (rateLimitResponse) return rateLimitResponse;

  const body = await readLimitedJsonBody(request);
  if (!body.ok) return body.response;

  const validation = validateCitationRequest(body.value);
  if (!validation.ok) {
    return NextResponse.json({ error: validation.message }, { status: 400 });
  }

  try {
    const today = getTodayParts();
    const ruleTemplate = await loadCitationRules();
    const systemPrompt = renderCitationRules(ruleTemplate, today);
    const prompt = buildUserPrompt(validation.value);
    const provider = createCitationProvider();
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
    console.error("Citation generation failed", error);
    return NextResponse.json(
      { error: GENERIC_GENERATION_ERROR },
      { status: 502 }
    );
  }
}
