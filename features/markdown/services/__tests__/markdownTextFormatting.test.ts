import { describe, expect, it } from "vitest";
import { formatMarkdownText } from "../markdownTextFormatting";
import { formatJson, minifyJson, sortJsonKeys } from "@/services/formatting/jsonFormat";
import { formatXml } from "@/services/formatting/xmlFormat";
import { TextTransformError } from "@/services/formatting/types";

describe("Markdown text formatting", () => {
  it("expands a partial selection to complete touched lines", () => {
    const value = '# Fruit\n\n{"fruit":"apple"}\n\nLorem ipsum';
    const start = value.indexOf("apple");
    const result = formatMarkdownText(value, start, start + 2, formatJson);
    expect(result.value).toBe('# Fruit\n\n{\n  "fruit": "apple"\n}\n\nLorem ipsum');
    expect(result.value.slice(result.selectionStart, result.selectionEnd)).toBe('{\n  "fruit": "apple"\n}');
  });

  it("excludes a following line when the selection ends at its start", () => {
    const value = '{"fruit":"apple"}\nLorem ipsum';
    expect(formatMarkdownText(value, 1, value.indexOf("Lorem"), formatJson).value).toBe('{\n  "fruit": "apple"\n}\nLorem ipsum');
  });

  it("formats only the current line outside a code block", () => {
    const value = '# Fruit\n\n{"fruit":"apple"}\n\n{"fruit":"pear"}';
    const cursor = value.indexOf("apple");
    expect(formatMarkdownText(value, cursor, cursor, formatJson).value).toBe('# Fruit\n\n{\n  "fruit": "apple"\n}\n\n{"fruit":"pear"}');
  });

  it.each(["```", "~~~~"])("formats the current code block with %s fences and preserves its info string", fence => {
    const value = `# Fruit\n\n${fence}json fruit-example\n{"fruit":"apple"}\n${fence}\n\nEnd`;
    const cursor = value.indexOf("apple");
    expect(formatMarkdownText(value, cursor, cursor, formatJson).value).toBe(`# Fruit\n\n${fence}json fruit-example\n{\n  "fruit": "apple"\n}\n${fence}\n\nEnd`);
  });

  it("ignores fence delimiters inside a longer fenced block", () => {
    const value = '````xml\n<fruit><code>```</code></fruit>\n````';
    const cursor = value.indexOf("<code>");
    expect(formatMarkdownText(value, cursor, cursor, formatXml).value).toBe('````xml\n<fruit>\n  <code>```</code>\n</fruit>\n````');
  });

  it.each([0, 1])("formats selected fence lines without passing them to the formatter with boundary offset %i", offset => {
    const value = '```json\n{"fruit":"apple"}\n```';
    const result = formatMarkdownText(value, offset, value.length - offset, formatJson);
    expect(result.value).toBe('```json\n{\n  "fruit": "apple"\n}\n```');
  });

  it.each([
    ['  ```json\n  {"fruit":"apple"}\n  ```', '  ```json\n  {\n    "fruit": "apple"\n  }\n  ```'],
    ['> ```json\n> {"fruit":"apple"}\n> ```', '> ```json\n> {\n>   "fruit": "apple"\n> }\n> ```'],
    ['- ```json\n  {"fruit":"apple"}\n  ```', '- ```json\n  {\n    "fruit": "apple"\n  }\n  ```'],
    ['    {"fruit":"apple"}', '    {\n      "fruit": "apple"\n    }'],
    ['```json\n{"fruit":"apple"}\n', '```json\n{\n  "fruit": "apple"\n}\n'],
    ['```json\n{"fruit":"apple"}', '```json\n{\n  "fruit": "apple"\n}'],
  ])("preserves code containers and does not invent a closing fence %j", (value, expected) => {
    const cursor = value.indexOf("apple");
    const result = formatMarkdownText(value, cursor, cursor, formatJson);
    expect(result.value).toBe(expected);
    expect(formatMarkdownText(result.value, result.selectionStart, result.selectionEnd, formatJson).value).toBe(expected);
  });

  it("keeps partial code selections scoped instead of expanding to the whole block", () => {
    const value = '```json\n{\n"fruit":"apple"\n}\n```';
    const cursor = value.indexOf("fruit");
    expect(() => formatMarkdownText(value, cursor, cursor + 2, formatJson)).toThrow(TextTransformError);
    expect(formatMarkdownText(value, cursor, cursor, formatJson).value).toBe('```json\n{\n  "fruit": "apple"\n}\n```');
  });

  it("rejects selections across code blocks or surrounding prose", () => {
    const value = '# Fruit\n\n```json\n{"fruit":"apple"}\n```\n\n```json\n{"fruit":"pear"}\n```';
    expect(() => formatMarkdownText(value, 0, value.length, formatJson)).toThrow("Select one JSON or XML fragment");
    expect(() => formatMarkdownText(value, value.indexOf("```"), value.length, formatJson)).toThrow("Select one JSON or XML fragment");
  });

  it("formats permissive XML fragments without altering quotes", () => {
    const value = '```xml\n<fruit color=""red""><name>apple</name></fruit>\n```';
    const cursor = value.indexOf("name");
    expect(formatMarkdownText(value, cursor, cursor + 1, formatXml).value).toBe('```xml\n<fruit color=""red"">\n  <name>apple</name>\n</fruit>\n```');
  });

  it.each([
    ['-     {"fruit":"apple"}', '-     {\n        "fruit": "apple"\n      }'],
    ['1.     {"fruit":"apple"}', '1.     {\n         "fruit": "apple"\n       }'],
    ['> -     {"fruit":"apple"}', '> -     {\n>         "fruit": "apple"\n>       }'],
    ['- -     {"fruit":"apple"}', '- -     {\n          "fruit": "apple"\n        }'],
  ])("keeps one list item when indented code starts beside its marker %j", (value, expected) => {
    const cursor = value.indexOf("apple");
    const result = formatMarkdownText(value, cursor, cursor, formatJson);
    expect(result.value).toBe(expected);
    expect(formatMarkdownText(result.value, result.selectionStart, result.selectionEnd, formatJson).value).toBe(expected);
  });

  it.each(["```", "~~~"])("keeps a comment ending in %s inside an unclosed code block", fence => {
    const value = `${fence}json\n{"fruit":"apple"}\n// ${fence}`;
    const cursor = value.indexOf("apple");
    expect(() => formatMarkdownText(value, cursor, cursor, formatJson)).toThrow("comments are not allowed");
  });

  it("keeps an XML comment containing a fence marker in the formatting target", () => {
    const value = '```xml\n<fruit><name>apple</name></fruit>\n<!-- ```';
    const cursor = value.indexOf("apple");
    expect(() => formatMarkdownText(value, cursor, cursor, formatXml)).toThrow("unterminated markup");
  });

  it.each(['```json\n```', '```json\n\n```', '```json\n'])("finds no content to format in an empty code block %j", value => {
    expect(() => formatMarkdownText(value, 0, 0, formatJson)).toThrow("There is no code to format");
  });

  it("preserves mixed XML text when a plain fragment has surrounding indentation", () => {
    const value = '  <p>Lorem\n    <b>ipsum</b> dolor.\n  </p>';
    expect(formatMarkdownText(value, 1, value.length - 1, formatXml).value).toBe(value);
    const withBlankLine = '  <p>Lorem\n\n    <b>ipsum</b> dolor.\n  </p>';
    expect(formatMarkdownText(withBlankLine, 0, withBlankLine.length, formatXml).value).toBe(withBlankLine.slice(2));
  });

  it("formats a selected plain JSON fragment even when Markdown parses its inner indentation as code", () => {
    const value = '# Fruit\n\n{\n\n    "fruit":"apple"\n\n}\n\nLorem ipsum';
    expect(formatMarkdownText(value, value.indexOf("{"), value.indexOf("}") + 1, formatJson).value).toBe('# Fruit\n\n{\n  "fruit": "apple"\n}\n\nLorem ipsum');
  });

  it("supports advanced JSON operations and preserves large numbers and warnings", () => {
    const value = '```json\n{"pear":9007199254740993,"apple":1,"apple":2}\n```';
    const cursor = value.indexOf("pear");
    const sorted = formatMarkdownText(value, cursor, cursor, sortJsonKeys);
    expect(sorted.value).toBe('```json\n{\n  "apple": 1,\n  "apple": 2,\n  "pear": 9007199254740993\n}\n```');
    expect(sorted.warning).toContain("duplicate property name");
    const minified = formatMarkdownText(sorted.value, sorted.selectionStart, sorted.selectionEnd, minifyJson);
    expect(minified.value).toBe('```json\n{"apple":1,"apple":2,"pear":9007199254740993}\n```');
  });

  it("preserves CRLF outside and inside the formatted block", () => {
    const value = '# Fruit\r\n\r\n```json\r\n{"fruit":"apple"}\r\n```\r\n';
    const cursor = value.indexOf("apple");
    expect(formatMarkdownText(value, cursor, cursor, formatJson).value).toBe('# Fruit\r\n\r\n```json\r\n{\r\n  "fruit": "apple"\r\n}\r\n```\r\n');
  });

  it("does not consume the next line from an empty first line", () => {
    expect(() => formatMarkdownText('\n{"fruit":"apple"}', 0, 0, formatJson)).toThrow("there is no JSON");
  });
});
