import { create } from "@bufbuild/protobuf";
import { QueryClient, QueryClientContext, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useContext } from "react";
import { folderServiceClient, memoServiceClient } from "@/connect";
import { State } from "@/types/proto/api/common_pb";
import { FolderSchema } from "@/types/proto/api/folder_service_pb";

const fallbackQueryClient = new QueryClient();

export const folderKeys = {
  all: ["folders"] as const,
  list: () => [...folderKeys.all, "list"] as const,
  memos: (folderName: string) => [...folderKeys.all, "memos", folderName] as const,
};

export function useFolderMemos(folderName: string | null) {
  const queryClient = useContext(QueryClientContext) ?? fallbackQueryClient;
  return useQuery(
    {
      queryKey: folderKeys.memos(folderName ?? ""),
      queryFn: async () => {
        if (!folderName) return [];
        const { memos } = await memoServiceClient.listMemos({
          filter: `folder == ${JSON.stringify(folderName)}`,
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

export function useFolders(enabled = true) {
  const queryClient = useContext(QueryClientContext) ?? fallbackQueryClient;
  return useQuery(
    {
      queryKey: folderKeys.list(),
      queryFn: async () => {
        const { folders } = await folderServiceClient.listFolders({});
        return folders;
      },
      enabled,
      staleTime: 30_000,
    },
    queryClient,
  );
}

export function useCreateFolder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (title: string) => {
      return folderServiceClient.createFolder({
        folder: create(FolderSchema, { title }),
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
