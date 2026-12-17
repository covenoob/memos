import { useState } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";
import { loadLocale } from "@/utils/i18n";
import { getInitialTheme, loadTheme, type Theme } from "@/utils/theme";
import { LocalePickerButton } from "./LocalePicker";
import ThemeSelect from "./ThemeSelect";

interface Props {
  className?: string;
}

/** The auth card's bottom row: the visitor's language and theme, saved on this device until they sign in. */
const AuthFooter = ({ className }: Props) => {
  const { i18n } = useTranslation();
  const [theme, setTheme] = useState<Theme>(getInitialTheme());

  const handleThemeChange = (next: string) => {
    loadTheme(next);
    setTheme(next as Theme);
  };

  return (
    <div className={cn("flex min-h-10 items-center justify-between gap-2 py-2", className)}>
      {/* A ghost button's fill only shows on hover, so its icon, not its edge, lines up with the content. */}
      <div className="-ms-1.5">
        <LocalePickerButton value={i18n.language as Locale} onChange={loadLocale} />
      </div>
      <ThemeSelect compact value={theme} onValueChange={handleThemeChange} />
    </div>
  );
};

export default AuthFooter;
