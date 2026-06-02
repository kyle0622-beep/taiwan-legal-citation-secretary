import type { CitationImageInput, CitationRequestInput } from "./types";

export const MAX_REQUEST_BYTES = 6_000_000;
export const MAX_TEXT_CHARS = 12_000;
export const MAX_IMAGES = 4;
export const MAX_IMAGE_BASE64_CHARS = 1_500_000;
export const MAX_TOTAL_IMAGE_BASE64_CHARS = 4_500_000;
export const MAX_IMAGE_BYTES = 1_125_000;

const ALLOWED_MEDIA_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const BASE64_PATTERN =
  /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;
const MEDIA_TYPE_EXTENSIONS = new Map([
  ["image/png", "png"],
  ["image/jpeg", "jpg"],
  ["image/webp", "webp"],
]);

export type ValidationResult =
  | { ok: true; value: CitationRequestInput }
  | { ok: false; message: string; status?: number };

function getBase64DecodedBytes(base64: string): number {
  const padding = base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0;
  return (base64.length * 3) / 4 - padding;
}

function getSafeAttachmentName(mediaType: string, index: number): string {
  const extension = MEDIA_TYPE_EXTENSIONS.get(mediaType) ?? "bin";
  return `attachment-${index + 1}.${extension}`;
}

export function validateCitationRequest(body: unknown): ValidationResult {
  if (!body || typeof body !== "object") {
    return { ok: false, message: "Request body must be an object." };
  }

  const candidate = body as Record<string, unknown>;
  const text = typeof candidate.text === "string" ? candidate.text.trim() : "";
  const images = Array.isArray(candidate.images) ? candidate.images : [];

  if (text.length === 0 && images.length === 0) {
    return { ok: false, message: "請輸入書目資訊、網址、頁碼，或附加圖片。" };
  }

  if (text.length > MAX_TEXT_CHARS) {
    return {
      ok: false,
      message: "Request too large.",
      status: 413,
    };
  }

  if (images.length > MAX_IMAGES) {
    return { ok: false, message: "Request too large.", status: 413 };
  }

  let totalImageChars = 0;
  const parsedImages: CitationImageInput[] = [];

  for (const image of images) {
    if (!image || typeof image !== "object") {
      return { ok: false, message: "圖片資料格式錯誤。" };
    }

    const item = image as Record<string, unknown>;
    const base64 = typeof item.base64 === "string" ? item.base64 : "";
    const mediaType = typeof item.mediaType === "string" ? item.mediaType : "";

    if (!ALLOWED_MEDIA_TYPES.has(mediaType)) {
      return {
        ok: false,
        message: "圖片格式僅支援 PNG、JPEG、WEBP。",
      };
    }

    if (
      base64.length === 0 ||
      base64.length % 4 !== 0 ||
      !BASE64_PATTERN.test(base64)
    ) {
      return { ok: false, message: "圖片 base64 內容格式錯誤。" };
    }

    if (base64.length > MAX_IMAGE_BASE64_CHARS) {
      return {
        ok: false,
        message: "Request too large.",
        status: 413,
      };
    }

    if (getBase64DecodedBytes(base64) > MAX_IMAGE_BYTES) {
      return {
        ok: false,
        message: "Request too large.",
        status: 413,
      };
    }

    totalImageChars += base64.length;
    parsedImages.push({
      base64,
      mediaType,
      name: getSafeAttachmentName(mediaType, parsedImages.length),
    });
  }

  if (totalImageChars > MAX_TOTAL_IMAGE_BASE64_CHARS) {
    return {
      ok: false,
      message: "Request too large.",
      status: 413,
    };
  }

  return {
    ok: true,
    value: {
      text,
      images: parsedImages,
    },
  };
}
