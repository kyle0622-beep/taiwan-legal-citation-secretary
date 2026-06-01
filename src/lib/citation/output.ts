export function extractCitationOnly(fullOutput: string): string {
  const match = fullOutput.match(/【註解】\s*([\s\S]*?)(?=【參考資料資訊】|$)/);
  return match ? match[1].trim() : fullOutput.trim();
}
