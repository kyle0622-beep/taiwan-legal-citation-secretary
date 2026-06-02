"use client";

import {
  ClipboardCheck,
  Copy,
  Image as ImageIcon,
  KeyRound,
  Link,
  Loader2,
  RefreshCcw,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import React, { useEffect, useRef, useState } from "react";
import { extractCitationOnly } from "@/lib/citation/output";
import { detectUrls } from "@/lib/citation/urls";
import {
  MAX_IMAGE_BYTES,
  MAX_IMAGES,
  MAX_TOTAL_IMAGE_BASE64_CHARS,
} from "@/lib/citation/validation";
import type { CitationImageInput } from "@/lib/citation/types";

type ImageAttachment = CitationImageInput & {
  preview: string;
};

type CitationResponse = {
  output?: string;
  error?: string;
  provider?: string;
  model?: string;
  urls?: string[];
  webSearchEnabled?: boolean;
};

type ProviderName = "openai" | "anthropic";

const ALLOWED_IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const ALLOWED_IMAGE_TYPES_LABEL = "PNG, JPEG, or WEBP";
const MAX_CLIENT_IMAGE_BYTES = MAX_IMAGE_BYTES;
const MAX_CLIENT_TOTAL_IMAGE_BYTES = Math.floor(
  (MAX_TOTAL_IMAGE_BASE64_CHARS * 3) / 4
);

function formatBytes(bytes: number): string {
  return `${(bytes / 1_000_000).toFixed(1)} MB`;
}

function getEstimatedBase64Chars(file: File): number {
  return Math.ceil(file.size / 3) * 4;
}

function getImageBase64Chars(images: ImageAttachment[]): number {
  return images.reduce((total, image) => total + image.base64.length, 0);
}

function getAttachmentExtension(mediaType: string): string {
  if (mediaType === "image/png") return "png";
  if (mediaType === "image/webp") return "webp";
  return "jpg";
}

function getSafeAttachmentName(index: number, mediaType: string): string {
  return `attachment-${index + 1}.${getAttachmentExtension(mediaType)}`;
}

function readImageFile(file: File): Promise<ImageAttachment | null> {
  if (!ALLOWED_IMAGE_TYPES.has(file.type) || file.size > MAX_CLIENT_IMAGE_BYTES) {
    return Promise.resolve(null);
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result);
      const [, base64 = ""] = result.split(",");
      resolve({
        base64,
        mediaType: file.type,
        name: file.name || `pasted-${Date.now()}.png`,
        preview: result,
      });
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export default function CitationGenerator() {
  const [composer, setComposer] = useState("");
  const [provider, setProvider] = useState<ProviderName>("openai");
  const [providerApiKey, setProviderApiKey] = useState("");
  const [images, setImages] = useState<ImageAttachment[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [loading, setLoading] = useState(false);
  const [output, setOutput] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [meta, setMeta] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const imagesRef = useRef<ImageAttachment[]>([]);
  const detectedUrls = detectUrls(composer);

  useEffect(() => {
    imagesRef.current = images;
  }, [images]);

  async function addImageFiles(fileList: FileList | File[]) {
    const currentImages = imagesRef.current;
    const acceptedFiles: File[] = [];
    const validationMessages: string[] = [];
    let nextImageCount = currentImages.length;
    let nextBase64Chars = getImageBase64Chars(currentImages);

    for (const file of Array.from(fileList)) {
      if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
        validationMessages.push(
          `Only ${ALLOWED_IMAGE_TYPES_LABEL} images are supported.`
        );
        continue;
      }

      if (file.size > MAX_CLIENT_IMAGE_BYTES) {
        validationMessages.push(
          `Each image must be ${formatBytes(MAX_CLIENT_IMAGE_BYTES)} or smaller.`
        );
        continue;
      }

      if (nextImageCount >= MAX_IMAGES) {
        validationMessages.push(`You can attach up to ${MAX_IMAGES} images.`);
        continue;
      }

      const fileBase64Chars = getEstimatedBase64Chars(file);
      if (nextBase64Chars + fileBase64Chars > MAX_TOTAL_IMAGE_BASE64_CHARS) {
        validationMessages.push(
          `Total image size must be ${formatBytes(
            MAX_CLIENT_TOTAL_IMAGE_BYTES
          )} or smaller.`
        );
        continue;
      }

      acceptedFiles.push(file);
      nextImageCount += 1;
      nextBase64Chars += fileBase64Chars;
    }

    if (validationMessages.length > 0) {
      setError(Array.from(new Set(validationMessages)).join(" "));
    } else {
      setError("");
    }

    if (acceptedFiles.length === 0) return;

    const next = await Promise.all(acceptedFiles.map(readImageFile));
    setImages((current) => {
      const updated = [
        ...current,
        ...next.filter((image): image is ImageAttachment => Boolean(image)),
      ];
      imagesRef.current = updated;
      return updated;
    });
  }

  function removeImage(index: number) {
    setImages((current) => current.filter((_, i) => i !== index));
  }

  function reset() {
    setComposer("");
    setImages([]);
    setOutput("");
    setError("");
    setCopied(false);
    setMeta("");
    setProviderApiKey("");
  }

  async function generate() {
    setLoading(true);
    setError("");
    setOutput("");
    setCopied(false);
    setMeta("");

    try {
      const response = await fetch("/api/citations", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          provider,
          providerApiKey: providerApiKey.trim(),
          text: composer,
          images: images.map(({ base64, mediaType }, index) => ({
            base64,
            mediaType,
            name: getSafeAttachmentName(index, mediaType),
          })),
        }),
      });

      const data = (await response.json()) as CitationResponse;
      if (!response.ok) {
        throw new Error(data.error || `Request failed (${response.status})`);
      }

      setOutput(data.output || "");
      setMeta(
        [
          data.provider && data.model ? `${data.provider}:${data.model}` : "",
          data.webSearchEnabled ? "web search" : "",
        ]
          .filter(Boolean)
          .join(" / ")
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  async function copyCitation() {
    try {
      await navigator.clipboard.writeText(extractCitationOnly(output));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      setError(`複製失敗：${err instanceof Error ? err.message : String(err)}`);
    }
  }

  useEffect(() => {
    const handlePaste = (event: ClipboardEvent) => {
      const items = event.clipboardData?.items;
      if (!items) return;

      const pastedFiles: File[] = [];
      for (const item of Array.from(items)) {
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) pastedFiles.push(file);
        }
      }

      if (pastedFiles.length > 0) {
        event.preventDefault();
        void addImageFiles(pastedFiles);
      }
    };

    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, []);

  return (
    <main className="min-h-screen px-4 py-8 md:px-8 md:py-12">
      <div className="mx-auto grid max-w-7xl gap-6 lg:grid-cols-[minmax(0,1.02fr)_minmax(360px,0.98fr)]">
        <section className="flex min-h-[calc(100vh-6rem)] flex-col justify-between gap-8">
          <header>
            <div className="mb-5 flex items-center gap-3 text-sm font-semibold tracking-[0.18em] text-oxblood">
              <ShieldCheck aria-hidden="true" size={18} />
              Citation Secretariat
            </div>
            <h1 className="max-w-3xl text-4xl font-semibold leading-tight text-ink md:text-6xl">
              引註秘書
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-8 text-stone-700 md:text-lg">
              Taiwan Legal Citation Secretary for law thesis footnotes.
            </p>
            <p className="mt-3 max-w-2xl text-sm leading-7 text-oxblood">
              請使用自己的 OpenAI 或 Anthropic API key；內容與圖片會經由伺服器轉送給選擇的 LLM provider，請勿輸入機密資料。
            </p>
          </header>

          <section
            className={`rounded-lg border bg-paper/95 shadow-paper transition ${
              dragOver
                ? "border-oxblood ring-4 ring-oxblood/10"
                : "border-ink/15"
            }`}
            onDragOver={(event) => {
              event.preventDefault();
              setDragOver(true);
            }}
            onDragEnter={(event) => {
              event.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={(event) => {
              event.preventDefault();
              if (event.currentTarget.contains(event.relatedTarget as Node)) {
                return;
              }
              setDragOver(false);
            }}
            onDrop={(event) => {
              event.preventDefault();
              setDragOver(false);
              if (event.dataTransfer.files.length > 0) {
                void addImageFiles(event.dataTransfer.files);
              }
            }}
          >
            {images.length > 0 && (
              <div className="grid grid-cols-2 gap-3 border-b border-ink/10 p-4 sm:grid-cols-4">
                {images.map((image, index) => (
                  <div key={`${image.name}-${index}`} className="relative">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      alt={image.name || "uploaded legal source"}
                      className="aspect-square w-full rounded border border-ink/15 object-cover"
                      src={image.preview}
                    />
                    <button
                      aria-label={`移除圖片 ${index + 1}`}
                      className="absolute right-2 top-2 inline-flex h-8 w-8 items-center justify-center rounded-full bg-ink text-paper transition hover:bg-oxblood"
                      onClick={() => removeImage(index)}
                      type="button"
                    >
                      <X aria-hidden="true" size={16} />
                    </button>
                    <div className="mt-2 truncate text-xs text-stone-600">
                      {image.name}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <textarea
              aria-label="書目資訊輸入"
              className="min-h-[280px] w-full resize-y bg-transparent p-5 text-base leading-8 text-ink outline-none placeholder:text-stone-500"
              onChange={(event) => setComposer(event.target.value)}
              placeholder={`貼上書名、作者、期刊資訊、網址、頁碼，或加入封面／版權頁截圖。

例：
吳庚，行政法之理論與實用，自版，2005年修訂9版，p234-236
https://www.judicial.gov.tw/constitutionalcourt/p03_01.asp?id=99 頁2-5`}
              rows={10}
              value={composer}
            />

            <div className="flex flex-col gap-3 border-t border-ink/10 p-4">
              <div className="grid gap-3 text-sm text-stone-700 md:grid-cols-[minmax(140px,180px)_minmax(220px,1fr)]">
                <label className="flex min-h-11 items-center gap-2 rounded border border-ink/20 px-3 transition focus-within:border-oxblood">
                  <span className="text-xs font-semibold uppercase tracking-wide text-stone-500">
                    Provider
                  </span>
                  <select
                    aria-label="LLM provider"
                    className="min-w-0 flex-1 bg-transparent text-sm text-ink outline-none"
                    onChange={(event) =>
                      setProvider(event.target.value as ProviderName)
                    }
                    value={provider}
                  >
                    <option value="openai">OpenAI</option>
                    <option value="anthropic">Anthropic</option>
                  </select>
                </label>
                <label className="flex min-h-11 items-center gap-2 rounded border border-ink/20 px-3 transition focus-within:border-oxblood">
                  <KeyRound aria-hidden="true" size={16} />
                  <input
                    aria-label="Provider API key"
                    autoComplete="off"
                    className="min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-stone-500"
                    onChange={(event) => setProviderApiKey(event.target.value)}
                    placeholder="Your provider API key"
                    type="password"
                    value={providerApiKey}
                  />
                </label>
              </div>

              <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <div className="flex flex-wrap items-center gap-3 text-sm text-stone-700">
                <button
                  className="inline-flex items-center gap-2 rounded border border-ink/20 px-3 py-2 transition hover:border-oxblood hover:text-oxblood"
                  onClick={() => fileRef.current?.click()}
                  type="button"
                >
                  <Upload aria-hidden="true" size={16} />
                  加入圖片
                </button>
                <input
                  ref={fileRef}
                  aria-label="上傳圖片"
                  className="sr-only"
                  multiple
                  onChange={(event) => {
                    if (event.target.files) {
                      void addImageFiles(event.target.files);
                    }
                    event.target.value = "";
                  }}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                />
                {detectedUrls.length > 0 && (
                  <span className="inline-flex items-center gap-1 text-oxblood">
                    <Link aria-hidden="true" size={15} />
                    偵測到 {detectedUrls.length} 個網址
                  </span>
                )}
                {images.length > 0 && (
                  <span className="inline-flex items-center gap-1 text-laurel">
                    <ImageIcon aria-hidden="true" size={15} />
                    {images.length} 張圖片
                  </span>
                )}
                </div>

                <div className="flex gap-2">
                <button
                  className="inline-flex min-h-11 items-center justify-center rounded border border-ink/20 px-4 text-sm font-semibold tracking-wide transition hover:border-ink"
                  disabled={loading}
                  onClick={reset}
                  type="button"
                >
                  <RefreshCcw aria-hidden="true" className="mr-2" size={16} />
                  清除
                </button>
                <button
                  className="inline-flex min-h-11 min-w-36 items-center justify-center rounded bg-ink px-5 text-sm font-semibold tracking-wide text-paper transition hover:bg-oxblood disabled:cursor-not-allowed disabled:opacity-60"
                  disabled={loading || providerApiKey.trim().length === 0}
                  onClick={generate}
                  type="button"
                >
                  {loading ? (
                    <Loader2
                      aria-hidden="true"
                      className="mr-2 animate-spin"
                      size={16}
                    />
                  ) : (
                    <Sparkles aria-hidden="true" className="mr-2" size={16} />
                  )}
                  產生引註
                </button>
                </div>
              </div>
            </div>
          </section>
        </section>

        <section className="rounded-lg border border-ink/15 bg-white/80 shadow-paper">
          <div className="flex min-h-16 items-center justify-between border-b border-ink/10 px-5 py-4">
            <div>
              <div className="text-xs font-semibold tracking-[0.16em] text-oxblood">
                Citation Output
              </div>
              {meta && <div className="mt-1 text-xs text-stone-500">{meta}</div>}
            </div>
            <button
              className="inline-flex min-h-10 items-center justify-center rounded border border-ink/20 px-3 text-sm transition hover:border-oxblood hover:text-oxblood disabled:cursor-not-allowed disabled:opacity-50"
              disabled={!output}
              onClick={copyCitation}
              type="button"
            >
              {copied ? (
                <ClipboardCheck aria-hidden="true" className="mr-2" size={16} />
              ) : (
                <Copy aria-hidden="true" className="mr-2" size={16} />
              )}
              {copied ? "已複製" : "複製註解"}
            </button>
          </div>

          <div className="min-h-[calc(100vh-11rem)] p-5">
            {error && (
              <div className="rounded border border-oxblood/30 bg-oxblood/10 p-4 text-sm leading-7 text-oxblood">
                {error}
              </div>
            )}
            {!error && !output && (
              <div className="flex min-h-[420px] items-center justify-center text-center text-stone-500">
                <div>
                  <ClipboardCheck
                    aria-hidden="true"
                    className="mx-auto mb-4 text-laurel"
                    size={34}
                  />
                  <div className="text-sm tracking-wide">等待產生引註</div>
                </div>
              </div>
            )}
            {output && (
              <pre className="whitespace-pre-wrap font-serif text-base leading-8 text-ink">
                {output}
              </pre>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
