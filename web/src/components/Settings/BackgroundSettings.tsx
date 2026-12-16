import { Button, Input } from "@usememos/ui";
import { BanIcon, ImagePlusIcon, RotateCcwIcon } from "lucide-react";
import { useRef } from "react";
import {
  BUILTIN_BACKGROUNDS,
  DEFAULT_BACKGROUND_PREFERENCES,
  hasActiveBackground,
  readBackgroundImageAsDataUrl,
  updateBackgroundPreferences,
  useBackgroundPreferences,
} from "@/lib/background-preferences";
import { showErrorToast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { useTranslate } from "@/utils/i18n";

export function BackgroundSettings() {
  const t = useTranslate();
  const prefs = useBackgroundPreferences();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const isActive = hasActiveBackground(prefs);

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const dataUrl = await readBackgroundImageAsDataUrl(file);
      updateBackgroundPreferences({ preset: "custom", customImageUrl: dataUrl });
    } catch (error) {
      const message =
        error instanceof Error && error.message === "BG_TOO_LARGE"
          ? t("setting.preference.background-too-large")
          : t("setting.preference.background-read-failed");
      showErrorToast(message);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <button
          type="button"
          aria-pressed={prefs.preset === "none"}
          onClick={() => updateBackgroundPreferences({ preset: "none" })}
          className={cn(
            "mu-focus flex flex-col items-center gap-1.5 rounded-mu-lg border p-2 text-center transition-colors",
            prefs.preset === "none" ? "border-mu-primary bg-mu-well" : "border-mu-line bg-mu-surface hover:bg-mu-well/50",
          )}
        >
          <div className="flex h-10 w-full items-center justify-center rounded-mu-md border border-mu-line/60 bg-mu-canvas text-mu-text-secondary">
            <BanIcon className="mu-icon-sm" />
          </div>
          <span className="mu-caption text-mu-text">{t("setting.preference.bg-preset-none")}</span>
        </button>

        {BUILTIN_BACKGROUNDS.map((preset) => {
          const selected = prefs.preset === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              aria-pressed={selected}
              onClick={() => updateBackgroundPreferences({ preset: preset.id })}
              className={cn(
                "mu-focus flex flex-col items-center gap-1.5 rounded-mu-lg border p-2 text-center transition-colors",
                selected ? "border-mu-primary bg-mu-well" : "border-mu-line bg-mu-surface hover:bg-mu-well/50",
              )}
            >
              <div className="h-10 w-full rounded-mu-md border border-mu-line/60" style={preset.lightStyle} />
              <span className="mu-caption truncate w-full text-mu-text">{t(preset.labelKey)}</span>
            </button>
          );
        })}

        <button
          type="button"
          aria-pressed={prefs.preset === "custom"}
          onClick={() => updateBackgroundPreferences({ preset: "custom" })}
          className={cn(
            "mu-focus flex flex-col items-center gap-1.5 rounded-mu-lg border p-2 text-center transition-colors",
            prefs.preset === "custom" ? "border-mu-primary bg-mu-well" : "border-mu-line bg-mu-surface hover:bg-mu-well/50",
          )}
        >
          <div
            className="flex h-10 w-full items-center justify-center rounded-mu-md border border-mu-line/60 bg-mu-well text-mu-text-secondary bg-cover bg-center"
            style={prefs.customImageUrl ? { backgroundImage: `url("${prefs.customImageUrl.replaceAll('"', '\\"')}")` } : undefined}
          >
            {!prefs.customImageUrl && <ImagePlusIcon className="mu-icon-sm" />}
          </div>
          <span className="mu-caption text-mu-text">{t("setting.preference.bg-preset-custom")}</span>
        </button>
      </div>

      {prefs.preset === "custom" && (
        <div className="flex items-center gap-2">
          <Input
            type="text"
            value={prefs.customImageUrl}
            placeholder="https://example.com/wallpaper.jpg"
            onChange={(e) => updateBackgroundPreferences({ customImageUrl: e.target.value })}
            className="min-w-0 flex-1"
          />
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/svg+xml"
            className="hidden"
            onChange={handleFileChange}
          />
          <Button type="button" variant="neutral" onClick={() => fileInputRef.current?.click()}>
            {t("common.upload")}
          </Button>
        </div>
      )}

      {isActive && (
        <div className="flex flex-col gap-2.5 rounded-mu-lg border border-mu-line/70 bg-mu-well/40 p-3">
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="bg-blur-range" className="mu-caption text-mu-text">
              {t("setting.preference.bg-blur")}
            </label>
            <div className="flex items-center gap-2.5">
              <input
                id="bg-blur-range"
                type="range"
                min={0}
                max={24}
                step={1}
                value={prefs.blur}
                onChange={(e) => updateBackgroundPreferences({ blur: Number(e.target.value) })}
                className="w-32 accent-mu-primary sm:w-44"
              />
              <span className="w-10 text-end mu-caption tabular-nums text-mu-text-secondary">{prefs.blur}px</span>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <label htmlFor="bg-opacity-range" className="mu-caption text-mu-text">
              {t("setting.preference.bg-opacity")}
            </label>
            <div className="flex items-center gap-2.5">
              <input
                id="bg-opacity-range"
                type="range"
                min={10}
                max={100}
                step={5}
                value={prefs.opacity}
                onChange={(e) => updateBackgroundPreferences({ opacity: Number(e.target.value) })}
                className="w-32 accent-mu-primary sm:w-44"
              />
              <span className="w-10 text-end mu-caption tabular-nums text-mu-text-secondary">{prefs.opacity}%</span>
            </div>
          </div>

          <div className="flex justify-end">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              icon={<RotateCcwIcon />}
              onClick={() => updateBackgroundPreferences(DEFAULT_BACKGROUND_PREFERENCES)}
            >
              {t("common.restore")}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
