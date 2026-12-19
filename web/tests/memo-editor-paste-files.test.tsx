import { create } from "@bufbuild/protobuf";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, waitFor } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { MemoEditor, preloadMemoEditing } from "@/components/MemoEditor";
import { uploadService } from "@/components/MemoEditor/edit/services";
import { AttachmentSchema } from "@/types/proto/api/attachment_service_pb";

vi.mock("@/utils/i18n", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/utils/i18n")>()),
  useTranslate: () => (key: string) => key,
}));
vi.mock("@/hooks/useUserQueries", () => ({
  useTagCounts: () => ({ data: {} }),
  useUsersByUsernames: () => ({ data: undefined }),
  useUpdateUserEditorSetting: () => ({ mutate: vi.fn() }),
}));
vi.mock("@/hooks/useCurrentUser", () => ({ default: () => ({ name: "users/1" }) }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ userGeneralSetting: {} }) }));
vi.mock("@/contexts/InstanceContext", () => ({
  useInstance: () => ({ profile: {} }),
}));
vi.mock("@/contexts/NewMemoContext", () => ({ useNewMemo: () => ({ markNewMemo: vi.fn() }) }));
vi.mock("@/connect", () => ({ attachmentServiceClient: {}, memoServiceClient: {}, userServiceClient: {} }));
vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);
// jsdom has no object URLs; local files are keyed by this value, so keep it unique per file.
URL.createObjectURL = (blob) => `blob:${(blob as File).name}`;
URL.revokeObjectURL = () => {};

const paste = (target: Element, files: File[]) => {
  const event = new Event("paste", { bubbles: true, cancelable: true });
  Object.defineProperty(event, "clipboardData", {
    value: { files, items: files.map((file) => ({ kind: "file", getAsFile: () => file })), getData: () => "" },
  });
  target.dispatchEvent(event);
  return event;
};

// The editing session loads lazily; loaded once, it renders without suspending.
beforeAll(() => preloadMemoEditing());

const mount = () => {
  const client = new QueryClient();
  const result = render(
    <QueryClientProvider client={client}>
      <MemoEditor draft={{ scope: "paste-test" }} />
    </QueryClientProvider>,
  );
  const content = result.container.querySelector<HTMLElement>(".memo-editor-root");
  expect(content).not.toBeNull();
  return { ...result, content: content! };
};

describe("MemoEditor paste", () => {
  it("inlines pasted images while keeping non-image files in the attachment list", async () => {
    const upload = vi.spyOn(uploadService, "uploadFile").mockResolvedValue(
      create(AttachmentSchema, {
        name: "attachments/img-1",
        filename: "image.png",
        type: "image/png",
      }),
    );
    const { content, container } = mount();
    const pdf = new File(["%PDF"], "notes.pdf", { type: "application/pdf" });
    const image = new File(["png"], "image.png", { type: "image/png" });

    const event = paste(content, [pdf, image]);

    expect(event.defaultPrevented).toBe(true);
    // The PDF stays in the attachment list; the image is uploaded inline instead.
    await waitFor(() => expect(container.textContent).toContain(pdf.name));
    await waitFor(() => expect(upload).toHaveBeenCalledTimes(1));
    expect(container.querySelectorAll("[data-reorder-key] img")).toHaveLength(0);
  });
});
