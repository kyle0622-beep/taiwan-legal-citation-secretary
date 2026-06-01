import type { CitationImageInput, CitationRequestInput } from "./types";

export const MAX_REQUEST_BYTES = 6_000_000;
export const MAX_TEXT_CHARS = 12_000;
export const MAX_IMAGES = 4;
export const MAX_IMAGE_BASE64_CHARS = 1_500_000;
export const MAX_TOTAL_IMAGE_BASE64_CHARS = 4_500_000;

const ALLOWED_MEDIA_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);

export type ValidationResult =
  | { ok: true; value: CitationRequestInput }
  | { ok: false; message: string };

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
      message: `文字長度不可超過 ${MAX_TEXT_CHARS} 字元。`,
    };
  }

  if (images.length > MAX_IMAGES) {
    return { ok: false, message: `圖片最多 ${MAX_IMAGES} 張。` };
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
    const name = typeof item.name === "string" ? item.name.slice(0, 120) : undefined;

    if (!ALLOWED_MEDIA_TYPES.has(mediaType)) {
      return {
        ok: false,
        message: "圖片格式僅支援 PNG、JPEG、WEBP。",
      };
    }

    if (!/^[A-Za-z0-9+/=]+$/.test(base64)) {
      return { ok: false, message: "圖片 base64 內容格式錯誤。" };
    }

    if (base64.length > MAX_IMAGE_BASE64_CHARS) {
      return {
        ok: false,
        message: "單張圖片過大，請裁切或壓縮後再上傳。",
      };
    }

    totalImageChars += base64.length;
    parsedImages.push({ base64, mediaType, name });
  }

  if (totalImageChars > MAX_TOTAL_IMAGE_BASE64_CHARS) {
    return {
      ok: false,
      message: "圖片總量過大，請減少圖片數量或壓縮後再上傳。",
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
