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

export async function POST(request: Request) {
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > MAX_REQUEST_BYTES) {
    return NextResponse.json(
      { error: "Request body is too large." },
      { status: 413 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const validation = validateCitationRequest(body);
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
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
