const PAGE_HINT_PATTERNS = [
  /\bpp?\.?\s*\d{1,4}(?:\s*(?:-|~|\u2013|\u2014|\u81f3|\u5230)\s*\d{1,4})?\b/gi,
  /\b\d{1,4}\s*(?:-|~|\u2013|\u2014|\u81f3|\u5230)\s*\d{1,4}\b/g,
  /\u9801(?:\u78bc|\u6578)?\s*[:\uff1a]?\s*\d{1,4}(?:\s*(?:-|~|\u2013|\u2014|\u81f3|\u5230)\s*\d{1,4})?/g,
  /\u7b2c\s*\d{1,4}(?:\s*(?:-|~|\u2013|\u2014|\u81f3|\u5230)\s*\d{1,4})?\s*\u9801/g,
];

export function detectPageHints(text: string): string[] {
  const matches: Array<{ end: number; index: number; value: string }> = [];

  for (const pattern of PAGE_HINT_PATTERNS) {
    pattern.lastIndex = 0;
    for (const match of text.matchAll(pattern)) {
      const index = match.index ?? Number.MAX_SAFE_INTEGER;
      matches.push({
        end: index + match[0].length,
        index,
        value: match[0].trim(),
      });
    }
  }

  const seen = new Set<string>();
  const acceptedRanges: Array<{ end: number; index: number }> = [];
  return matches
    .sort((a, b) => a.index - b.index || b.end - b.index - (a.end - a.index))
    .filter((match) => {
      const overlapsAccepted = acceptedRanges.some(
        (range) => match.index < range.end && match.end > range.index
      );
      if (overlapsAccepted || seen.has(match.value)) return false;

      seen.add(match.value);
      acceptedRanges.push({ end: match.end, index: match.index });
      return true;
    })
    .map((match) => match.value);
}
