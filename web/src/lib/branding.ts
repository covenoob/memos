import { useSyncExternalStore } from "react";
import type { Translations } from "@/utils/i18n";

export const DEFAULT_FAVICON = "/favicon.svg?v=bird-blue";
export const CUSTOM_FAVICON_KEY = "memos-custom-favicon";
export const MAX_FAVICON_FILE_BYTES = 256 * 1024;

export interface PresetFavicon {
  id: string;
  labelKey: Translations;
  url: string;
}

const svgDataUrl = (svg: string) => `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;

export const PRESET_FAVICONS: readonly PresetFavicon[] = [
  {
    id: "default",
    labelKey: "setting.preference.favicon-preset-default",
    url: DEFAULT_FAVICON,
  },
  {
    id: "notebook",
    labelKey: "setting.preference.favicon-preset-notebook",
    url: svgDataUrl(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#0f766e"/><path d="M22 18h20a4 4 0 0 1 4 4v20a4 4 0 0 1-4 4H22a4 4 0 0 1-4-4V22a4 4 0 0 1 4-4zm4 10h12m-12 8h12m-12 8h8" stroke="#fff" stroke-width="4" stroke-linecap="round" fill="none"/></svg>',
    ),
  },
  {
    id: "amber",
    labelKey: "setting.preference.favicon-preset-amber",
    url: svgDataUrl(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#d97706"/><circle cx="32" cy="32" r="12" fill="none" stroke="#fff" stroke-width="4.5"/><circle cx="32" cy="32" r="4" fill="#fff"/></svg>',
    ),
  },
  {
    id: "indigo",
    labelKey: "setting.preference.favicon-preset-indigo",
    url: svgDataUrl(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#4f46e5"/><path d="M32 16l4.5 11.5L48 32l-11.5 4.5L32 48l-4.5-11.5L16 32l11.5-4.5z" fill="#fff"/></svg>',
    ),
  },
  {
    id: "ink",
    labelKey: "setting.preference.favicon-preset-ink",
    url: svgDataUrl(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#18181b"/><path d="M20 42L42 20m0 0H26m16 0v16" stroke="#fff" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>',
    ),
  },
];

// Earlier versions persisted /logo.webp when restoring the default profile.
// Treat built-in URLs as defaults so those instances also get the themeable SVG.
export const getCustomLogoUrl = (logoUrl?: string): string | undefined =>
  !logoUrl || logoUrl === "/logo.webp" || logoUrl === "/logo.svg" ? undefined : logoUrl;

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

export const getCustomFavicon = (): string => {
  try {
    return localStorage.getItem(CUSTOM_FAVICON_KEY) ?? "";
  } catch {
    return "";
  }
};

export const setCustomFavicon = (url: string): void => {
  const trimmed = url.trim();
  try {
    if (!trimmed) {
      localStorage.removeItem(CUSTOM_FAVICON_KEY);
    } else {
      localStorage.setItem(CUSTOM_FAVICON_KEY, trimmed);
    }
  } catch {
    // Ignore storage quota errors cleanly.
  }
  notify();
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const useCustomFavicon = (): string => useSyncExternalStore(subscribe, getCustomFavicon, () => "");

/** Reads an uploaded icon file into a data URL, rejecting files larger than MAX_FAVICON_FILE_BYTES. */
export const readFaviconFileAsDataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    if (file.size > MAX_FAVICON_FILE_BYTES) {
      reject(new Error("FAVICON_TOO_LARGE"));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("FAVICON_READ_FAILED"));
      }
    };
    reader.onerror = () => reject(new Error("FAVICON_READ_FAILED"));
    reader.readAsDataURL(file);
  });
