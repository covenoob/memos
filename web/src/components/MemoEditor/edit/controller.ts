import { type Block, type Editor, inlineText, type Widget } from "@usememos/editor";
import { collectTags, parseMemoMarkdown } from "@/lib/memo-markdown";
import { isCompleteTagValue } from "@/utils/tag-grammar";
import type { EditorController, MarkdownToolbarAction } from "./types/editorController";
import { renderUploadAnchor } from "./uploadAnchors";

/** The live editor, or null before it mounts and after it is destroyed. */
type EditorGetter = () => Editor | null;

const live = (getEditor: EditorGetter): Editor | null => {
  const editor = getEditor();
  return editor && !editor.isDestroyed ? editor : null;
};

/**
 * The memo's blocks. Source mode holds the whole memo as one block of Markdown
 * text, so the blocks are read from that text instead.
 */
const memoBlocks = (editor: Editor): readonly Block[] =>
  editor.mode === "source" ? parseMemoMarkdown(editor.getMarkdown()).blocks : editor.state.doc.blocks;

/** An empty paragraph, which inserted blocks take the place of rather than follow. */
const isEmptyParagraph = (block: Block): boolean => block.type === "paragraph" && inlineText(block.content) === "";

/**
 * EditorController over a @usememos/editor instance. Every method reads the
 * live editor when called, so the controller can be handed out before the
 * editor mounts, and calls after it is destroyed do nothing. The editor does
 * not emit a change for a replaced document, so `onReplace` reports it.
 */
