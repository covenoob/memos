import { type CSSProperties, useSyncExternalStore } from "react";
import type { Translations } from "@/utils/i18n";

export type BuiltinBackgroundId = "warm-paper" | "mist-blue" | "sage-breeze" | "lavender-dusk" | "dot-grid" | "aurora-mesh";
export type BackgroundPresetId = "none" | BuiltinBackgroundId | "custom";

export interface BackgroundPreferences {
  preset: BackgroundPresetId;
  customImageUrl: string;
  /** Blur radius in pixels (0–24). */
  blur: number;
  /** Background opacity percentage (10–100). */
  opacity: number;
}

export const BACKGROUND_PREFERENCES_KEY = "memos-background-preferences";
export const MAX_BACKGROUND_DATA_URL_LENGTH = 2_500_000;

export const DEFAULT_BACKGROUND_PREFERENCES: BackgroundPreferences = {
  preset: "none",
  customImageUrl: "",
  blur: 0,
  opacity: 85,
};

export interface BuiltinBackgroundPreset {
  id: BuiltinBackgroundId;
  labelKey: Translations;
  lightStyle: CSSProperties;
  darkStyle: CSSProperties;
}

export const BUILTIN_BACKGROUNDS: readonly BuiltinBackgroundPreset[] = [
  {
    id: "warm-paper",
    labelKey: "setting.preference.bg-preset-warm-paper",
    lightStyle: {
      backgroundImage:
        "radial-gradient(at 15% 15%, #fef3c7 0%, transparent 55%), radial-gradient(at 85% 20%, #fde68a44 0%, transparent 50%), radial-gradient(at 50% 85%, #ffedd5 0%, transparent 60%), linear-gradient(135deg, #faf8f4 0%, #f5efe6 100%)",
    },
    darkStyle: {
      backgroundImage:
        "radial-gradient(at 15% 15%, #451a0355 0%, transparent 55%), radial-gradient(at 85% 25%, #78350f33 0%, transparent 50%), linear-gradient(135deg, #141210 0%, #1c1917 100%)",
    },
  },
  {
    id: "mist-blue",
    labelKey: "setting.preference.bg-preset-mist-blue",
    lightStyle: {
      backgroundImage:
        "radial-gradient(at 20% 20%, #dbeafe 0%, transparent 55%), radial-gradient(at 80% 75%, #e0f2fe 0%, transparent 55%), linear-gradient(160deg, #f8fafc 0%, #eff6ff 100%)",
    },
    darkStyle: {
      backgroundImage:
        "radial-gradient(at 20% 20%, #1e3a8a55 0%, transparent 55%), radial-gradient(at 80% 75%, #0c4a6e44 0%, transparent 55%), linear-gradient(160deg, #0f172a 0%, #111827 100%)",
    },
  },
  {
    id: "sage-breeze",
    labelKey: "setting.preference.bg-preset-sage-breeze",
    lightStyle: {
      backgroundImage:
        "radial-gradient(at 18% 80%, #d1fae5 0%, transparent 55%), radial-gradient(at 82% 18%, #ccfbf1 0%, transparent 55%), linear-gradient(145deg, #f6faf7 0%, #ecfdf5 100%)",
    },
    darkStyle: {
      backgroundImage:
        "radial-gradient(at 18% 80%, #064e3b55 0%, transparent 55%), radial-gradient(at 82% 18%, #134e4a44 0%, transparent 55%), linear-gradient(145deg, #0c1512 0%, #111b18 100%)",
    },
  },
  {
    id: "lavender-dusk",
    labelKey: "setting.preference.bg-preset-lavender-dusk",
    lightStyle: {
      backgroundImage:
        "radial-gradient(at 20% 25%, #ede9fe 0%, transparent 55%), radial-gradient(at 85% 75%, #fce7f3 0%, transparent 55%), linear-gradient(135deg, #faf8ff 0%, #f5f3ff 100%)",
    },
    darkStyle: {
      backgroundImage:
        "radial-gradient(at 20% 25%, #4c1d9555 0%, transparent 55%), radial-gradient(at 85% 75%, #83184344 0%, transparent 55%), linear-gradient(135deg, #13111c 0%, #1b1626 100%)",
    },
  },
  {
    id: "dot-grid",
    labelKey: "setting.preference.bg-preset-dot-grid",
    lightStyle: {
      backgroundColor: "#faf9f5",
      backgroundImage: "radial-gradient(rgb(0 0 0 / 10%) 1px, transparent 1px)",
      backgroundSize: "20px 20px",
    },
    darkStyle: {
      backgroundColor: "#111111",
      backgroundImage: "radial-gradient(rgb(255 255 255 / 12%) 1px, transparent 1px)",
      backgroundSize: "20px 20px",
    },
  },
  {
    id: "aurora-mesh",
    labelKey: "setting.preference.bg-preset-aurora-mesh",
    lightStyle: {
      backgroundImage:
        "radial-gradient(at 10% 20%, #bae6fd88 0%, transparent 48%), radial-gradient(at 85% 15%, #ddd6fe88 0%, transparent 45%), radial-gradient(at 75% 85%, #bbf7d088 0%, transparent 50%), radial-gradient(at 20% 85%, #fde68a66 0%, transparent 45%), linear-gradient(180deg, #f8fafc 0%, #f4f4f5 100%)",
    },
    darkStyle: {
      backgroundImage:
        "radial-gradient(at 10% 20%, #0369a144 0%, transparent 48%), radial-gradient(at 85% 15%, #5b21b644 0%, transparent 45%), radial-gradient(at 75% 85%, #04785744 0%, transparent 50%), radial-gradient(at 20% 85%, #b4530933 0%, transparent 45%), linear-gradient(180deg, #0f1115 0%, #141418 100%)",
    },
  },
];

