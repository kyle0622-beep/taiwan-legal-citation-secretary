import { detectPageHints } from "./page-hints";
import type { CitationPrompt, CitationRequestInput } from "./types";
import { detectUrls } from "./urls";

export function buildUserPrompt(input: CitationRequestInput): CitationPrompt {
  const text = input.text.trim();
  const urls = detectUrls(text);
  const pageHints = detectPageHints(text);
  const hasText = text.length > 0;
  const hasImages = input.images.length > 0;
  const lines: string[] = [];

  lines.push(
    "使用者於單一輸入框中混合提供以下資訊，請自行判斷其組成並產生符合規則之註解。"
  );
  lines.push("");

  if (hasText) {
    lines.push("【使用者輸入文字】");
    lines.push(text);
    lines.push("");
  }

  if (hasImages) {
    lines.push(`【附加圖片】共 ${input.images.length} 張`);
    input.images.forEach((image, index) => {
      lines.push(
        `  ${index + 1}. ${image.name || "未命名圖片"} (${image.mediaType})`
      );
    });
    lines.push("");
  }

  if (urls.length > 0) {
    lines.push(`【偵測到網址】共 ${urls.length} 個：`);
    urls.forEach((url) => lines.push(`  - ${url}`));
    lines.push("");
  }

  if (pageHints.length > 0) {
    lines.push("【偵測到頁碼線索】");
    pageHints.forEach((hint) => lines.push(`  - ${hint}`));
    lines.push("");
  }

  lines.push("【自動處理規則】");
  lines.push(
    "一、自行判斷資料類型與語言（中文書籍／中文期刊論文／英文網路文章／日文書籍／學位論文／譯著／政府資料等）。"
  );
  lines.push("二、於文字中自動辨識引用頁碼。若使用者明確標出頁碼，套入註解之頁碼欄位；若無，以「頁○」呈現。");
  lines.push("三、於文字中自動辨識補充資訊（版次、轉引自、譯者、卷期等）並反映於註解。");
  if (urls.length > 0) {
    lines.push(
      "四、若已啟用網路搜尋，請擷取網址內容並判斷其屬性；若未啟用，僅依使用者提供之網址與文字處理，不得自行補寫未知資料。"
    );
  }
  if (hasImages) {
    lines.push(
      "五、由圖片辨識作者、書名／篇名、出版社、出版年、版次、卷期等。圖中無法辨識之欄位列入「缺漏欄位」，禁止自行補寫。"
    );
  }
  lines.push("");
  lines.push(
    "整合所有來源後，嚴格依【註解類型】／【註解】／【參考資料資訊】／【缺漏欄位】四段呈現。"
  );

  return {
    userPrompt: lines.join("\n"),
    urls,
    pageHints,
  };
}
