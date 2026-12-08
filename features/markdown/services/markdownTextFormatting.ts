import { unified } from "unified";
import remarkParse from "remark-parse";
import { getTouchedLineRange, type MarkdownCommandResult } from "./markdownEditorCommands";
import { TextTransformError, type TextFormatter } from "@/services/formatting/types";

interface SourceLine {
  start: number;
  end: number;
  text: string;
}

interface MarkdownNode {
  type: string;
  value?: string;
  children?: MarkdownNode[];
  position?: { start: { line: number; offset: number }; end: { line: number; offset: number } };
}

interface CodeRange {
  fenced: boolean;
  first: number;
  last: number;
  contentFirst: number;
  contentLast: number;
  values: string[];
}

const parser = unified().use(remarkParse);

function getCodeRanges(value: string, lines: SourceLine[]): CodeRange[] {
  const pending = [parser.parse(value) as MarkdownNode];
  const ranges: CodeRange[] = [];
  while (pending.length) {
    const node = pending.pop()!;
    if (node.type !== "code" || !node.position) {
      for (const child of node.children ?? []) pending.push(child);
      continue;
    }
    const first = node.position.start.line - 1;
    const last = node.position.end.line - 1;
    const opening = /^(`{3,}|~{3,})/u.exec(value.slice(node.position.start.offset, lines[first].end));
    const closing = opening && /(?:^|[\t >])(`{3,}|~{3,})[\t ]*$/u.exec(lines[last].text);
    const hasClosing = closing && last > first && closing[1][0] === opening![1][0] && closing[1].length >= opening![1].length;
    const values = (node.value ?? "").split("\n");
    const contentFirst = first + (opening ? 1 : 0);
    ranges.push({
      fenced: opening !== null,
      first, last,
      contentFirst,
      contentLast: Math.min(last - (hasClosing ? 1 : 0), contentFirst + values.length - 1),
      values
    });
  }
  return ranges;
}

export function formatMarkdownText(value: string, start: number, end: number, format: TextFormatter): MarkdownCommandResult & { warning?: string } {
  start = Math.max(0, Math.min(start, value.length));
  end = Math.max(start, Math.min(end, value.length));
  const touched = getTouchedLineRange(value, start, end);
  let offset = 0;
  const lines = value.split("\n").map(raw => {
    const text = raw.endsWith("\r") ? raw.slice(0, -1) : raw;
    const line = { start: offset, end: offset + text.length, text };
    offset += raw.length + 1;
    return line;
  });
  let first = lines.findIndex(line => line.start === touched.start);
  let last = first;
  while (last + 1 < lines.length && lines[last + 1].start <= touched.end) last++;
  const blocks = getCodeRanges(value, lines).filter(block => block.first <= last && block.last >= first);
  const fencedBlocks = blocks.filter(block => block.fenced);
  if (fencedBlocks.length > 1 || fencedBlocks.some(block => first < block.first || last > block.last)) {
    throw new TextTransformError("Select one JSON or XML fragment, or the contents of one code block.");
  }
  const block = fencedBlocks[0] ?? blocks.find(block => block.first <= first && block.last >= last);
  if (block) {
    if (start === end) {
      first = block.contentFirst;
      last = block.contentLast;
    } else {
      first = Math.max(first, block.contentFirst);
      last = Math.min(last, block.contentLast);
    }
  }
  if (first > last) throw new TextTransformError("There is no code to format in this selection.");
  const sourceLines = lines.slice(first, last + 1);
  let content = block ? block.values.slice(first - block.contentFirst, last - block.contentFirst + 1) : sourceLines.map(line => line.text);
  let prefix = sourceLines.find(line => line.text.trim())?.text.match(/^[\t ]*/u)?.[0] ?? "";
  if (block) {
    const relative = sourceLines.findIndex((line, index) => content[index]?.trim() && line.text.endsWith(content[index]));
    if (relative >= 0) prefix = sourceLines[relative].text.slice(0, sourceLines[relative].text.length - content[relative].length);
    else prefix = "";
    if (content.length !== sourceLines.length || sourceLines.some((line, index) => !line.text.endsWith(content[index]))) {
      throw new TextTransformError("This code block's indentation could not be preserved. Select a plain JSON or XML fragment instead.");
    }
  } else {
    for (const line of content) {
      while (prefix && !line.startsWith(prefix)) prefix = prefix.slice(0, -1);
    }
    content = content.map(line => line.slice(prefix.length));
  }
  const lineEnding = value.match(/\r\n|\n/u)?.[0] ?? "\n";
  const result = format(content.join(lineEnding));
  const replacement = result.text.split(/\r\n|\r|\n/u).map(line => prefix + line).join(lineEnding);
  const rangeStart = lines[first].start;
  const rangeEnd = lines[last].end;
  return {
    value: value.slice(0, rangeStart) + replacement + value.slice(rangeEnd),
    selectionStart: rangeStart,
    selectionEnd: rangeStart + replacement.length,
    warning: result.warning
  };
}
