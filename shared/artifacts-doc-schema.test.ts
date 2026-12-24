// @vitest-environment happy-dom
import { Editor, type JSONContent } from "@tiptap/core";
import { TextSelection } from "@tiptap/pm/state";
import { describe, expect, it } from "vitest";
import { docExtensions } from "./artifacts-doc-schema";

const para = (text?: string): JSONContent => ({ type: "paragraph", ...(text ? { content: [{ type: "text", text }] } : {}) });
const list = (...items: JSONContent[][]): JSONContent => ({ type: "doc", content: [{ type: "bulletList", content: items.map((content) => ({ type: "listItem", content })) }] });

/** Presses the keys with the caret at the start of the last textblock, and returns the document as a short outline. */
function press(doc: JSONContent, ...keys: string[]): string {
  const editor = new Editor({ extensions: docExtensions(), content: doc });
  let caret = 0;
  editor.state.doc.descendants((node, pos) => {
    if (node.isTextblock) caret = pos + 1;
  });
  editor.view.dispatch(editor.state.tr.setSelection(TextSelection.create(editor.state.doc, caret)));
  for (const key of keys) editor.commands.keyboardShortcut(key);
  const outline = (node: JSONContent): string => node.type === "text" ? JSON.stringify(node.text) : `${node.type}(${(node.content ?? []).map(outline).join(" ")})`;
  const out = (editor.getJSON().content ?? []).map(outline).join(" ");
  editor.destroy();
  return out;
}

describe("lists around code blocks in a doc artifact", () => {
  const codeInItem = list([para("a"), { type: "codeBlock" }]);
  const emptyItem = list([para("a")], [para()]);

  it("Enter in an empty code block inside a list item adds a line to the code", () => {
    expect(press(codeInItem, "Enter")).toBe('bulletList(listItem(paragraph("a") codeBlock("\\n"))) paragraph()');
  });

  it("Backspace in an empty code block inside a list item removes the code block", () => {
    expect(press(codeInItem, "Backspace")).toBe('bulletList(listItem(paragraph("a"))) paragraph() paragraph()');
  });

  it("Enter in an empty list item ends the list", () => {
    expect(press(emptyItem, "Enter")).toBe('bulletList(listItem(paragraph("a"))) paragraph() paragraph()');
  });

  it("Backspace in an empty list item lifts it out of the list", () => {
    expect(press(emptyItem, "Backspace")).toBe('bulletList(listItem(paragraph("a"))) paragraph() paragraph()');
  });
});
