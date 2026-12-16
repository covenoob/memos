import { beforeEach, describe, expect, it } from "vitest";
import {
  BUILTIN_BACKGROUNDS,
  DEFAULT_BACKGROUND_PREFERENCES,
  getBackgroundLayerStyle,
  getBackgroundPreferences,
  hasActiveBackground,
  updateBackgroundPreferences,
} from "@/lib/background-preferences";
import { getCustomFavicon, PRESET_FAVICONS, setCustomFavicon } from "@/lib/branding";
import { getContentWidthClass } from "@/lib/device-preferences";

describe("personalization helpers", () => {
  beforeEach(() => localStorage.clear());

  it("resolves adaptive, narrow, and full content width classes", () => {
    expect(getContentWidthClass("adaptive", false)).toBe("max-w-4xl lg:max-w-5xl xl:max-w-6xl");
    expect(getContentWidthClass("narrow", false)).toBe("max-w-2xl");
    expect(getContentWidthClass("full", false)).toBe("max-w-none");
    expect(getContentWidthClass("narrow", true)).toBe("max-w-none");
  });

  it("provides 6 built-in minimalist backgrounds and clamps blur and opacity", () => {
    expect(BUILTIN_BACKGROUNDS).toHaveLength(6);
    expect(getBackgroundPreferences()).toEqual(DEFAULT_BACKGROUND_PREFERENCES);
    expect(hasActiveBackground(getBackgroundPreferences())).toBe(false);

    const updated = updateBackgroundPreferences({ preset: "mist-blue", blur: 40, opacity: 5 });
    expect(updated.preset).toBe("mist-blue");
    expect(updated.blur).toBe(24);
    expect(updated.opacity).toBe(10);
    expect(hasActiveBackground(updated)).toBe(true);

    const style = getBackgroundLayerStyle(updated, false);
    expect(style?.filter).toBe("blur(24px)");
    expect(style?.opacity).toBe(0.1);
  });

  it("persists and clears custom favicon", () => {
    expect(PRESET_FAVICONS.length).toBeGreaterThanOrEqual(4);
    expect(getCustomFavicon()).toBe("");
    setCustomFavicon("https://example.com/favicon.png");
    expect(getCustomFavicon()).toBe("https://example.com/favicon.png");
    setCustomFavicon("");
    expect(getCustomFavicon()).toBe("");
  });
});
