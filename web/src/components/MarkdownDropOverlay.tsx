import { create } from "@bufbuild/protobuf";
import { useQueryClient } from "@tanstack/react-query";
import { FileTextIcon, GlobeIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import { UNFILED_FOLDER_FILTER } from "@/components/AppSidebar/FoldersSection";
import { createMemoNavigationState } from "@/components/MemoView/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { useMemoFilterContext } from "@/contexts/MemoFilterContext";
import { useSpaceContext } from "@/contexts/SpaceContext";
import useCurrentUser from "@/hooks/useCurrentUser";
import { folderKeys } from "@/hooks/useFolderQueries";
import { useCreateMemo } from "@/hooks/useMemoQueries";
import { userUsageQueryOptions } from "@/hooks/useUserQueries";
import { describeQuota, handleError } from "@/lib/error";
import { findSizeLimitRefusal } from "@/lib/offline/limits";
import { showErrorToast, toast } from "@/lib/toast";
import { ROUTES, resolveCollectionRoute } from "@/router/routes";
import { MemoSchema, Visibility } from "@/types/proto/api/memo_service_pb";
import { convertVisibilityFromString } from "@/utils/memo";

const MAX_MARKDOWN_FILES_PER_DROP = 10;
const MAX_MARKDOWN_FILE_BYTES = 2 * 1024 * 1024;

const isMarkdownFile = (file: File): boolean => /\.(md|markdown)$/i.test(file.name) || file.type === "text/markdown";

const extractBaseFilename = (name: string): string => name.replace(/\.(md|markdown)$/i, "").trim() || name;

const isMediaDragOverEditor = (event: DragEvent): boolean => {
  const target = event.target instanceof HTMLElement ? event.target : null;
  if (!target?.closest(".memo-editor-root")) return false;
  const items = Array.from(event.dataTransfer?.items ?? []);
  return (
    items.length > 0 &&
    items.every((item) => item.type.startsWith("image/") || item.type.startsWith("video/") || item.type.startsWith("audio/"))
  );
};

export function MarkdownDropOverlay() {
  const { i18n } = useTranslation();
  const isZh = (i18n?.language ?? "").toLowerCase().startsWith("zh");
  const currentUser = useCurrentUser();
  const { userGeneralSetting } = useAuth();
  const { selectedSpaceName, selectedSpace } = useSpaceContext();
  const { addFilter, removeFilter } = useMemoFilterContext();
  const { mutateAsync: createMemo } = useCreateMemo();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const isAtExplore = resolveCollectionRoute(location.pathname).pathname === ROUTES.EXPLORE && !selectedSpaceName;

  const [isDragging, setIsDragging] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const dragDepthRef = useRef(0);

  useEffect(() => {
    if (!currentUser) {
      dragDepthRef.current = 0;
      setIsDragging(false);
      return;
    }

    const hasFiles = (event: DragEvent) => Boolean(event.dataTransfer?.types?.includes("Files"));

    const handleDragEnter = (event: DragEvent) => {
      if (!hasFiles(event) || isMediaDragOverEditor(event)) return;
      dragDepthRef.current += 1;
      setIsDragging(true);
    };

    const handleDragOver = (event: DragEvent) => {
      if (!hasFiles(event) || isMediaDragOverEditor(event)) return;
      event.preventDefault();
      if (event.dataTransfer) {
        event.dataTransfer.dropEffect = "copy";
      }
    };

    const handleDragLeave = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
      if (dragDepthRef.current === 0) {
        setIsDragging(false);
      }
    };

    const handleDrop = async (event: DragEvent) => {
      dragDepthRef.current = 0;
      setIsDragging(false);

      const files = Array.from(event.dataTransfer?.files ?? []);
      const mdFiles = files.filter(isMarkdownFile);
      if (mdFiles.length === 0) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();

      if (mdFiles.length > MAX_MARKDOWN_FILES_PER_DROP) {
        showErrorToast(
          isZh
            ? `一次最多拖入 ${MAX_MARKDOWN_FILES_PER_DROP} 个 Markdown 文件`
            : `You can drop up to ${MAX_MARKDOWN_FILES_PER_DROP} Markdown files at once`,
        );
        return;
      }

      if (isImporting) return;
      setIsImporting(true);

      try {
        const defaultVisibility = selectedSpaceName
          ? Visibility.PROTECTED
          : isAtExplore
            ? Visibility.PUBLIC
            : convertVisibilityFromString(userGeneralSetting?.memoVisibility || "PRIVATE");

        const createdNames: string[] = [];
        for (const file of mdFiles) {
          if (file.size > MAX_MARKDOWN_FILE_BYTES) {
            showErrorToast(isZh ? `文件 ${file.name} 超过 2MB 限制` : `${file.name} exceeds the 2MB limit`);
            continue;
          }
          const rawText = await file.text();
          const baseName = extractBaseFilename(file.name);
          const content = rawText.trim() ? rawText : `# ${baseName}`;
          const limits = currentUser ? queryClient.getQueryData(userUsageQueryOptions(currentUser.name).queryKey)?.limits : undefined;
          const refusal = findSizeLimitRefusal(content, [], limits);
          if (refusal) {
            showErrorToast(describeQuota(refusal.metric, refusal.limit));
            continue;
          }
          const created = await createMemo({
            memo: create(MemoSchema, {
              content,
              filename: baseName,
              visibility: defaultVisibility,
              space: selectedSpaceName || undefined,
            }),
          });
          createdNames.push(created.name);
        }

        if (createdNames.length > 0) {
          void queryClient.invalidateQueries({ queryKey: folderKeys.all });
          if (createdNames.length === 1) {
            toast.add({
              title: isAtExplore
                ? isZh
                  ? "已公开发布 Markdown 文档到公共空间"
                  : "Markdown published to public space"
                : isZh
                  ? "已导入 Markdown 文档到未归类"
                  : "Markdown imported to Unfiled",
              type: "success",
            });
            navigate(`/${createdNames[0]}`, {
              state: createMemoNavigationState(`${location.pathname}${location.search}`),
            });
          } else {
            removeFilter((f) => f.factor === "folder");
            addFilter({ factor: "folder", value: UNFILED_FOLDER_FILTER });
            toast.add({
              title: isZh
                ? `已导入 ${createdNames.length} 个 Markdown 文档到未归类`
                : `Imported ${createdNames.length} Markdown files to Unfiled`,
              type: "success",
            });
          }
        }
      } catch (error) {
        handleError(error, showErrorToast, {
          context: "Import markdown file",
          fallbackMessage: isZh ? "导入 Markdown 文档失败" : "Failed to import Markdown file",
        });
      } finally {
        setIsImporting(false);
      }
    };

    window.addEventListener("dragenter", handleDragEnter, true);
    window.addEventListener("dragover", handleDragOver, true);
    window.addEventListener("dragleave", handleDragLeave, true);
    window.addEventListener("drop", handleDrop, true);
    return () => {
      window.removeEventListener("dragenter", handleDragEnter, true);
      window.removeEventListener("dragover", handleDragOver, true);
      window.removeEventListener("dragleave", handleDragLeave, true);
      window.removeEventListener("drop", handleDrop, true);
    };
  }, [
    currentUser,
    isImporting,
    isZh,
    isAtExplore,
    location.pathname,
    location.search,
    selectedSpaceName,
    userGeneralSetting?.memoVisibility,
    createMemo,
    queryClient,
    navigate,
    addFilter,
    removeFilter,
  ]);

  if (!isDragging && !isImporting) return null;

  const destinationLabel = selectedSpaceName
    ? selectedSpace?.title || selectedSpaceName
    : isAtExplore
      ? isZh
        ? "发现（公共空间）"
        : "Explore (Public)"
      : isZh
        ? "主页"
        : "Home";

  return (
    <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-mu-overlay/70 p-6 backdrop-blur-sm">
      <div className="flex max-w-sm flex-col items-center gap-3 rounded-mu-2xl border border-dashed border-mu-accent bg-mu-surface/95 px-8 py-7 text-center shadow-xl">
        <div className="flex size-12 items-center justify-center rounded-full bg-mu-accent/12 text-mu-accent">
          {isAtExplore ? <GlobeIcon className="size-6" /> : <FileTextIcon className="size-6" />}
        </div>
        <div className="flex flex-col gap-1.5">
          <p className="mu-heading text-mu-text">
            {isImporting
              ? isZh
                ? "正在导入 Markdown 文档…"
                : "Importing Markdown…"
              : isZh
                ? "松开即可导入 Markdown 文档"
                : "Drop Markdown file to import"}
          </p>
          <p className="mu-caption text-mu-text-secondary">
            {isZh
              ? `将自动保存到「${destinationLabel} · 未归类」并打开查看`
              : `Saves to "${destinationLabel} · Unfiled" and opens for viewing`}
          </p>
          {isAtExplore && !isImporting && (
            <p className="mt-1 rounded-mu-md bg-mu-warning-soft px-3 py-1.5 mu-caption font-medium text-mu-warning">
              {isZh
                ? "注意：当前处于「发现」页面，导入后将公开发布到公共空间"
                : "Note: Importing in Explore publishes publicly to the public space"}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
