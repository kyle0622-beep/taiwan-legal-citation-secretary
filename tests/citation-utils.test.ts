import { describe, expect, it } from "vitest";
import { getTodayParts } from "../src/lib/citation/date";
import { extractCitationOnly } from "../src/lib/citation/output";
import { detectPageHints } from "../src/lib/citation/page-hints";
import { buildUserPrompt } from "../src/lib/citation/prompt";
import { renderCitationRules } from "../src/lib/citation/rules";
import { detectUrls } from "../src/lib/citation/urls";
import { validateCitationRequest } from "../src/lib/citation/validation";

describe("citation utilities", () => {
  it("formats the default visited date strings", () => {
    expect(getTodayParts(new Date("2026-06-01T08:00:00+08:00"))).toEqual({
      zh: "2026\u5e746\u67081\u65e5",
      en: "06/01/2026",
    });
  });

  it("uses Taiwan time for visited dates", () => {
    expect(getTodayParts(new Date("2026-06-01T16:30:00Z"))).toEqual({
      zh: "2026\u5e746\u67082\u65e5",
      en: "06/02/2026",
    });
  });

  it("detects URLs and strips trailing punctuation", () => {
    expect(
      detectUrls("資料見 https://example.com/a?x=1，另見 https://law.example.org/test.")
    ).toEqual(["https://example.com/a?x=1", "https://law.example.org/test"]);
  });

  it("detects common legal citation page hints", () => {
    expect(
      detectPageHints("p2-5, pp.2-5, 頁2至5, 頁碼：22, 56-58")
    ).toEqual(["p2-5", "pp.2-5", "頁2至5", "頁碼：22", "56-58"]);
  });

  it("detects single-page citation hints", () => {
    expect(
      detectPageHints(
        "single pages: p.234, pp.235, \u7b2c234\u9801, \u9801\u78bc\uff1a236"
      )
    ).toEqual([
      "p.234",
      "pp.235",
      "\u7b2c234\u9801",
      "\u9801\u78bc\uff1a236",
    ]);
  });

  it("builds a prompt that preserves missing-field constraints", () => {
    const prompt = buildUserPrompt({
      text: "吳庚，行政法之理論與實用，p234-236 https://example.com",
      images: [],
    });

    expect(prompt.urls).toEqual(["https://example.com"]);
    expect(prompt.pageHints).toEqual(["p234-236"]);
    expect(prompt.userPrompt).toContain("不得自行補寫未知資料");
  });

  it("renders date placeholders in the citation rules", () => {
    expect(
      renderCitationRules("最後瀏覽日：{{todayZh}} / {{todayEn}}", {
        zh: "2026年6月1日",
        en: "06/01/2026",
      })
    ).toBe("最後瀏覽日：2026年6月1日 / 06/01/2026");
  });

  it("extracts only the citation block for clipboard use", () => {
    const output = `【註解類型】
中文書籍

【註解】
吳庚，行政法之理論與實用，頁234-236，自版，2005年修訂9版。

【參考資料資訊】
- 作者：吳庚`;

    expect(extractCitationOnly(output)).toBe(
      "吳庚，行政法之理論與實用，頁234-236，自版，2005年修訂9版。"
    );
  });

  it("rejects unsupported image media types and empty requests", () => {
    expect(validateCitationRequest({ text: "", images: [] }).ok).toBe(false);
    expect(
      validateCitationRequest({
        text: "",
        images: [{ base64: "abc", mediaType: "image/gif", name: "a.gif" }],
      }).ok
    ).toBe(false);
  });

  it("normalizes image names before provider prompts are built", () => {
    const validation = validateCitationRequest({
      text: "",
      images: [
        {
          base64: "Zm9v",
          mediaType: "image/png",
          name: "client-case-file.png",
        },
      ],
    });

    expect(validation.ok).toBe(true);
    if (!validation.ok) return;

    expect(validation.value.images[0]?.name).toBe("attachment-1.png");

    const prompt = buildUserPrompt(validation.value);
    expect(prompt.userPrompt).toContain("attachment-1 (image/png)");
    expect(prompt.userPrompt).not.toContain("client-case-file.png");
  });
});
