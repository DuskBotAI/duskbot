import { useEffect, useRef } from "react";
import { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands";
import { html } from "@codemirror/lang-html";
import { javascript } from "@codemirror/lang-javascript";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { Compartment, EditorState, type Extension } from "@codemirror/state";
import { EditorView, highlightActiveLine, highlightActiveLineGutter, keymap, lineNumbers } from "@codemirror/view";
import { tags as t } from "@lezer/highlight";

import { useTheme, type Theme } from "../lib/theme";

export type CodeLanguage = "html" | "tsx";

export interface CodeViewProps {
  value: string;
  language: CodeLanguage;
  onChange?: (value: string) => void;
  onSave?: () => void;
  readOnly?: boolean;
  label: string;
}

const INKS: Record<Theme, { keyword: string; string: string; fn: string; constant: string; comment: string; tag: string; attr: string }> = {
  light: { keyword: "#b3003f", string: "#7a6fc4", fn: "#c25a35", constant: "#206595", comment: "#1c1c1c8a", tag: "#b3003f", attr: "#206595" },
  dark: { keyword: "#ff7b72", string: "#a5d6ff", fn: "#d2a8ff", constant: "#79c0ff", comment: "#f5f5f57a", tag: "#7ee787", attr: "#79c0ff" },
};

function highlight(theme: Theme): Extension {
  const c = INKS[theme];
  return syntaxHighlighting(HighlightStyle.define([
    { tag: [t.keyword, t.controlKeyword, t.operatorKeyword, t.modifier, t.definitionKeyword], color: c.keyword },
    { tag: [t.string, t.special(t.string), t.regexp], color: c.string },
    { tag: [t.function(t.variableName), t.function(t.propertyName)], color: c.fn },
    { tag: [t.number, t.bool, t.null, t.atom, t.typeName, t.className, t.constant(t.variableName)], color: c.constant },
    { tag: [t.comment, t.lineComment, t.blockComment], color: c.comment },
    { tag: [t.tagName, t.angleBracket], color: c.tag },
    { tag: [t.attributeName, t.propertyName], color: c.attr },
  ]));
}

const chrome = EditorView.theme({
  "&": { height: "100%", backgroundColor: "var(--color-panel)", color: "var(--color-ink)", fontSize: "13px" },
  "&.cm-focused": { outline: "none" },
  ".cm-scroller": { fontFamily: "var(--font-mono)", lineHeight: "20px", paddingBlock: "16px 64px" },
  ".cm-content": { caretColor: "var(--color-ink)", paddingInlineEnd: "24px" },
  ".cm-cursor, .cm-dropCursor": { borderLeftColor: "var(--color-ink)" },
  "&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection": { backgroundColor: "color-mix(in srgb, var(--color-accent) 22%, transparent) !important" },
  ".cm-gutters": { backgroundColor: "var(--color-panel)", color: "color-mix(in srgb, var(--color-ink) 32%, transparent)", border: "none", fontSize: "12px", paddingInlineStart: "12px" },
  ".cm-lineNumbers .cm-gutterElement": { paddingInline: "8px 12px", fontVariantNumeric: "tabular-nums" },
  ".cm-activeLine": { backgroundColor: "color-mix(in srgb, var(--color-ink) 3%, transparent)" },
  ".cm-activeLineGutter": { backgroundColor: "transparent", color: "var(--color-ink-secondary)" },
});

const languageOf = (language: CodeLanguage) => (language === "html" ? html() : javascript({ jsx: true, typescript: true }));

export function CodeView({ value, language, onChange, onSave, readOnly, label }: CodeViewProps) {
  const { theme } = useTheme();
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const handlers = useRef({ onChange, onSave });
  handlers.current = { onChange, onSave };
  const parts = useRef({ lang: new Compartment(), look: new Compartment(), edit: new Compartment(), name: new Compartment() });

  useEffect(() => {
    const p = parts.current;
    const editor = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        doc: value,
        extensions: [
          lineNumbers(),
          highlightActiveLineGutter(),
          highlightActiveLine(),
          history(),
          keymap.of([
            { key: "Mod-s", preventDefault: true, run: () => { handlers.current.onSave?.(); return true; } },
            indentWithTab,
            ...defaultKeymap,
            ...historyKeymap,
          ]),
          chrome,
          p.lang.of(languageOf(language)),
          p.look.of(highlight(theme)),
          p.edit.of([EditorState.readOnly.of(!!readOnly), EditorView.editable.of(!readOnly)]),
          p.name.of(EditorView.contentAttributes.of({ "aria-label": label })),
          EditorState.tabSize.of(2),
          EditorView.updateListener.of((u) => { if (u.docChanged) handlers.current.onChange?.(u.state.doc.toString()); }),
        ],
      }),
    });
    view.current = editor;
    return () => { editor.destroy(); view.current = null; };
  }, []);

  useEffect(() => {
    const editor = view.current;
    if (editor && editor.state.doc.toString() !== value) editor.dispatch({ changes: { from: 0, to: editor.state.doc.length, insert: value } });
  }, [value]);
  useEffect(() => { view.current?.dispatch({ effects: parts.current.lang.reconfigure(languageOf(language)) }); }, [language]);
  useEffect(() => { view.current?.dispatch({ effects: parts.current.look.reconfigure(highlight(theme)) }); }, [theme]);
  useEffect(() => {
    view.current?.dispatch({ effects: parts.current.edit.reconfigure([EditorState.readOnly.of(!!readOnly), EditorView.editable.of(!readOnly)]) });
  }, [readOnly]);
  useEffect(() => { view.current?.dispatch({ effects: parts.current.name.reconfigure(EditorView.contentAttributes.of({ "aria-label": label })) }); }, [label]);

  return <div ref={host} data-code-view className="h-full overflow-hidden bg-panel" />;
}
