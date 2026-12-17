import { Button, Dialog, Input, Menu, Tooltip } from "@usememos/ui";
import {
  ChevronDownIcon,
  ChevronRightIcon,
  FileTextIcon,
  FolderIcon,
  FolderOpenIcon,
  InboxIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useMemoFilterContext } from "@/contexts/MemoFilterContext";
import { useSpaceContext } from "@/contexts/SpaceContext";
import { useCreateFolder, useDeleteFolder, useFolderMemos, useFolders, useUpdateFolder } from "@/hooks/useFolderQueries";
import { handleError } from "@/lib/error";
import { showErrorToast, toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { ROUTES } from "@/router/routes";
import type { Folder } from "@/types/proto/api/folder_service_pb";
import { useTranslate } from "@/utils/i18n";
import { SIDEBAR_ROW_CLASSES, SidebarRowIconSlot, sidebarRowStateAttributes, sidebarRowStateClasses } from "./SidebarRow";
import SidebarSection from "./SidebarSection";

export const UNFILED_FOLDER_FILTER = "__unfiled__";

interface FoldersSectionProps {
  onSelect?: () => void;
}

function FolderFileList({ folderName, spaceName, onSelect }: { folderName: string; spaceName?: string; onSelect?: () => void }) {
  const { pathname } = useLocation();
  const { data: memos = [] } = useFolderMemos(folderName, spaceName);
  if (memos.length === 0) return null;

  return (
    <div className="ms-5 flex flex-col gap-0.5 border-s border-mu-line/70 ps-2 py-0.5">
      {memos.map((memo) => {
        const label = memo.filename?.trim() || memo.snippet?.trim() || memo.content.split("\n")[0]?.trim() || memo.name;
        const active = pathname === `/${memo.name}`;
        return (
          <Link
            key={memo.name}
            to={`/${memo.name}`}
            onClick={onSelect}
            className={cn(
              "mu-focus flex items-center gap-1.5 rounded-mu-md px-2 py-1 mu-caption transition-colors",
              active ? "bg-mu-well text-mu-text font-medium" : "text-mu-text-secondary hover:bg-mu-well/60 hover:text-mu-text",
            )}
          >
            <FileTextIcon className="mu-icon-xs shrink-0 text-mu-text-secondary/75" />
            <span className="min-w-0 flex-1 truncate">{label}</span>
          </Link>
        );
      })}
    </div>
  );
}

export default function FoldersSection({ onSelect }: FoldersSectionProps) {
  const t = useTranslate();
  const { filters, addFilter, removeFilter } = useMemoFilterContext();
  const { selectedSpaceName } = useSpaceContext();
  const { data: folders = [] } = useFolders(true, selectedSpaceName);
  const createFolder = useCreateFolder(selectedSpaceName);
  const updateFolder = useUpdateFolder();
  const deleteFolder = useDeleteFolder();

  const { pathname } = useLocation();
  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [editingFolder, setEditingFolder] = useState<Folder | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [expandedFolders, setExpandedFolders] = useState<Record<string, boolean>>({});
  const autoSelectScopeRef = useRef<string | null>(null);

  const activeFolderValue = filters.find((f) => f.factor === "folder")?.value;
  const scopeKey = selectedSpaceName ? `space:${selectedSpaceName}` : pathname === ROUTES.HOME ? "home" : null;

  // Default-select the first folder when entering Home or a Space without an active folder filter.
  useEffect(() => {
    if (!scopeKey) {
      autoSelectScopeRef.current = null;
      return;
    }
    if (autoSelectScopeRef.current === scopeKey || activeFolderValue || folders.length === 0) return;
    const firstFolder = folders[0].name;
    autoSelectScopeRef.current = scopeKey;
    addFilter({ factor: "folder", value: firstFolder });
    setExpandedFolders((prev) => ({ ...prev, [firstFolder]: true }));
  }, [scopeKey, activeFolderValue, folders, addFilter]);

  const selectFolderFilter = (value?: string) => {
    removeFilter((f) => f.factor === "folder");
    if (value && value !== activeFolderValue) {
      addFilter({ factor: "folder", value });
    }
    if (value && value !== UNFILED_FOLDER_FILTER) {
      setExpandedFolders((prev) => ({ ...prev, [value]: !prev[value] }));
    }
    onSelect?.();
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim();
    if (!title) return;
    try {
      const created = await createFolder.mutateAsync(title);
      setNewTitle("");
      setCreateOpen(false);
      selectFolderFilter(created.name);
      toast.add({ title: t("folder.create-success"), type: "success" });
    } catch (error) {
      handleError(error, showErrorToast, { context: "Create folder", fallbackMessage: t("folder.create-failed") });
    }
  };

  const handleRenameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingFolder) return;
    const title = editTitle.trim();
    if (!title) return;
    try {
      await updateFolder.mutateAsync({ name: editingFolder.name, title });
      setEditingFolder(null);
      setEditTitle("");
      toast.add({ title: t("folder.rename-success"), type: "success" });
    } catch (error) {
      handleError(error, showErrorToast, { context: "Rename folder", fallbackMessage: t("folder.rename-failed") });
    }
  };

  const handleDelete = async (folder: Folder) => {
    try {
      await deleteFolder.mutateAsync(folder.name);
      if (activeFolderValue === folder.name) {
        removeFilter((f) => f.factor === "folder");
      }
      toast.add({ title: t("folder.delete-success"), type: "success" });
    } catch (error) {
      handleError(error, showErrorToast, { context: "Delete folder", fallbackMessage: t("folder.delete-failed") });
    }
  };

  const allState = !activeFolderValue ? "current" : "idle";
  const unfiledState = activeFolderValue === UNFILED_FOLDER_FILTER ? "current" : "idle";

  return (
    <>
      <SidebarSection
        label={t("folder.label")}
        action={
          <Tooltip.Root>
            <Tooltip.Trigger
              render={
                <Button
                  variant="ghost"
                  aria-label={t("folder.create")}
                  icon={<PlusIcon />}
                  onClick={() => {
                    setNewTitle("");
                    setCreateOpen(true);
                  }}
                />
              }
            />
            <Tooltip.Popup>{t("folder.create")}</Tooltip.Popup>
          </Tooltip.Root>
        }
      >
        <button
          type="button"
          onClick={() => selectFolderFilter(undefined)}
          {...sidebarRowStateAttributes(allState)}
          className={cn(SIDEBAR_ROW_CLASSES, "w-full text-start", sidebarRowStateClasses(allState))}
        >
          <SidebarRowIconSlot icon={FolderOpenIcon} />
          <span className="min-w-0 flex-1 truncate">{t("common.all")}</span>
        </button>

        <button
          type="button"
          onClick={() => selectFolderFilter(UNFILED_FOLDER_FILTER)}
          {...sidebarRowStateAttributes(unfiledState)}
          className={cn(SIDEBAR_ROW_CLASSES, "w-full text-start", sidebarRowStateClasses(unfiledState))}
        >
          <SidebarRowIconSlot icon={InboxIcon} />
          <span className="min-w-0 flex-1 truncate">{t("folder.unfiled")}</span>
        </button>

        {folders.map((folder) => {
          const isSelected = activeFolderValue === folder.name;
          const isExpanded = Boolean(expandedFolders[folder.name]);
          const state = isSelected ? "current" : "idle";
          return (
            <div key={folder.name} className="flex flex-col">
              <div
                {...sidebarRowStateAttributes(state)}
                className={cn(SIDEBAR_ROW_CLASSES, "group/folder justify-between", sidebarRowStateClasses(state))}
              >
                <button
                  type="button"
                  onClick={() => selectFolderFilter(folder.name)}
                  className="flex min-w-0 flex-1 items-center gap-1.5 text-start"
                >
                  {isExpanded ? (
                    <ChevronDownIcon className="mu-icon-xs shrink-0 text-mu-text-secondary/70" />
                  ) : (
                    <ChevronRightIcon className="mu-icon-xs shrink-0 text-mu-text-secondary/70" />
                  )}
                  <SidebarRowIconSlot icon={isSelected || isExpanded ? FolderOpenIcon : FolderIcon} />
                  <span className="min-w-0 flex-1 truncate">{folder.title}</span>
                </button>

                <div className="flex shrink-0 items-center gap-1">
                  {folder.memoCount > 0 && (
                    <span className="mu-caption tabular-nums text-mu-text-secondary/75 group-hover/folder:hidden">{folder.memoCount}</span>
                  )}
                  <Menu.Root>
                    <Menu.Trigger
                      render={
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={t("common.more")}
                          icon={<MoreHorizontalIcon />}
                          className="opacity-0 transition-opacity group-hover/folder:opacity-100 data-[popup-open]:opacity-100"
                        />
                      }
                    />
                    <Menu.Popup align="end">
                      <Menu.Item
                        icon={<PencilIcon />}
                        onClick={() => {
                          setEditingFolder(folder);
                          setEditTitle(folder.title);
                        }}
                      >
                        {t("common.rename")}
                      </Menu.Item>
                      <Menu.Item icon={<Trash2Icon />} onClick={() => handleDelete(folder)}>
                        {t("common.delete")}
                      </Menu.Item>
                    </Menu.Popup>
                  </Menu.Root>
                </div>
              </div>
              {isExpanded && <FolderFileList folderName={folder.name} spaceName={selectedSpaceName} onSelect={onSelect} />}
            </div>
          );
        })}
      </SidebarSection>

      <Dialog.Root open={createOpen} onOpenChange={setCreateOpen}>
        <Dialog.Popup closeLabel={t("common.close")} style={{ "--mu-dialog-width": "24rem" } as React.CSSProperties}>
          <Dialog.Title>{t("folder.create")}</Dialog.Title>
          <form onSubmit={handleCreateSubmit} className="mt-3 flex flex-col gap-3">
            <Input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder={t("folder.name-placeholder")}
              autoFocus
            />
            <Dialog.Footer>
              <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>
                {t("common.cancel")}
              </Button>
              <Button type="submit" variant="primary" disabled={!newTitle.trim() || createFolder.isPending}>
                {t("common.create")}
              </Button>
            </Dialog.Footer>
          </form>
        </Dialog.Popup>
      </Dialog.Root>

      <Dialog.Root open={Boolean(editingFolder)} onOpenChange={(open) => !open && setEditingFolder(null)}>
        <Dialog.Popup closeLabel={t("common.close")} style={{ "--mu-dialog-width": "24rem" } as React.CSSProperties}>
          <Dialog.Title>{t("folder.rename")}</Dialog.Title>
          <form onSubmit={handleRenameSubmit} className="mt-3 flex flex-col gap-3">
            <Input
              type="text"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              placeholder={t("folder.name-placeholder")}
              autoFocus
            />
            <Dialog.Footer>
              <Button type="button" variant="ghost" onClick={() => setEditingFolder(null)}>
                {t("common.cancel")}
              </Button>
              <Button type="submit" variant="primary" disabled={!editTitle.trim() || updateFolder.isPending}>
                {t("common.save")}
              </Button>
            </Dialog.Footer>
          </form>
        </Dialog.Popup>
      </Dialog.Root>
    </>
  );
}
