import { TextTransformError } from "./textTransforms";

export const XML_INPUT_LIMIT = 5 * 1024 * 1024;
export const XML_OUTPUT_LIMIT = 20 * 1024 * 1024;

interface XmlPart {
  start: number;
  end: number;
  name?: string;
  open?: string;
  close?: string;
  children?: XmlPart[];
  preserve?: boolean;
  preserveSpace?: boolean;
}

function quotedEnd(source: string, start: number): number {
  const quote = source[start];
  const doubled = source[start + 1] === quote && /[^\s/>]/u.test(source[start + 2] ?? " ");
  const delimiter = doubled ? quote + quote : quote;
  const end = source.indexOf(delimiter, start + delimiter.length);
  if (end < 0) throw new TextTransformError("Invalid XML: unterminated attribute value.");
  return end + delimiter.length;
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
  let brackets = 0;
  for (let index = start + 1; index < source.length; index++) {
    const character = source[index];
    if (character === '"' || character === "'") index = quotedEnd(source, index) - 1;
    else if (source.startsWith("<!--", index)) {
      const end = source.indexOf("-->", index + 4);
      if (end < 0) throw new TextTransformError("Invalid XML: unterminated comment.");
      index = end + 2;
    } else if (source.startsWith("<?", index)) {
      const end = source.indexOf("?>", index + 2);
      if (end < 0) throw new TextTransformError("Invalid XML: unterminated processing instruction.");
      index = end + 1;
    } else if (character === "[") brackets++;
    else if (character === "]") brackets--;
    else if (character === ">" && brackets === 0) return index + 1;
  }
  throw new TextTransformError("Invalid XML: unterminated markup.");
}

function spaceAttribute(raw: string): string | undefined {
  const attributes = /([^\s=<>/]+)\s*=\s*/gy;
  let index = raw.search(/\s/u);
  while (index >= 0 && index < raw.length) {
    while (/\s/u.test(raw[index] ?? "")) index++;
    attributes.lastIndex = index;
    const match = attributes.exec(raw);
    if (!match) return undefined;
    index = attributes.lastIndex;
    const quote = raw[index];
    if (quote !== '"' && quote !== "'") return undefined;
    const end = quotedEnd(raw, index);
    if (match[1] === "xml:space") return raw.slice(index + 1, end - 1);
    index = end;
  }
  return undefined;
}

export function formatXml(source: string): { text: string } {
  if (source.length > XML_INPUT_LIMIT) throw new TextTransformError("XML larger than 5 MB cannot be formatted.");
  const root: XmlPart = { start: 0, end: source.length, children: [] };
  const stack: XmlPart[] = [];
  const positions = new Map<string, number[]>();
  const pop = () => {
    const part = stack.pop()!;
    positions.get(part.name!)!.pop();
    return part;
  };
  let index = source.charCodeAt(0) === 0xFEFF ? 1 : 0;
  let elements = 0;
  while (index < source.length) {
    const parent = stack[stack.length - 1] ?? root;
    if (source[index] !== "<") {
      const next = source.indexOf("<", index);
      const end = next < 0 ? source.length : next;
      if (/\S/u.test(source.slice(index, end))) parent.preserve = true;
      parent.children!.push({ start: index, end });
      index = end;
      continue;
    }
    const end = markupEnd(source, index);
    const raw = source.slice(index, end);
    const closing = /^<\/([^\s<>/]+)\s*>$/u.exec(raw);
    const opening = /^<([^\s<>!?/]+)/u.exec(raw);
    if (closing && positions.get(closing[1])?.length) {
      const matching = positions.get(closing[1])!.at(-1)!;
      while (stack.length - 1 > matching) pop().end = index;
      const part = pop();
      part.close = raw;
      part.end = end;
    } else {
      const part: XmlPart = { start: index, end };
      parent.children!.push(part);
      if (raw.startsWith("<![CDATA[")) parent.preserve = true;
      if (opening) {
        elements++;
        const space = spaceAttribute(raw);
        part.preserveSpace = space !== undefined ? space !== "default" : parent.preserveSpace;
        part.preserve = part.preserveSpace;
        if (!/\/\s*>$/u.test(raw)) {
          part.name = opening[1];
          part.open = raw;
          part.children = [];
          const matches = positions.get(part.name) ?? [];
          matches.push(stack.length);
          positions.set(part.name, matches);
          stack.push(part);
        }
      }
    }
    index = end;
  }
  while (stack.length) pop().end = source.length;
  if (!elements) throw new TextTransformError("Invalid XML: there are no elements to format.");
  if (root.preserve) return { text: source };
  const lineEnding = source.match(/\r\n|\r|\n/u)?.[0] ?? "\n";
  const trailing = /(?:\r\n|\r|\n)\s*$/u.test(source) ? lineEnding : "";
  const output: string[] = [];
  let size = trailing.length;
  const write = (raw: string, depth: number) => {
    size += depth * 2 + raw.length + (output.length ? lineEnding.length : 0);
    if (size > XML_OUTPUT_LIMIT) throw new TextTransformError("The formatted XML would be larger than 20 MB.");
    output.push("  ".repeat(depth) + raw);
  };
  const pending = root.children!.slice().reverse().map(part => ({ part, depth: 0, closing: false }));
  while (pending.length) {
    const { part, depth, closing } = pending.pop()!;
    if (closing) write(part.close!, depth);
    else if (source[part.start] !== "<") continue;
    else if (part.open && !part.close && !part.preserve && part.children!.every(child => source[child.start] !== "<")) write(part.open, depth);
    else if (!part.children || part.preserve || part.children.every(child => source[child.start] !== "<")) {
      write(source.slice(part.start, part.end), depth);
    } else {
      write(part.open!, depth);
      if (part.close) pending.push({ part, depth, closing: true });
      for (let childIndex = part.children.length - 1; childIndex >= 0; childIndex--) {
        pending.push({ part: part.children[childIndex], depth: depth + 1, closing: false });
      }
    }
  }
  return { text: output.join(lineEnding) + trailing };
}
