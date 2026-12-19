import { useEffect, useState } from "react";
import { type ChineseHoliday, fetchChineseHolidays } from "@/lib/chinese-calendar";

const EMPTY_HOLIDAYS: ReadonlyMap<string, ChineseHoliday> = new Map();
const holidayCache = new Map<number, ReadonlyMap<string, ChineseHoliday>>();
const inflightRequests = new Map<number, Promise<ReadonlyMap<string, ChineseHoliday>>>();

const loadHolidaysForYear = (year: number): Promise<ReadonlyMap<string, ChineseHoliday>> => {
  const cached = holidayCache.get(year);
  if (cached) return Promise.resolve(cached);

  const existing = inflightRequests.get(year);
  if (existing) return existing;

  const request = fetchChineseHolidays(year).then((map) => {
    inflightRequests.delete(year);
    if (map.size > 0) {
      holidayCache.set(year, map);
    }
    return map;
  });
  inflightRequests.set(year, request);
  return request;
};

/** Loads and caches Chinese statutory holidays for the given year via the external holiday-cn API. */
export const useChineseHolidays = (year: number): ReadonlyMap<string, ChineseHoliday> => {
  const [holidays, setHolidays] = useState<ReadonlyMap<string, ChineseHoliday>>(() => holidayCache.get(year) ?? EMPTY_HOLIDAYS);

  useEffect(() => {
    const cached = holidayCache.get(year);
    if (cached) {
      setHolidays(cached);
      return;
    }

    let cancelled = false;
    setHolidays(EMPTY_HOLIDAYS);
    void loadHolidaysForYear(year).then((map) => {
      if (!cancelled) {
        setHolidays(map);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [year]);

  return holidays;
};
