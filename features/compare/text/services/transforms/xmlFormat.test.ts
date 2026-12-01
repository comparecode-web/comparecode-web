import { describe, expect, it } from "vitest";
import { formatXml, XML_INPUT_LIMIT } from "./xmlFormat";
import { TextTransformError } from "./textTransforms";

describe("XML formatting", () => {
  it("indents XML while preserving attribute lexemes, namespaces and order", () => {
    const source = '<?xml version="1.0"?><r xmlns:x="urn:test" z=\'1\' a="2"><x:item value="a &amp; b"/><other>value</other></r>';
    expect(formatXml(source).text).toBe('<?xml version="1.0"?>\n<r xmlns:x="urn:test" z=\'1\' a="2">\n  <x:item value="a &amp; b"/>\n  <other>value</other>\n</r>');
  });

  it("preserves mixed text, whitespace-only leaf content, CDATA and xml:space", () => {
    const source = '<root><p>Hello <strong>world</strong>!</p><empty>  </empty><code><![CDATA[<a>  raw\ntext]]></code><keep xml:space="preserve"> <a/>\n <b/> </keep></root>';
    const result = formatXml(source).text;
    expect(result).toContain('  <p>Hello <strong>world</strong>!</p>');
    expect(result).toContain('  <empty>  </empty>');
    expect(result).toContain('  <code><![CDATA[<a>  raw\ntext]]></code>');
    expect(result).toContain('  <keep xml:space="preserve"> <a/>\n <b/> </keep>');
    expect(formatXml(result).text).toBe(result);
  });

  it("keeps comments, processing instructions, declarations and line ending style", () => {
    const source = '\uFEFF<?xml version="1.0"?>\r\n<!DOCTYPE root [<!ELEMENT root ANY>]><root><!-- a > b --><?task value?><child/></root>\r\n';
    expect(formatXml(source).text).toBe('<?xml version="1.0"?>\r\n<!DOCTYPE root [<!ELEMENT root ANY>]>\r\n<root>\r\n  <!-- a > b -->\r\n  <?task value?>\r\n  <child/>\r\n</root>\r\n');
  });

  it("accepts a user element named parsererror", () => {
    expect(formatXml('<parsererror><child/></parsererror>').text).toBe('<parsererror>\n  <child/>\n</parsererror>');
  });

  it.each(['', '<root>', '<a/><b/>', '<a bad="x></a>', '<a>&unknown;</a>', '<a><b></a>', '<a><!-- broken</a>'])('rejects invalid XML %j', source => {
    expect(() => formatXml(source)).toThrow(TextTransformError);
    expect(() => formatXml(source)).toThrow(/Invalid XML/);
  });

  it("limits input and expanded output", () => {
    expect(() => formatXml(' '.repeat(XML_INPUT_LIMIT + 1))).toThrow('XML larger than 5 MB cannot be formatted.');
    const depth = 200;
    expect(() => formatXml('<a>'.repeat(depth) + '<b/>'.repeat(55_000) + '</a>'.repeat(depth))).toThrow('The formatted XML would be larger than 20 MB.');
  });

  it("rejects entity declarations before expansion while preserving declaration-like CDATA", () => {
    expect(() => formatXml('<!DOCTYPE r [<!ENTITY x "expanded">]><r>&x;</r>')).toThrow('XML entity declarations are not supported.');
    expect(formatXml('<r><![CDATA[<!ENTITY x "raw">]]></r>').text).toBe('<r><![CDATA[<!ENTITY x "raw">]]></r>');
  });
});
