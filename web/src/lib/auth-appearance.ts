import { useEffect, useState } from "react";

const BING_WALLPAPER_CACHE_KEY = "memos-bing-wallpaper-cache";

export interface BingWallpaper {
  url: string;
  copyright: string;
  title: string;
}

const readCachedBingWallpaper = (): BingWallpaper | null => {
  try {
    const raw = sessionStorage.getItem(BING_WALLPAPER_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<BingWallpaper>;
    if (typeof parsed.url === "string" && parsed.url) {
      return {
        url: parsed.url,
        copyright: typeof parsed.copyright === "string" ? parsed.copyright : "",
        title: typeof parsed.title === "string" ? parsed.title : "",
      };
    }
    return null;
  } catch {
    return null;
  }
};

export const useBingWallpaper = (): BingWallpaper | null => {
  const [wallpaper, setWallpaper] = useState<BingWallpaper | null>(() => readCachedBingWallpaper());

  useEffect(() => {
    const cached = readCachedBingWallpaper();
    if (cached) {
      setWallpaper(cached);
      return;
    }
    let cancelled = false;
    fetch("/api/v1/bing-wallpaper")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: Partial<BingWallpaper> | null) => {
        if (cancelled || !data || typeof data.url !== "string" || !data.url) return;
        const next: BingWallpaper = {
          url: data.url,
          copyright: typeof data.copyright === "string" ? data.copyright : "",
          title: typeof data.title === "string" ? data.title : "",
        };
        try {
          sessionStorage.setItem(BING_WALLPAPER_CACHE_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage errors cleanly.
        }
        setWallpaper(next);
      })
      .catch(() => {
        // Silently fall back to dark canvas when offline or unreachable.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return wallpaper;
};