export function createController(getEditor: EditorGetter, onReplace: (markdown: string) => void): EditorController {
  const anchors = new Map<string, Widget>();
  const currentTags = (editor: Editor) => collectTags(memoBlocks(editor));

  const takeAnchor = (id: string): Widget | undefined => {
    const widget = anchors.get(id);
    anchors.delete(id);
    return widget && !widget.isRemoved ? widget : undefined;
  };

  return {
    focus: () => live(getEditor)?.focus(),
    scrollIntoView: () => live(getEditor)?.commands.scrollIntoView(),
    hasFocus: () => live(getEditor)?.hasFocus() ?? false,
    isEmpty: () => (live(getEditor)?.getMarkdown() ?? "").trim() === "",
    getMarkdown: () => getEditor()?.getMarkdown() ?? "",
    setMarkdown: (markdown) => {
      const editor = live(getEditor);
      if (!editor) return;
      editor.setMarkdown(markdown);
      onReplace(markdown);
    },
    insertMarkdown: (markdown) => {
      const editor = live(getEditor);
      if (!editor || !markdown) return;
      // Insert at the caret without consuming the selection: callers live outside
      // the editor (attachment list, audio recorder), and replacing the range
      // would delete text the user merely had highlighted. An empty paragraph at
      // the caret is replaced, as a paste would.
      editor.commands.insertMarkdown(markdown, { at: editor.getSelection().focus, block: true });
      editor.commands.focus();
      editor.commands.scrollIntoView();
    },
    getTags: () => {
      const editor = live(getEditor);
      return editor ? currentTags(editor) : [];
    },
    hasChecklist: () => {
      const editor = live(getEditor);
      return editor ? memoBlocks(editor).some((block) => block.type === "listItem" && block.listType === "task") : false;
    },
    insertTag: (tag) => {
      const editor = live(getEditor);
      if (!editor || !isCompleteTagValue(tag) || currentTags(editor).includes(tag)) return false;
      // As a word of its own at the caret, keeping highlighted text and the Markdown
      // context, including code; refused while an input method is composing.
      if (!editor.commands.insertToken(`#${tag}`)) return false;
      editor.commands.focus();
      editor.commands.scrollIntoView();
      return true;
    },
    createUploadAnchor: (descriptor, position) => {
      const editor = live(getEditor);
      if (!editor) return;
      takeAnchor(descriptor.id)?.remove();
      const at = position ?? editor.getSelection().focus;
      anchors.set(descriptor.id, editor.addWidget({ at, render: renderUploadAnchor(descriptor) }));
    },
    updateUploadAnchor: (descriptor) => {
      const widget = anchors.get(descriptor.id);
      if (widget && !widget.isRemoved) widget.update(renderUploadAnchor(descriptor));
    },
    resolveUploadAnchor: (id, markdown) => {
      const editor = live(getEditor);
      const widget = takeAnchor(id);
      if (!editor || !widget) return;
      if (markdown) {
        // The anchor sits after its block; an empty block gives its place to the content.
        const block = editor.state.doc.blocks.find((candidate) => candidate.id === widget.blockId);
        const at = block && isEmptyParagraph(block) ? { blockId: block.id, offset: 0 } : widget;
        editor.commands.insertMarkdown(markdown, { at, block: true });
        editor.commands.focus();
        editor.commands.scrollIntoView();
      }
      widget.remove();
    },
    cancelUploadAnchor: (id) => takeAnchor(id)?.remove(),
    getSelection: () => live(getEditor)?.selectionToJSON(),
    setSelection: (selection) => {
      const editor = live(getEditor);
      if (!editor) return;
      editor.setSelection(selection);
      editor.commands.scrollIntoView();
    },
    selectAll: () => live(getEditor)?.commands.selectAll(),
    toggleTaskList: () => live(getEditor)?.commands.toggleTaskList() ?? false,
    execMarkdownAction: (action, payload) => {
      const editor = live(getEditor);
      if (!editor) return false;

      if (action === "undo") return editor.commands.undo();
      if (action === "redo") return editor.commands.redo();

      if (editor.mode === "source") {
        const sourceInsertMap: Partial<Record<MarkdownToolbarAction, string>> = {
          h1: "# ",
          h2: "## ",
          h3: "### ",
          bold: "**bold**",
          italic: "*italic*",
          strike: "~~text~~",
          code: "`code`",
          quote: "> ",
          bulletList: "- ",
          orderedList: "1. ",
          taskList: "- [ ] ",
          codeBlock: "```\n\n```",
          divider: "\n---\n",
          table: "| Column 1 | Column 2 | Column 3 |\n| --- | --- | --- |\n|  |  |  |",
          link: `[link](${payload?.href || "https://"})`,
        };
        const snippet = sourceInsertMap[action];
        if (!snippet) return false;
        const ok = editor.commands.insertText(snippet);
        editor.focus();
        return ok;
      }

      let ok = false;
      switch (action) {
        case "h1":
          ok = editor.commands.toggleHeading({ level: 1 });
          break;
        case "h2":
          ok = editor.commands.toggleHeading({ level: 2 });
          break;
        case "h3":
          ok = editor.commands.toggleHeading({ level: 3 });
          break;
        case "bold":
          ok = editor.commands.toggleBold();
          break;
        case "italic":
          ok = editor.commands.toggleItalic();
          break;
        case "strike":
          ok = editor.commands.toggleStrike();
          break;
        case "code":
          ok = editor.commands.toggleCode();
          break;
        case "quote":
          ok = editor.commands.toggleBlockquote();
          break;
        case "bulletList":
          ok = editor.commands.toggleBulletList();
          break;
        case "orderedList":
          ok = editor.commands.toggleOrderedList();
          break;
        case "taskList":
          ok = editor.commands.toggleTaskList();
          break;
        case "codeBlock":
          ok = editor.commands.toggleCodeBlock();
          break;
        case "divider":
          ok = editor.commands.insertDivider();
          break;
        case "table":
          ok = editor.commands.insertTable({ rows: 3, cols: 3 });
          break;
        case "link":
          ok = payload?.href ? editor.commands.setLink({ href: payload.href }) : false;
          break;
        case "unlink":
          ok = editor.commands.unsetLink();
          break;
      }
      editor.focus();
      return ok;
    },
    isMarkdownActionActive: (action) => {
      const editor = live(getEditor);
      if (!editor || editor.mode === "source") return false;
      switch (action) {
        case "h1":
          return editor.isActive("heading", { level: 1 });
        case "h2":
          return editor.isActive("heading", { level: 2 });
        case "h3":
          return editor.isActive("heading", { level: 3 });
        case "bold":
          return editor.isActive("bold");
        case "italic":
          return editor.isActive("italic");
        case "strike":
          return editor.isActive("strike");
        case "code":
          return editor.isActive("code");
        case "quote":
          return editor.isActive("blockquote");
        case "bulletList":
          return editor.isActive("bulletList");
        case "orderedList":
          return editor.isActive("orderedList");
        case "taskList":
          return editor.isActive("taskList");
        case "codeBlock":
          return editor.isActive("codeBlock");
        case "link":
          return editor.isActive("link");
        default:
          return false;
      }
    },
  };
}
