import { TextTransformError } from "./textTransforms";

export const XML_INPUT_LIMIT = 5 * 1024 * 1024;
export const XML_OUTPUT_LIMIT = 20 * 1024 * 1024;

interface XmlPart {
  start: number;
  end: number;
  open?: string;
  close?: string;
  children?: XmlPart[];
  preserve?: boolean;
  preserveSpace?: boolean;
}

function markupEnd(source: string, start: number): number {
  const terminator = source.startsWith("<!--", start) ? "-->"
    : source.startsWith("<![CDATA[", start) ? "]]>"
      : source.startsWith("<?", start) ? "?>" : null;
  if (terminator) {
    const end = source.indexOf(terminator, start + 2);
    if (end < 0) throw new TextTransformError("Invalid XML: unterminated markup.");
    return end + terminator.length;
  }
  let quote = "", brackets = 0;
  for (let index = start + 1; index < source.length; index++) {
    const character = source[index];
    if (quote) {
      if (character === quote) quote = "";
    } else if (character === '"' || character === "'") quote = character;
    else if (source.startsWith("<!--", index)) {
      const end = source.indexOf("-->", index + 4);
      if (end < 0) throw new TextTransformError("Invalid XML: unterminated comment.");
      index = end + 2;
    }
    else if (source.startsWith("<?", index)) {
      const end = source.indexOf("?>", index + 2);
      if (end < 0) throw new TextTransformError("Invalid XML: unterminated processing instruction.");
      index = end + 1;
    }
    else if (character === "[") brackets++;
    else if (character === "]") brackets--;
    else if (character === ">" && !brackets) return index + 1;
  }
  throw new TextTransformError("Invalid XML: unterminated markup.");
}

export function formatXml(source: string): { text: string } {
  if (source.length > XML_INPUT_LIMIT) throw new TextTransformError("XML larger than 5 MB cannot be formatted.");
  for (let cursor = source.indexOf("<"); cursor >= 0;) {
    const end = markupEnd(source, cursor);
    if (source.startsWith("<!DOCTYPE", cursor) && /<!ENTITY\s/u.test(source.slice(cursor, end))) {
      throw new TextTransformError("XML entity declarations are not supported.");
    }
    cursor = source.indexOf("<", end);
  }
  const document = new DOMParser().parseFromString(source, "application/xml");
  const root = document.documentElement;
  if (!root || (root.localName === "parsererror" && root.namespaceURI === "http://www.mozilla.org/newlayout/xml/parsererror.xml")) {
    const detail = root?.textContent?.trim().slice(0, 400);
    throw new TextTransformError(detail ? `Invalid XML: ${detail}` : "Invalid XML: there is no document to format.");
  }
  const elements = document.getElementsByTagName("*");
  let elementIndex = 0;
  const parts: XmlPart[] = [];
  const stack: XmlPart[] = [];
  let index = source.charCodeAt(0) === 0xFEFF ? 1 : 0;
  while (index < source.length) {
    const parent = stack[stack.length - 1];
    if (source[index] !== "<") {
      const next = source.indexOf("<", index);
      const end = next < 0 ? source.length : next;
      if (parent && /[^\t\r\n ]/u.test(source.slice(index, end))) parent.preserve = true;
      if (parent) parent.children!.push({ start: index, end });
      index = end;
      continue;
    }
    const end = markupEnd(source, index);
    const raw = source.slice(index, end);
    if (raw.startsWith("</")) {
      const element = stack.pop()!;
      element.close = raw;
      element.end = end;
    } else {
      const part: XmlPart = { start: index, end };
      (parent?.children ?? parts).push(part);
      if (raw.startsWith("<![CDATA[") && parent) parent.preserve = true;
      if (!raw.startsWith("<!") && !raw.startsWith("<?")) {
        const element = elements[elementIndex++];
        const space = element.getAttributeNS("http://www.w3.org/XML/1998/namespace", "space");
        part.preserveSpace = space === "preserve" || (space !== "default" && parent?.preserveSpace === true);
        part.preserve = part.preserveSpace;
        if (!raw.endsWith("/>")) {
          part.open = raw;
          part.children = [];
          stack.push(part);
        }
      }
    }
    index = end;
  }
  const lineEnding = source.includes("\r\n") ? "\r\n" : "\n";
  const output: string[] = [];
  let size = 0;
  const write = (raw: string, depth: number) => {
    const line = "  ".repeat(depth) + raw;
    size += line.length + lineEnding.length;
    if (size > XML_OUTPUT_LIMIT) throw new TextTransformError("The formatted XML would be larger than 20 MB.");
    output.push(line);
  };
  const pending = parts.slice().reverse().map(part => ({ part, depth: 0, closing: false }));
  while (pending.length) {
    const { part, depth, closing } = pending.pop()!;
    if (closing) {
      write(part.close!, depth);
    } else if (!part.children || part.preserve || part.children.every(child => source[child.start] !== "<")) {
      write(source.slice(part.start, part.end), depth);
    } else {
      write(part.open!, depth);
      pending.push({ part, depth, closing: true });
      for (let childIndex = part.children.length - 1; childIndex >= 0; childIndex--) {
        const child = part.children[childIndex];
        if (source[child.start] === "<") pending.push({ part: child, depth: depth + 1, closing: false });
      }
    }
  }
  const trailing = /(?:\r\n|\r|\n)[\t\r\n ]*$/u.test(source) ? lineEnding : "";
  return { text: output.join(lineEnding) + trailing };
}