const VALID_PRESETS = new Set<BackgroundPresetId>(["none", "custom", ...BUILTIN_BACKGROUNDS.map((b) => b.id)]);

const clamp = (value: unknown, min: number, max: number, fallback: number): number => {
  if (typeof value !== "number" || Number.isNaN(value)) return fallback;
  return Math.min(max, Math.max(min, value));
};

const parse = (raw: string | null): BackgroundPreferences => {
  if (raw === null) return DEFAULT_BACKGROUND_PREFERENCES;
  try {
    const data = JSON.parse(raw) as Partial<BackgroundPreferences>;
    const preset =
      typeof data.preset === "string" && VALID_PRESETS.has(data.preset as BackgroundPresetId)
        ? (data.preset as BackgroundPresetId)
        : DEFAULT_BACKGROUND_PREFERENCES.preset;
    return {
      preset,
      customImageUrl: typeof data.customImageUrl === "string" ? data.customImageUrl : "",
      blur: clamp(data.blur, 0, 24, DEFAULT_BACKGROUND_PREFERENCES.blur),
      opacity: clamp(data.opacity, 10, 100, DEFAULT_BACKGROUND_PREFERENCES.opacity),
    };
  } catch {
    return DEFAULT_BACKGROUND_PREFERENCES;
  }
};

let lastRaw: string | null = null;
let snapshot = DEFAULT_BACKGROUND_PREFERENCES;

export const getBackgroundPreferences = (): BackgroundPreferences => {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(BACKGROUND_PREFERENCES_KEY);
  } catch {
    raw = null;
  }
  if (raw !== lastRaw) {
    lastRaw = raw;
    snapshot = parse(raw);
  }
  return snapshot;
};

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const updateBackgroundPreferences = (patch: Partial<BackgroundPreferences>): BackgroundPreferences => {
  const merged = { ...getBackgroundPreferences(), ...patch };
  const next: BackgroundPreferences = {
    ...merged,
    blur: clamp(merged.blur, 0, 24, DEFAULT_BACKGROUND_PREFERENCES.blur),
    opacity: clamp(merged.opacity, 10, 100, DEFAULT_BACKGROUND_PREFERENCES.opacity),
  };
  try {
    localStorage.setItem(BACKGROUND_PREFERENCES_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors cleanly.
  }
  notify();
  return next;
};

export const useBackgroundPreferences = (): BackgroundPreferences =>
  useSyncExternalStore(subscribe, getBackgroundPreferences, () => DEFAULT_BACKGROUND_PREFERENCES);

export const hasActiveBackground = (prefs: BackgroundPreferences): boolean =>
  prefs.preset !== "none" && (prefs.preset !== "custom" || Boolean(prefs.customImageUrl.trim()));

export const getBackgroundLayerStyle = (prefs: BackgroundPreferences, isDark: boolean): CSSProperties | undefined => {
  if (!hasActiveBackground(prefs)) return undefined;

  let baseStyle: CSSProperties = {};
  if (prefs.preset === "custom") {
    baseStyle = {
      backgroundImage: `url("${prefs.customImageUrl.replaceAll('"', '\\"')}")`,
      backgroundSize: "cover",
      backgroundPosition: "center",
      backgroundRepeat: "no-repeat",
    };
  } else {
    const preset = BUILTIN_BACKGROUNDS.find((item) => item.id === prefs.preset);
    if (preset) {
      baseStyle = isDark ? preset.darkStyle : preset.lightStyle;
    }
  }

  return {
    ...baseStyle,
    opacity: prefs.opacity / 100,
    filter: prefs.blur > 0 ? `blur(${prefs.blur}px)` : undefined,
    transform: prefs.blur > 0 ? "scale(1.06)" : undefined,
  };
};

/** Resizes/compresses an uploaded background image so it fits cleanly in localStorage. */
export const readBackgroundImageAsDataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("BG_READ_FAILED"));
    reader.onload = () => {
      const rawUrl = typeof reader.result === "string" ? reader.result : "";
      if (!rawUrl) {
        reject(new Error("BG_READ_FAILED"));
        return;
      }
      if (file.type === "image/svg+xml" || rawUrl.length <= 400_000) {
        if (rawUrl.length > MAX_BACKGROUND_DATA_URL_LENGTH) {
          reject(new Error("BG_TOO_LARGE"));
          return;
        }
        resolve(rawUrl);
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error("BG_READ_FAILED"));
      img.onload = () => {
        const maxDimension = 1920;
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("BG_READ_FAILED"));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL("image/jpeg", 0.82);
        if (compressed.length > MAX_BACKGROUND_DATA_URL_LENGTH) {
          reject(new Error("BG_TOO_LARGE"));
          return;
        }
        resolve(compressed);
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
