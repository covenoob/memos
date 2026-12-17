import { Skeleton } from "@usememos/ui";
import { ArrowLeftIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { useInstance } from "@/contexts/InstanceContext";
import { useBingWallpaper } from "@/lib/auth-appearance";
import { cn } from "@/lib/utils";
import { ROUTES } from "@/router/routes";
import { useTranslate } from "@/utils/i18n";
import AuthFooter from "./AuthFooter";

interface Props {
  title?: string;
  description?: string;
  children: React.ReactNode;
}

// "Don't have an account yet? Sign up" style prompt for hopping between auth pages.
export const AuthLinkPrompt = ({ prompt, to, label }: { prompt: string; to: string; label: string }) => (
  <p className="mt-5 text-center mu-caption text-mu-text-secondary">
    {prompt}{" "}
    <Link to={to} className="text-mu-accent hover:underline" viewTransition>
      {label}
    </Link>
  </p>
);

// The way back from a page reached off the sign-in path, such as administrator sign-in or a failed SSO return.
export const AuthBackLink = ({ to = ROUTES.AUTH }: { to?: string }) => {
  const t = useTranslate();
  return (
    <p className="mt-5 text-center mu-caption">
      <Link to={to} className="inline-flex items-center gap-1 text-mu-accent hover:underline" viewTransition>
        <ArrowLeftIcon className="mu-icon-sm rtl:rotate-180" />
        {t("auth.back-to-sign-in")}
      </Link>
    </p>
  );
};

export const AuthOptionsLoading = () => <Skeleton height={32} />;

/**
 * Every auth page: editorial split-screen layout with Bing's daily wallpaper on
 * the left showcase panel and a clean form surface on the right.
 */
const AuthPageLayout = ({ title, description, children }: Props) => {
  const { i18n } = useTranslation();
  const { generalSetting } = useInstance();
  const instanceTitle = generalSetting.customProfile?.title?.trim() || "Memos";
  const bingWallpaper = useBingWallpaper();
  const isZh = (i18n?.language ?? "").toLowerCase().startsWith("zh");
  const shortTagline = isZh ? "记录此刻，留住灵感。" : "Capture thoughts, effortlessly.";

  return (
    <div className="flex min-h-svh w-full flex-col bg-mu-surface md:grid md:grid-cols-[58%_42%] lg:grid-cols-[1fr_460px]">
      {/* Left showcase panel with Bing daily wallpaper */}
      <aside
        aria-hidden="true"
        className="relative hidden overflow-hidden bg-[#0b101b] p-10 text-white md:flex md:flex-col md:justify-between"
      >
        {bingWallpaper?.url && (
          <div
            className="pointer-events-none absolute inset-0 bg-cover bg-center transition-opacity duration-500"
            style={{ backgroundImage: `url("${bingWallpaper.url}")` }}
          />
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/35 via-black/15 to-black/55" />

        <div className="relative flex items-center gap-2.5">
          <span className="h-4 w-0.5 rounded-full bg-white/85" />
          <span className="mu-label font-medium tracking-widest uppercase text-white/95 drop-shadow-sm">{instanceTitle}</span>
        </div>

        <div className="relative flex items-end justify-between gap-4">
          <p className="max-w-xs mu-heading font-normal tracking-tight text-white/90 drop-shadow-sm">{shortTagline}</p>
          {bingWallpaper?.copyright && (
            <p className="max-w-[16rem] truncate mu-caption-xs text-white/75 drop-shadow-sm">{bingWallpaper.copyright}</p>
          )}
        </div>
      </aside>

      {/* Right compact form surface */}
      <main className="flex flex-1 flex-col justify-between bg-mu-surface px-6 py-8 sm:px-10">
        <div className="mx-auto flex w-full max-w-[22.5rem] flex-1 flex-col justify-center py-6">
          <div className="mb-3 flex items-center gap-2 md:hidden">
            <span aria-hidden="true" className="h-3.5 w-0.5 rounded-full bg-mu-accent" />
            <span className="mu-caption font-medium tracking-wider uppercase text-mu-text-secondary">{instanceTitle}</span>
          </div>
          {title && <h1 className="mu-heading font-semibold tracking-tight text-mu-text">{title}</h1>}
          {description && <p className="mt-1.5 mu-body text-mu-text-secondary">{description}</p>}
          <div className={cn("w-full", title ? "mt-7" : "mt-3")}>{children}</div>
        </div>
        <div className="mx-auto w-full max-w-[22.5rem]">
          <AuthFooter className="border-t border-mu-line/60 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-3" />
        </div>
      </main>
    </div>
  );
};

export default AuthPageLayout;
