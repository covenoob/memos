import { create } from "@bufbuild/protobuf";
import { FieldMaskSchema } from "@bufbuild/protobuf/wkt";
import { useQueryClient } from "@tanstack/react-query";
import { Button, Dialog, Input, Menu, Select, Tooltip } from "@usememos/ui";
import {
  ChevronDownIcon,
  ChevronRightIcon,
  FileTextIcon,
  FolderIcon,
  FolderInputIcon,
  FolderOpenIcon,
  InboxIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { MemoEditor } from "@/components/MemoEditor";
import { memoServiceClient } from "@/connect";
import { useMemoFilterContext } from "@/contexts/MemoFilterContext";
import { useSpaceContext } from "@/contexts/SpaceContext";
import useCurrentUser from "@/hooks/useCurrentUser";
import {
  ALL_FOLDER_FILTER,
  folderKeys,
  UNFILED_FOLDER_FILTER,
  useCreateFolder,
  useDeleteFolder,
  useFolderMemos,
  useFolders,
  useUpdateFolder,
} from "@/hooks/useFolderQueries";
import { memoKeys, useDeleteMemo } from "@/hooks/useMemoQueries";
import { handleError } from "@/lib/error";
import { showErrorToast, toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { ROUTES } from "@/router/routes";
import type { Folder } from "@/types/proto/api/folder_service_pb";
import { type Memo, MemoSchema } from "@/types/proto/api/memo_service_pb";
import { User_Role } from "@/types/proto/api/user_service_pb";
import { useTranslate } from "@/utils/i18n";
import { SIDEBAR_ROW_CLASSES, SidebarRowIconSlot, sidebarRowStateAttributes, sidebarRowStateClasses } from "./SidebarRow";
import SidebarSection from "./SidebarSection";

export { ALL_FOLDER_FILTER, UNFILED_FOLDER_FILTER };

interface FoldersSectionProps {
  onSelect?: () => void;
}

interface FolderFileListProps {
  folderName: string;
  spaceName?: string;
  canManageMemo: (memo: Memo) => boolean;
  onEdit: (memo: Memo) => void;
  onRename: (memo: Memo) => void;
  onMove: (memo: Memo) => void;
  onDelete: (memo: Memo) => void;
  onSelect?: () => void;
}

function FolderFileList({ folderName, spaceName, canManageMemo, onEdit, onRename, onMove, onDelete, onSelect }: FolderFileListProps) {
  const t = useTranslate();
  const { pathname } = useLocation();
  const { data: memos = [] } = useFolderMemos(folderName, spaceName);
  if (memos.length === 0) return null;

  return (
    <div className="ms-5 flex flex-col gap-0.5 border-s border-mu-line/70 ps-2 py-0.5">
      {memos.map((memo) => {
        const label = memo.filename?.trim() || memo.snippet?.trim() || memo.content.split("\n")[0]?.trim() || memo.name;
        const active = pathname === `/${memo.name}`;
        const manageable = canManageMemo(memo);
        return (
          <div
            key={memo.name}
            className={cn(
              "group/file flex items-center justify-between gap-1 rounded-mu-md px-2 py-0.5 mu-caption transition-colors",
              active ? "bg-mu-well text-mu-text font-medium" : "text-mu-text-secondary hover:bg-mu-well/60 hover:text-mu-text",
            )}
          >
            <Link to={`/${memo.name}`} onClick={onSelect} className="mu-focus flex min-w-0 flex-1 items-center gap-1.5 py-0.5">
              <FileTextIcon className="mu-icon-xs shrink-0 text-mu-text-secondary/75" />
              <span className="min-w-0 flex-1 truncate">{label}</span>
            </Link>
            {manageable && (
              <Menu.Root>
                <Menu.Trigger
                  render={
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={t("common.more")}
                      icon={<MoreHorizontalIcon />}
                      className="shrink-0 opacity-0 transition-opacity group-hover/file:opacity-100 data-[popup-open]:opacity-100"
                    />
                  }
                />
                <Menu.Popup align="end">
                  <Menu.Item icon={<PencilIcon />} onClick={() => onEdit(memo)}>
                    {t("common.edit")}
                  </Menu.Item>
                  <Menu.Item icon={<FileTextIcon />} onClick={() => onRename(memo)}>
                    {t("common.rename")}
                  </Menu.Item>
                  <Menu.Item icon={<FolderInputIcon />} onClick={() => onMove(memo)}>
                    {t("memo.move-to-folder")}
                  </Menu.Item>
                  <Menu.Item icon={<Trash2Icon />} onClick={() => onDelete(memo)}>
                    {t("common.delete")}
                  </Menu.Item>
                </Menu.Popup>
              </Menu.Root>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default function FoldersSection({ onSelect }: FoldersSectionProps) {
  const t = useTranslate();
  const currentUser = useCurrentUser();
  const queryClient = useQueryClient();
  const { filters, addFilter, removeFilter } = useMemoFilterContext();
  const { selectedSpaceName } = useSpaceContext();
  const { data: folders = [] } = useFolders(true, selectedSpaceName);
  const createFolder = useCreateFolder(selectedSpaceName);
  const updateFolder = useUpdateFolder();
  const deleteFolder = useDeleteFolder();
  const { mutateAsync: deleteMemo } = useDeleteMemo();

  const { pathname } = useLocation();
  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [editingFolder, setEditingFolder] = useState<Folder | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [expandedFolders, setExpandedFolders] = useState<Record<string, boolean>>({});
  const autoSelectScopeRef = useRef<string | null>(null);

  const [editingMemo, setEditingMemo] = useState<Memo | null>(null);
  const [renamingMemo, setRenamingMemo] = useState<Memo | null>(null);
  const [filenameDraft, setFilenameDraft] = useState("");
  const [movingMemo, setMovingMemo] = useState<Memo | null>(null);
  const [moveTargetFolder, setMoveTargetFolder] = useState("");
  const [deletingMemo, setDeletingMemo] = useState<Memo | null>(null);
  const [isMutatingFile, setIsMutatingFile] = useState(false);

  const canManageMemo = (memo: Memo) => Boolean(currentUser && (memo.creator === currentUser.name || currentUser.role === User_Role.ADMIN));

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
    const expandKey = value ?? ALL_FOLDER_FILTER;
    setExpandedFolders((prev) => ({ ...prev, [expandKey]: !prev[expandKey] }));
    onSelect?.();
  };

  const handleFileRenameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renamingMemo || isMutatingFile) return;
    setIsMutatingFile(true);
    try {
      await memoServiceClient.updateMemo({
        memo: create(MemoSchema, { name: renamingMemo.name, filename: filenameDraft.trim() }),
        updateMask: create(FieldMaskSchema, { paths: ["filename"] }),
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: folderKeys.all }),
        queryClient.invalidateQueries({ queryKey: memoKeys.all }),
      ]);
      setRenamingMemo(null);
    } catch (error) {
      handleError(error, showErrorToast, { context: "Rename memo file" });
    } finally {
      setIsMutatingFile(false);
    }
  };

  const handleFileMoveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!movingMemo || isMutatingFile) return;
    setIsMutatingFile(true);
    try {
      await memoServiceClient.updateMemo({
        memo: create(MemoSchema, { name: movingMemo.name, folder: moveTargetFolder }),
        updateMask: create(FieldMaskSchema, { paths: ["folder"] }),
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: folderKeys.all }),
        queryClient.invalidateQueries({ queryKey: memoKeys.all }),
      ]);
      setMovingMemo(null);
    } catch (error) {
      handleError(error, showErrorToast, { context: "Move memo to folder" });
    } finally {
      setIsMutatingFile(false);
    }
  };

  const handleFileDeleteConfirm = async () => {
    if (!deletingMemo || isMutatingFile) return;
    setIsMutatingFile(true);
    try {
      await deleteMemo(deletingMemo.name);
      await queryClient.invalidateQueries({ queryKey: folderKeys.all });
      toast.add({ title: t("message.deleted-successfully"), type: "success" });
      setDeletingMemo(null);
    } catch (error) {
      handleError(error, showErrorToast, { context: "Delete memo" });
    } finally {
      setIsMutatingFile(false);
    }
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
  const allExpanded = Boolean(expandedFolders[ALL_FOLDER_FILTER]);
  const unfiledState = activeFolderValue === UNFILED_FOLDER_FILTER ? "current" : "idle";
  const unfiledExpanded = Boolean(expandedFolders[UNFILED_FOLDER_FILTER]);

  const fileListActions = {
    canManageMemo,
    onEdit: (memo: Memo) => setEditingMemo(memo),
    onRename: (memo: Memo) => {
      setRenamingMemo(memo);
      setFilenameDraft(memo.filename ?? "");
    },
    onMove: (memo: Memo) => {
      setMovingMemo(memo);
      setMoveTargetFolder(memo.folder ?? "");
    },
    onDelete: (memo: Memo) => setDeletingMemo(memo),
  };

  const folderOptions = [
    { value: "", label: t("folder.unfiled") },
    ...folders.map((folder) => ({ value: folder.name, label: folder.title })),
  ];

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
        <div className="flex flex-col">
          <button
            type="button"
            onClick={() => selectFolderFilter(undefined)}
            {...sidebarRowStateAttributes(allState)}
            className={cn(SIDEBAR_ROW_CLASSES, "w-full gap-1.5 text-start", sidebarRowStateClasses(allState))}
          >
            {allExpanded ? (
              <ChevronDownIcon className="mu-icon-xs shrink-0 text-mu-text-secondary/70" />
            ) : (
              <ChevronRightIcon className="mu-icon-xs shrink-0 text-mu-text-secondary/70" />
            )}
            <SidebarRowIconSlot icon={FolderOpenIcon} />
            <span className="min-w-0 flex-1 truncate">{t("common.all")}</span>
          </button>
          {allExpanded && (
            <FolderFileList folderName={ALL_FOLDER_FILTER} spaceName={selectedSpaceName} onSelect={onSelect} {...fileListActions} />
          )}
        </div>

        <div className="flex flex-col">
          <button
            type="button"
            onClick={() => selectFolderFilter(UNFILED_FOLDER_FILTER)}
            {...sidebarRowStateAttributes(unfiledState)}
            className={cn(SIDEBAR_ROW_CLASSES, "w-full gap-1.5 text-start", sidebarRowStateClasses(unfiledState))}
          >
            {unfiledExpanded ? (
              <ChevronDownIcon className="mu-icon-xs shrink-0 text-mu-text-secondary/70" />
            ) : (
              <ChevronRightIcon className="mu-icon-xs shrink-0 text-mu-text-secondary/70" />
            )}
            <SidebarRowIconSlot icon={InboxIcon} />
            <span className="min-w-0 flex-1 truncate">{t("folder.unfiled")}</span>
          </button>
          {unfiledExpanded && (
            <FolderFileList folderName={UNFILED_FOLDER_FILTER} spaceName={selectedSpaceName} onSelect={onSelect} {...fileListActions} />
          )}
        </div>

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
              {isExpanded && (
                <FolderFileList folderName={folder.name} spaceName={selectedSpaceName} onSelect={onSelect} {...fileListActions} />
              )}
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

      <Dialog.Root open={Boolean(renamingMemo)} onOpenChange={(open) => !open && setRenamingMemo(null)}>
        <Dialog.Popup closeLabel={t("common.close")} style={{ "--mu-dialog-width": "24rem" } as React.CSSProperties}>
          <Dialog.Title>{t("common.rename")}</Dialog.Title>
          <form onSubmit={handleFileRenameSubmit} className="mt-3 flex flex-col gap-3">
            <Input
              type="text"
              value={filenameDraft}
              onChange={(e) => setFilenameDraft(e.target.value)}
              placeholder={t("memo.filename-placeholder")}
              autoFocus
            />
            <Dialog.Footer>
              <Button type="button" variant="ghost" onClick={() => setRenamingMemo(null)}>
                {t("common.cancel")}
              </Button>
              <Button type="submit" variant="primary" disabled={isMutatingFile}>
                {t("common.save")}
              </Button>
            </Dialog.Footer>
          </form>
        </Dialog.Popup>
      </Dialog.Root>

      <Dialog.Root open={Boolean(movingMemo)} onOpenChange={(open) => !open && setMovingMemo(null)}>
        <Dialog.Popup closeLabel={t("common.close")} style={{ "--mu-dialog-width": "24rem" } as React.CSSProperties}>
          <Dialog.Title>{t("memo.move-to-folder")}</Dialog.Title>
          <form onSubmit={handleFileMoveSubmit} className="mt-3 flex flex-col gap-3">
            <Select.Root value={moveTargetFolder} onValueChange={(value) => setMoveTargetFolder(value ?? "")} items={folderOptions}>
              <Select.Trigger className="w-full">
                <Select.Value />
              </Select.Trigger>
              <Select.Popup>
                {folderOptions.map((option) => (
                  <Select.Item key={option.value} value={option.value}>
                    {option.label}
                  </Select.Item>
                ))}
              </Select.Popup>
            </Select.Root>
            <Dialog.Footer>
              <Button type="button" variant="ghost" onClick={() => setMovingMemo(null)}>
                {t("common.cancel")}
              </Button>
              <Button type="submit" variant="primary" disabled={isMutatingFile}>
                {t("common.save")}
              </Button>
            </Dialog.Footer>
          </form>
        </Dialog.Popup>
      </Dialog.Root>

      <Dialog.Root open={Boolean(deletingMemo)} onOpenChange={(open) => !open && setDeletingMemo(null)}>
        <Dialog.Popup closeLabel={t("common.close")} style={{ "--mu-dialog-width": "24rem" } as React.CSSProperties}>
          <Dialog.Title>{t("memo.delete-confirm")}</Dialog.Title>
          <p className="mt-2 mu-body text-mu-text-secondary">{t("memo.delete-confirm-description")}</p>
          <Dialog.Footer className="mt-4">
            <Button type="button" variant="ghost" onClick={() => setDeletingMemo(null)}>
              {t("common.cancel")}
            </Button>
            <Button type="button" variant="danger" onClick={handleFileDeleteConfirm} disabled={isMutatingFile}>
              {t("common.delete")}
            </Button>
          </Dialog.Footer>
        </Dialog.Popup>
      </Dialog.Root>

      {editingMemo && (
        <MemoEditor
          mode="edit"
          name={editingMemo.name}
          onConfirm={() => {
            void queryClient.invalidateQueries({ queryKey: folderKeys.all });
            setEditingMemo(null);
          }}
          onCancel={() => setEditingMemo(null)}
        />
      )}
    </>
  );
}
