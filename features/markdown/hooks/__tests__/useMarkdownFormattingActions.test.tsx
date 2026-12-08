import { useRef, useState } from "react";
import { act, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { applyMarkdownEditResult, useMarkdownFormattingActions } from "@/features/markdown/hooks/useMarkdownFormattingActions";
import { useMarkdownStore } from "@/features/markdown/store/useMarkdownStore";
import { useToastStore } from "@/store/useToastStore";
import { formatJson } from "@/services/formatting/jsonFormat";
import { formatXml } from "@/services/formatting/xmlFormat";
import type { TextFormatter } from "@/services/formatting/types";
import { FORMAT_UNCHANGED_MESSAGE } from "@/services/formatting/textFormats";

function Editor({ onReady }: { onReady: (setValue: (value: string) => void) => void }) {
  const [value, setValue] = useState("first\nsecond\nthird");
  onReady(setValue);
  return <textarea aria-label="Editor" value={value} onChange={(event) => setValue(event.target.value)} />;
}

describe("applyMarkdownEditResult", () => {
  it("commits the edit and restores the scroll position and selection before the next paint", () => {
    let setValue: (value: string) => void = () => undefined;
    render(<Editor onReady={(setter) => { setValue = setter; }} />);
    const textarea = screen.getByRole("textbox", { name: "Editor" }) as HTMLTextAreaElement;
    textarea.focus();
    textarea.scrollTop = 120;
    textarea.scrollLeft = 8;

    act(() => {
      applyMarkdownEditResult(textarea, { value: "first\n## second\nthird", selectionStart: 9, selectionEnd: 15 }, (value) => setValue(value));
      expect(textarea.value).toBe("first\n## second\nthird");
      expect(textarea.scrollTop).toBe(120);
      expect(textarea.scrollLeft).toBe(8);
      expect([textarea.selectionStart, textarea.selectionEnd]).toEqual([9, 15]);
    });
  });
});

function FormattingEditor() {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const value = useMarkdownStore(state => state.markdownText);
  const onChange = useMarkdownStore(state => state.setMarkdownText);
  const { applyTextFormat } = useMarkdownFormattingActions({ textareaRef, onChange });
  const button = (label: string, format: TextFormatter) => <button onClick={() => applyTextFormat(format)}>{label}</button>;
  return <>
    <textarea ref={textareaRef} aria-label="Editor" value={value} onChange={event => onChange(event.target.value)} />
    {button("JSON", formatJson)}
    {button("XML", formatXml)}
  </>;
}

describe("Markdown structured text actions", () => {
  beforeEach(() => {
    useMarkdownStore.setState({ markdownText: "", isLoaded: true, past: [], future: [], pendingUndoValue: null, canUndo: false, canRedo: false });
    useToastStore.setState({ activeToasts: [], queuedToasts: [] });
  });

  it("creates one undo step and preserves the scroll position and resulting selection", () => {
    const source = '# Fruit\n\n```json\n{"fruit":"apple"}\n```';
    useMarkdownStore.setState({ markdownText: source });
    render(<FormattingEditor />);
    const textarea = screen.getByRole("textbox", { name: "Editor" }) as HTMLTextAreaElement;
    const cursor = source.indexOf("apple");
    textarea.setSelectionRange(cursor, cursor + 2);
    textarea.scrollTop = 120;
    textarea.scrollLeft = 8;
    act(() => screen.getByRole("button", { name: "JSON" }).click());
    const expected = '# Fruit\n\n```json\n{\n  "fruit": "apple"\n}\n```';
    expect(textarea.value).toBe(expected);
    expect([textarea.scrollTop, textarea.scrollLeft]).toEqual([120, 8]);
    expect(textarea.value.slice(textarea.selectionStart, textarea.selectionEnd)).toBe('{\n  "fruit": "apple"\n}');
    expect(useMarkdownStore.getState().past).toEqual([source]);
    act(() => useMarkdownStore.getState().undoMarkdownText());
    expect(textarea.value).toBe(source);
    act(() => useMarkdownStore.getState().redoMarkdownText());
    expect(textarea.value).toBe(expected);
  });

  it("leaves text, undo state and selection intact when formatting cannot be applied", () => {
    const source = '# Fruit\n\n{"fruit":"apple",}';
    useMarkdownStore.setState({ markdownText: source });
    render(<FormattingEditor />);
    const textarea = screen.getByRole("textbox", { name: "Editor" }) as HTMLTextAreaElement;
    const cursor = source.indexOf("apple");
    textarea.setSelectionRange(cursor, cursor + 2);
    act(() => screen.getByRole("button", { name: "JSON" }).click());
    expect(textarea.value).toBe(source);
    expect([textarea.selectionStart, textarea.selectionEnd]).toEqual([cursor, cursor + 2]);
    expect(useMarkdownStore.getState().past).toEqual([]);
    expect(useToastStore.getState().activeToasts[0]).toMatchObject({ message: FORMAT_UNCHANGED_MESSAGE, tone: "info" });
    expect(useToastStore.getState().activeToasts.some(toast => toast.tone === "error")).toBe(false);
  });

  it("keeps all content in an unclosed block and gives a neutral response without an undo entry", () => {
    const source = '```json\n{"fruit":"apple"}\n// ```';
    useMarkdownStore.setState({ markdownText: source });
    render(<FormattingEditor />);
    const textarea = screen.getByRole("textbox", { name: "Editor" }) as HTMLTextAreaElement;
    const cursor = source.indexOf("apple");
    textarea.setSelectionRange(cursor, cursor);
    act(() => screen.getByRole("button", { name: "JSON" }).click());
    expect(textarea.value).toBe(source);
    expect([textarea.selectionStart, textarea.selectionEnd]).toEqual([cursor, cursor]);
    expect(useMarkdownStore.getState().past).toEqual([]);
    expect(useToastStore.getState().activeToasts[0]).toMatchObject({ message: FORMAT_UNCHANGED_MESSAGE, tone: "info" });
  });

  it("keeps empty code blocks unchanged with a neutral response", () => {
    const source = '```xml\n```';
    useMarkdownStore.setState({ markdownText: source });
    render(<FormattingEditor />);
    const textarea = screen.getByRole("textbox", { name: "Editor" }) as HTMLTextAreaElement;
    textarea.setSelectionRange(0, 0);
    act(() => screen.getByRole("button", { name: "XML" }).click());
    expect(textarea.value).toBe(source);
    expect(useMarkdownStore.getState().past).toEqual([]);
    expect(useToastStore.getState().activeToasts[0]).toMatchObject({ message: FORMAT_UNCHANGED_MESSAGE, tone: "info" });
  });

  it("reports duplicate keys even if the selected text is already formatted", () => {
    const source = '{\n  "fruit": "apple",\n  "fruit": "pear"\n}';
    useMarkdownStore.setState({ markdownText: source });
    render(<FormattingEditor />);
    const textarea = screen.getByRole("textbox", { name: "Editor" }) as HTMLTextAreaElement;
    textarea.setSelectionRange(0, source.length);
    act(() => screen.getByRole("button", { name: "JSON" }).click());
    expect(useToastStore.getState().activeToasts[0].message).toContain("duplicate property name");
    expect(useMarkdownStore.getState().past).toEqual([]);
  });
});
