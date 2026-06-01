const URL_REGEX = /https?:\/\/[^\s\u3000-\u303f\uff00-\uffef「」（）]+/g;
const TRAILING_PUNCTUATION = /[，。、；,.;]+$/;

export function detectUrls(text: string): string[] {
  const matches = text.match(URL_REGEX) ?? [];
  return Array.from(
    new Set(matches.map((url) => url.replace(TRAILING_PUNCTUATION, "")))
  );
}
