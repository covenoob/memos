import { extractMemoIdFromName } from "@/lib/resource-names";
import type { Memo } from "@/types/proto/api/memo_service_pb";

const INVALID_FILENAME_CHARS = /[\\/:*?"<>|]/g;
const MAX_TITLE_LENGTH = 60;

const sanitizeFilename = (name: string): string => name.replace(INVALID_FILENAME_CHARS, "_").trim();

const extractTitleFromContent = (content: string): string | undefined => {
  for (const rawLine of content.split(/\r?\n/)) {
    const cleaned = rawLine
      .trim()
      .replace(/^#{1,6}\s+/, "")
      .replace(/^>\s+/, "")
      .replace(/^[-*+]\s+(?:\[[ xX]\]\s+)?/, "")
      .replace(/^\d+\.\s+/, "")
      .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
      .replace(/[`*_~]/g, "")
      .trim();
    if (cleaned) {
      return cleaned.slice(0, MAX_TITLE_LENGTH).trim();
    }
  }
  return undefined;
};

/** Derives a safe export title from the memo's filename, property title, first content line, or UID. */
export const getMemoExportTitle = (memo: Memo): string => {
  const fromFilename = memo.filename?.trim().replace(/\.md$/i, "");
  if (fromFilename) {
    const safe = sanitizeFilename(fromFilename);
    if (safe) return safe;
  }

  const fromProperty = memo.property?.title?.trim();
  if (fromProperty) {
    const safe = sanitizeFilename(fromProperty);
    if (safe) return safe;
  }

  const fromContent = extractTitleFromContent(memo.content);
  if (fromContent) {
    const safe = sanitizeFilename(fromContent);
    if (safe) return safe;
  }

  return extractMemoIdFromName(memo.name) || "memo";
};

/** Downloads a single memo's content as a Markdown file on the client. */
export const exportMemoAsMarkdown = (memo: Memo): void => {
  const blob = new Blob([memo.content], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${getMemoExportTitle(memo)}.md`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

/** Opens the browser print dialog scoped to a single memo card so the user can save it as PDF. */
export const exportMemoAsPdf = (memo: Memo): void => {
  const target = document.querySelector<HTMLElement>(`[data-memo-name="${CSS.escape(memo.name)}"]`);
  const previousTitle = document.title;
  document.title = getMemoExportTitle(memo);

  if (!target) {
    window.print();
    document.title = previousTitle;
    return;
  }

  const root = document.documentElement;
  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    root.classList.remove("memo-printing-single");
    target.removeAttribute("data-memo-print-target");
    document.title = previousTitle;
    window.removeEventListener("afterprint", cleanup);
  };

  root.classList.add("memo-printing-single");
  target.setAttribute("data-memo-print-target", "true");
  window.addEventListener("afterprint", cleanup, { once: true });

  window.print();
  // Fallback in case a browser fires print synchronously without an afterprint event.
  window.setTimeout(cleanup, 1000);
};
