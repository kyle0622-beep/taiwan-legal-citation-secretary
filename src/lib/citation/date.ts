import type { TodayParts } from "./types";

export function getTodayParts(date = new Date()): TodayParts {
  return {
    zh: `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`,
    en: `${String(date.getMonth() + 1).padStart(2, "0")}/${String(
      date.getDate()
    ).padStart(2, "0")}/${date.getFullYear()}`,
  };
}
