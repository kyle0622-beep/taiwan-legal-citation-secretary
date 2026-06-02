import type { TodayParts } from "./types";

const TAIPEI_TIME_ZONE = "Asia/Taipei";
const TAIPEI_DATE_FORMATTER = new Intl.DateTimeFormat("en-US", {
  day: "2-digit",
  month: "2-digit",
  timeZone: TAIPEI_TIME_ZONE,
  year: "numeric",
});

function getRequiredDatePart(
  parts: Intl.DateTimeFormatPart[],
  type: Intl.DateTimeFormatPartTypes
): string {
  const value = parts.find((part) => part.type === type)?.value;
  if (!value) {
    throw new Error(`Missing ${type} date part.`);
  }
  return value;
}

export function getTodayParts(date = new Date()): TodayParts {
  const parts = TAIPEI_DATE_FORMATTER.formatToParts(date);
  const year = getRequiredDatePart(parts, "year");
  const month = getRequiredDatePart(parts, "month");
  const day = getRequiredDatePart(parts, "day");

  return {
    zh: `${year}\u5e74${Number(month)}\u6708${Number(day)}\u65e5`,
    en: `${month}/${day}/${year}`,
  };
}
