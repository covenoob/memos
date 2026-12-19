export interface ChineseHoliday {
  name: string;
  date: string;
  isOffDay: boolean;
}

interface HolidayCnResponse {
  year: number;
  days?: ChineseHoliday[];
}

const LUNAR_FORMATTER = new Intl.DateTimeFormat("zh-CN-u-ca-chinese", {
  month: "long",
  day: "numeric",
});

const LUNAR_DAY_TENS = ["初", "十", "廿", "三十"] as const;
const LUNAR_DAY_DIGITS = ["", "一", "二", "三", "四", "五", "六", "七", "八", "九", "十"] as const;

const formatLunarDayNumber = (day: number): string => {
  if (day <= 10) return `初${LUNAR_DAY_DIGITS[day]}`;
  if (day < 20) return `十${LUNAR_DAY_DIGITS[day - 10]}`;
  if (day === 20) return "二十";
  if (day < 30) return `廿${LUNAR_DAY_DIGITS[day - 20]}`;
  if (day === 30) return LUNAR_DAY_TENS[3];
  return String(day);
};

/** Converts an ISO `YYYY-MM-DD` date into a Chinese lunar month+day label (e.g. `正月初一`, `腊月廿五`). */
export const formatLunarDate = (dateStr: string): string => {
  const [yearStr, monthStr, dayStr] = dateStr.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  if (!year || !month || !day) return "";

  const date = new Date(year, month - 1, day);
  const raw = LUNAR_FORMATTER.format(date);
  const match = raw.match(/^(.*?)(\d+)日?$/);
  if (!match) return raw;

  const monthPart = match[1].replace(/^十二月$/, "腊月");
  const dayNumber = Number(match[2]);
  return `${monthPart}${formatLunarDayNumber(dayNumber)}`;
};

/**
 * Fetches Chinese statutory holidays and makeup workdays for a year from the public
 * holiday-cn CDN mirror (sourced from State Council announcements).
 */
export const fetchChineseHolidays = async (year: number): Promise<Map<string, ChineseHoliday>> => {
  const map = new Map<string, ChineseHoliday>();
  if (!Number.isFinite(year) || year < 2000 || year > 2100) return map;

  try {
    const response = await fetch(`https://cdn.jsdelivr.net/gh/NateScarlet/holiday-cn@master/${year}.json`);
    if (!response.ok) return map;
    const data = (await response.json()) as HolidayCnResponse;
    for (const item of data.days ?? []) {
      if (item.date && item.name) {
        map.set(item.date, item);
      }
    }
  } catch {
    // Gracefully degrade when offline or if the external API is unreachable.
  }
  return map;
};
