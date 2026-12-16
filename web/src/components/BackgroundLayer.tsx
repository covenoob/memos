import { useEffect, useState } from "react";
import { getBackgroundLayerStyle, hasActiveBackground, useBackgroundPreferences } from "@/lib/background-preferences";

function useIsDarkTheme(): boolean {
  const [isDark, setIsDark] = useState(() => (typeof document !== "undefined" ? document.documentElement.dataset.theme === "dark" : false));

  useEffect(() => {
    const root = document.documentElement;
    const sync = () => setIsDark(root.dataset.theme === "dark");
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    return () => observer.disconnect();
  }, []);

  return isDark;
}

/** Fixed full-viewport decorative background layer controlled by user background preferences. */
export function BackgroundLayer() {
  const prefs = useBackgroundPreferences();
  const isDark = useIsDarkTheme();

  if (!hasActiveBackground(prefs)) return null;
  const style = getBackgroundLayerStyle(prefs, isDark);

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-mu-canvas">
      <div className="h-full w-full transition-[opacity,filter] duration-200" style={style} />
    </div>
  );
}
