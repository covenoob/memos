import { Button, Input, Popover, Separator, Tooltip } from "@usememos/ui";
import {
  BoldIcon,
  CodeIcon,
  Heading1Icon,
  Heading2Icon,
  Heading3Icon,
  ItalicIcon,
  LinkIcon,
  ListChecksIcon,
  ListIcon,
  ListOrderedIcon,
  type LucideIcon,
  MinusIcon,
  QuoteIcon,
  Redo2Icon,
  SquareCodeIcon,
  StrikethroughIcon,
  TableIcon,
  Undo2Icon,
  UnlinkIcon,
} from "lucide-react";
import { type RefObject, useState } from "react";
import { cn } from "@/lib/utils";
import { type Translations, useTranslate } from "@/utils/i18n";
import type { EditorController, MarkdownToolbarAction } from "../types/editorController";

interface MarkdownToolbarProps {
  editorRef: RefObject<EditorController | null>;
}

interface ToolbarItem {
  action: MarkdownToolbarAction;
  icon: LucideIcon;
  labelKey: Translations;
}

const HISTORY_ITEMS: readonly ToolbarItem[] = [
  { action: "undo", icon: Undo2Icon, labelKey: "editor.toolbar.undo" },
  { action: "redo", icon: Redo2Icon, labelKey: "editor.toolbar.redo" },
];

const HEADING_ITEMS: readonly ToolbarItem[] = [
  { action: "h1", icon: Heading1Icon, labelKey: "editor.toolbar.heading-1" },
  { action: "h2", icon: Heading2Icon, labelKey: "editor.toolbar.heading-2" },
  { action: "h3", icon: Heading3Icon, labelKey: "editor.toolbar.heading-3" },
];

const INLINE_ITEMS: readonly ToolbarItem[] = [
  { action: "bold", icon: BoldIcon, labelKey: "editor.toolbar.bold" },
  { action: "italic", icon: ItalicIcon, labelKey: "editor.toolbar.italic" },
  { action: "strike", icon: StrikethroughIcon, labelKey: "editor.toolbar.strikethrough" },
  { action: "code", icon: CodeIcon, labelKey: "editor.toolbar.inline-code" },
];

const BLOCK_ITEMS: readonly ToolbarItem[] = [
  { action: "quote", icon: QuoteIcon, labelKey: "editor.toolbar.quote" },
  { action: "bulletList", icon: ListIcon, labelKey: "editor.toolbar.bullet-list" },
  { action: "orderedList", icon: ListOrderedIcon, labelKey: "editor.toolbar.ordered-list" },
  { action: "taskList", icon: ListChecksIcon, labelKey: "editor.toolbar.task-list" },
  { action: "codeBlock", icon: SquareCodeIcon, labelKey: "editor.toolbar.code-block" },
  { action: "divider", icon: MinusIcon, labelKey: "editor.toolbar.divider" },
  { action: "table", icon: TableIcon, labelKey: "editor.toolbar.table" },
];

export function MarkdownToolbar({ editorRef }: MarkdownToolbarProps) {
  const t = useTranslate();
  const [, setTick] = useState(0);
  const [linkPopoverOpen, setLinkPopoverOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");

  const runAction = (action: MarkdownToolbarAction, payload?: { href?: string }) => {
    editorRef.current?.execMarkdownAction(action, payload);
    setTick((prev) => prev + 1);
  };

  const renderGroup = (items: readonly ToolbarItem[]) =>
    items.map(({ action, icon: Icon, labelKey }) => {
      const active = editorRef.current?.isMarkdownActionActive(action) ?? false;
      const label = t(labelKey);
      return (
        <Tooltip.Root key={action}>
          <Tooltip.Trigger
            render={
              <Button
                type="button"
                variant="ghost"
                aria-label={label}
                aria-pressed={active}
                icon={<Icon />}
                className={cn(active && "bg-mu-well text-mu-text")}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => runAction(action)}
              />
            }
          />
          <Tooltip.Popup>{label}</Tooltip.Popup>
        </Tooltip.Root>
      );
    });

  const isLinkActive = editorRef.current?.isMarkdownActionActive("link") ?? false;

  const handleApplyLink = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = linkUrl.trim();
    if (trimmed) {
      runAction("link", { href: trimmed });
    }
    setLinkUrl("");
    setLinkPopoverOpen(false);
  };

  return (
    <div
      role="toolbar"
      aria-label={t("editor.toolbar.label")}
      className="mu-compact flex w-full shrink-0 flex-wrap items-center gap-0.5 border-b border-mu-line/70 pb-2"
    >
      {renderGroup(HISTORY_ITEMS)}
      <Separator orientation="vertical" className="mx-1 h-4" />
      {renderGroup(HEADING_ITEMS)}
      <Separator orientation="vertical" className="mx-1 h-4" />
      {renderGroup(INLINE_ITEMS)}
      <Separator orientation="vertical" className="mx-1 h-4" />
      {renderGroup(BLOCK_ITEMS)}
      <Separator orientation="vertical" className="mx-1 h-4" />

      <Popover.Root open={linkPopoverOpen} onOpenChange={setLinkPopoverOpen}>
        <Tooltip.Root>
          <Tooltip.Trigger
            render={
              <Popover.Trigger
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    aria-label={t("editor.toolbar.link")}
                    aria-pressed={isLinkActive}
                    icon={<LinkIcon />}
                    className={cn(isLinkActive && "bg-mu-well text-mu-text")}
                    onMouseDown={(e) => e.preventDefault()}
                  />
                }
              />
            }
          />
          <Tooltip.Popup>{t("editor.toolbar.link")}</Tooltip.Popup>
        </Tooltip.Root>
        <Popover.Popup className="w-72 p-3">
          <form onSubmit={handleApplyLink} className="flex flex-col gap-2">
            <Input type="url" value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} placeholder="https://example.com" autoFocus />
            <div className="flex items-center justify-end gap-1.5">
              {isLinkActive && (
                <Button
                  type="button"
                  variant="ghost"
                  icon={<UnlinkIcon />}
                  onClick={() => {
                    runAction("unlink");
                    setLinkPopoverOpen(false);
                  }}
                >
                  {t("editor.toolbar.unlink")}
                </Button>
              )}
              <Button type="submit" variant="primary">
                {t("common.confirm")}
              </Button>
            </div>
          </form>
        </Popover.Popup>
      </Popover.Root>
    </div>
  );
}
