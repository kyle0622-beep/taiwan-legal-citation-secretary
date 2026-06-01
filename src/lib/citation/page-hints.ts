const PAGE_HINT_REGEX =
  /\b(?:p{1,2}\.?\s*)?\d{1,4}\s*(?:-|~|至)\s*\d{1,4}\b|頁\s*\d{1,4}\s*(?:-|~|至)\s*\d{1,4}|頁碼[:：]?\s*\d{1,4}(?:\s*(?:-|~|至)\s*\d{1,4})?/gi;

export function detectPageHints(text: string): string[] {
  const matches = text.match(PAGE_HINT_REGEX) ?? [];
  return Array.from(new Set(matches.map((match) => match.trim())));
}
