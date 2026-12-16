import { Button, Input, Tooltip } from "@usememos/ui";
import { RotateCcwIcon, UploadIcon } from "lucide-react";
import { useRef } from "react";
import { DEFAULT_FAVICON, getCustomLogoUrl, PRESET_FAVICONS, readFaviconFileAsDataUrl } from "@/lib/branding";
import { showErrorToast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { useTranslate } from "@/utils/i18n";

interface FaviconPickerProps {
  value: string;
  onChange: (value: string) => void;
  inputId?: string;
}

/** Shared picker for customizing the site favicon via URL, upload, or built-in presets. */
export function FaviconPicker({ value, onChange, inputId = "icon-url" }: FaviconPickerProps) {
  const t = useTranslate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const resolvedPreview = getCustomLogoUrl(value) || DEFAULT_FAVICON;

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const dataUrl = await readFaviconFileAsDataUrl(file);
      onChange(dataUrl);
    } catch (error) {
      const message =
        error instanceof Error && error.message === "FAVICON_TOO_LARGE"
          ? t("setting.preference.favicon-too-large")
          : t("setting.preference.favicon-read-failed");
      showErrorToast(message);
    }
  };

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center gap-2">
        <div className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-mu-md border border-mu-line bg-mu-well">
          <img src={resolvedPreview} alt="" className="size-5 object-contain" />
        </div>
        <Input
          id={inputId}
          type="text"
          value={value}
          placeholder={DEFAULT_FAVICON}
          onChange={(e) => onChange(e.target.value)}
          className="min-w-0 flex-1"
        />
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/svg+xml,image/webp,image/x-icon"
          className="hidden"
          onChange={handleFileChange}
        />
        <Button type="button" variant="neutral" icon={<UploadIcon />} onClick={() => fileInputRef.current?.click()}>
          {t("common.upload")}
        </Button>
        {value && (
          <Tooltip.Root>
            <Tooltip.Trigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  aria-label={t("common.restore")}
                  icon={<RotateCcwIcon />}
                  onClick={() => onChange("")}
                />
              }
            />
            <Tooltip.Popup>{t("common.restore")}</Tooltip.Popup>
          </Tooltip.Root>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {PRESET_FAVICONS.map((preset) => {
          const isDefault = preset.id === "default";
          const isSelected = isDefault ? !getCustomLogoUrl(value) : value === preset.url;
          return (
            <Tooltip.Root key={preset.id}>
              <Tooltip.Trigger
                render={
                  <button
                    type="button"
                    aria-label={t(preset.labelKey)}
                    aria-pressed={isSelected}
                    onClick={() => onChange(isDefault ? "" : preset.url)}
                    className={cn(
                      "mu-focus flex size-7 items-center justify-center rounded-mu-md border transition-colors",
                      isSelected ? "border-mu-primary bg-mu-well" : "border-mu-line bg-mu-surface hover:bg-mu-well/60",
                    )}
                  >
                    <img src={preset.url} alt="" className="size-4 object-contain" />
                  </button>
                }
              />
              <Tooltip.Popup>{t(preset.labelKey)}</Tooltip.Popup>
            </Tooltip.Root>
          );
        })}
      </div>
    </div>
  );
}
