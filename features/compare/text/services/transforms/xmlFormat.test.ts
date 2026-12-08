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

  it.each(['', 'lorem ipsum', '<fruit', '<fruit color="red></fruit>', '<fruit><!-- broken</fruit>', '<fruit><![CDATA[broken</fruit>', '<?xml version="1.0"'])('rejects unrecognizable or unterminated XML %j', source => {
    expect(() => formatXml(source)).toThrow(TextTransformError);
    expect(() => formatXml(source)).toThrow(/Invalid XML/);
  });

  it("limits input and expanded output", () => {
    expect(() => formatXml(' '.repeat(XML_INPUT_LIMIT + 1))).toThrow('XML larger than 5 MB cannot be formatted.');
    const depth = 200;
    expect(() => formatXml('<a>'.repeat(depth) + '<b/>'.repeat(55_000) + '</a>'.repeat(depth))).toThrow('The formatted XML would be larger than 20 MB.');
  });

  it("preserves entity declarations and references without expansion", () => {
    expect(formatXml('<!DOCTYPE fruit [<!ENTITY name "apple">]><fruit>&name;</fruit>').text).toBe('<!DOCTYPE fruit [<!ENTITY name "apple">]>\n<fruit>&name;</fruit>');
    expect(formatXml('<!DOCTYPE fruit SYSTEM "https://example.invalid/fruit.dtd"><fruit>&unknown;</fruit>').text).toBe('<!DOCTYPE fruit SYSTEM "https://example.invalid/fruit.dtd">\n<fruit>&unknown;</fruit>');
    expect(formatXml('<r><![CDATA[<!ENTITY x "raw">]]></r>').text).toBe('<r><![CDATA[<!ENTITY x "raw">]]></r>');
  });

  it.each([
    ['<fruit color=""red""><name>apple</name></fruit>', '<fruit color=""red"">\n  <name>apple</name>\n</fruit>'],
    ['<fruit label=""red > green"" empty=""><name>apple</name></fruit>', '<fruit label=""red > green"" empty="">\n  <name>apple</name>\n</fruit>'],
    ['<fruit color="""" other=""><name>apple</name></fruit>', '<fruit color="""" other="">\n  <name>apple</name>\n</fruit>'],
    ['<fruit>apple</fruit><fruit>pear</fruit>', '<fruit>apple</fruit>\n<fruit>pear</fruit>'],
    ['<fruits><fruit></fruits>', '<fruits>\n  <fruit>\n</fruits>'],
    ['<fruits><fruit/>', '<fruits>\n  <fruit/>'],
    ['<fruits><fruit/></pear></fruits>', '<fruits>\n  <fruit/>\n  </pear>\n</fruits>'],
    ['<fruits>\u00a0 <fruit>apple</fruit>\u00a0 </fruits>', '<fruits>\n  <fruit>apple</fruit>\n</fruits>'],
    ['<fruits>\r<fruit/>\r</fruits>\r', '<fruits>\r  <fruit/>\r</fruits>\r'],
  ])("formats recognizable markup without repairing its content %j", (source, expected) => {
    expect(formatXml(source).text).toBe(expected);
    expect(formatXml(expected).text).toBe(expected);
  });

  it("ignores xml:space text inside other attributes", () => {
    expect(formatXml('<fruits label=\'xml:space="preserve"\'><fruit/></fruits>').text).toBe('<fruits label=\'xml:space="preserve"\'>\n  <fruit/>\n</fruits>');
    expect(formatXml('<fruits xml:space="&#112;reserve"> <fruit/> </fruits>').text).toBe('<fruits xml:space="&#112;reserve"> <fruit/> </fruits>');
  });

  it("preserves meaningful text outside elements", () => {
    const source = 'Lorem <fruit>apple</fruit> ipsum';
    expect(formatXml(source).text).toBe(source);
  });
});
