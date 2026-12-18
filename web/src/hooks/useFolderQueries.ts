import { create } from "@bufbuild/protobuf";
import { QueryClient, QueryClientContext, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useContext } from "react";
import { folderServiceClient, memoServiceClient } from "@/connect";
import { State } from "@/types/proto/api/common_pb";
import { FolderSchema } from "@/types/proto/api/folder_service_pb";

const fallbackQueryClient = new QueryClient();

export const folderKeys = {
  all: ["folders"] as const,
  list: (spaceName?: string) => [...folderKeys.all, "list", spaceName ?? ""] as const,
  memos: (folderName: string, spaceName?: string) => [...folderKeys.all, "memos", folderName, spaceName ?? ""] as const,
};

export const ALL_FOLDER_FILTER = "__all__";
export const UNFILED_FOLDER_FILTER = "__unfiled__";

export function useFolderMemos(folderName: string | null, spaceName?: string) {
  const queryClient = useContext(QueryClientContext) ?? fallbackQueryClient;
  return useQuery(
    {
      queryKey: folderKeys.memos(folderName ?? "", spaceName),
      queryFn: async () => {
        if (!folderName) return [];
        const spaceFilter = spaceName ? `space == ${JSON.stringify(spaceName)}` : "space == null";
        const filter =
          folderName === ALL_FOLDER_FILTER
            ? spaceFilter
            : folderName === UNFILED_FOLDER_FILTER
              ? `folder == null && ${spaceFilter}`
              : `folder == ${JSON.stringify(folderName)} && ${spaceFilter}`;
        const { memos } = await memoServiceClient.listMemos({
          filter,
          state: State.NORMAL,
          pageSize: 100,
        });
        return memos;
      },
      enabled: Boolean(folderName),
      staleTime: 15_000,
    },
    queryClient,
  );
}

export function useFolders(enabled = true, spaceName?: string) {
  const queryClient = useContext(QueryClientContext) ?? fallbackQueryClient;
  return useQuery(
    {
      queryKey: folderKeys.list(spaceName),
      queryFn: async () => {
        const { folders } = await folderServiceClient.listFolders({ space: spaceName ?? "" });
        return folders;
      },
      enabled,
      staleTime: 30_000,
    },
    queryClient,
  );
}

export function useCreateFolder(spaceName?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (title: string) => {
      return folderServiceClient.createFolder({
        folder: create(FolderSchema, { title, space: spaceName ?? "" }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: folderKeys.all });
    },
  });
}

export function useUpdateFolder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ name, title, displayOrder }: { name: string; title?: string; displayOrder?: number }) => {
      const updateMask: string[] = [];
      if (title !== undefined) updateMask.push("title");
      if (displayOrder !== undefined) updateMask.push("display_order");
      return folderServiceClient.updateFolder({
        folder: create(FolderSchema, {
          name,
          title: title ?? "",
          displayOrder: displayOrder ?? 0,
        }),
        updateMask: { paths: updateMask },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: folderKeys.all });
      queryClient.invalidateQueries({ queryKey: ["memos"] });
    },
  });
}

export function useDeleteFolder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (name: string) => {
      await folderServiceClient.deleteFolder({ name });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: folderKeys.all });
      queryClient.invalidateQueries({ queryKey: ["memos"] });
    },
  });
}
