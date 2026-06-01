import { readFile } from "node:fs/promises";
import path from "node:path";
import type { TodayParts } from "./types";

export async function loadCitationRules(): Promise<string> {
  const rulePath = path.join(process.cwd(), "citation-rules", "tw-law-thesis.md");
  return readFile(rulePath, "utf8");
}

export function renderCitationRules(template: string, today: TodayParts): string {
  return template
    .replaceAll("{{todayZh}}", today.zh)
    .replaceAll("{{todayEn}}", today.en);
}
