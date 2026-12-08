import { expect, test, type Page } from "@playwright/test";

const original = (page: Page) => page.getByRole("textbox", { name: "Paste original text..." });
const modified = (page: Page) => page.getByRole("textbox", { name: "Paste modified text..." });

async function choose(page: Page, action: string) {
  await page.getByRole("button", { name: "Transform original text", exact: true }).filter({ visible: true }).click();
  await page.getByRole("menuitem", { name: action, exact: true }).click();
}

test.beforeEach(async ({ page }) => {
  await page.goto("/text");
});

test("XML formats doubled quotes and layout whitespace without altering attribute values", async ({ page }) => {
  const source = '<f:fruits xmlns:f=""urn:example:fruits"">\u00a0 <f:fruit label=""red > green"">apple</f:fruit>\u00a0 </f:fruits>';
  const expected = '<f:fruits xmlns:f=""urn:example:fruits"">\n  <f:fruit label=""red > green"">apple</f:fruit>\n</f:fruits>';
  await original(page).fill(source);
  await choose(page, "Format XML");
  await expect(original(page)).toHaveValue(expected);
  await original(page).press("ControlOrMeta+z");
  await expect(original(page)).toHaveValue(source);
});

test("XML preserves mixed text, CDATA, declarations and entity references", async ({ page }) => {
  await original(page).fill('<!DOCTYPE fruits [<!ENTITY name "apple">]><fruits><fruit>&name;</fruit><p>Lorem <b>ipsum</b> dolor.</p><code><![CDATA[<fruit/>]]></code><keep xml:space="preserve"> <fruit/> </keep></fruits>');
  await choose(page, "Format XML");
  await expect(original(page)).toHaveValue('<!DOCTYPE fruits [<!ENTITY name "apple">]>\n<fruits>\n  <fruit>&name;</fruit>\n  <p>Lorem <b>ipsum</b> dolor.</p>\n  <code><![CDATA[<fruit/>]]></code>\n  <keep xml:space="preserve"> <fruit/> </keep>\n</fruits>');
});

test("XML preserves fragments and missing tags but rejects unterminated markup atomically", async ({ page }) => {
  const source = '<fruits><fruit/></fruits><fruit><name>pear</name>';
  await original(page).fill(source);
  await modified(page).fill('<fruit color="red>');
  await choose(page, "Apply to both sides, off");
  await page.getByRole("menuitem", { name: "Format XML", exact: true }).click();
  await expect(original(page)).toHaveValue(source);
  await expect(modified(page)).toHaveValue('<fruit color="red>');
  await expect(page.getByText("Text unchanged. This content could not be formatted.", { exact: true })).toBeVisible();
  await expect(page.getByText(/Invalid XML/)).toHaveCount(0);
  await modified(page).fill('<fruits><fruit></fruits>');
  await choose(page, "Format XML");
  await expect(original(page)).toHaveValue('<fruits>\n  <fruit/>\n</fruits>\n<fruit>\n  <name>pear</name>');
  await expect(modified(page)).toHaveValue('<fruits>\n  <fruit>\n</fruits>');
});

test("JSON keeps number lexemes and supports advanced indentation, sorting and minification", async ({ page }) => {
  await original(page).fill('{"pear":9007199254740993,"apple":"\\u0061"}');
  await choose(page, "Advanced JSON...");
  await page.getByRole("button", { name: "Indentation", exact: true }).click();
  await page.getByRole("option", { name: "Tabs", exact: true }).click();
  await page.getByRole("button", { name: "Format JSON", exact: true }).click();
  await expect(original(page)).toHaveValue('{\n\t"pear": 9007199254740993,\n\t"apple": "\\u0061"\n}');
  await original(page).press("ControlOrMeta+z");
  await expect(original(page)).toHaveValue('{"pear":9007199254740993,"apple":"\\u0061"}');
  await choose(page, "Advanced JSON...");
  await page.getByRole("button", { name: "Sort JSON keys", exact: true }).click();
  await expect(original(page)).toHaveValue('{\n  "apple": "\\u0061",\n  "pear": 9007199254740993\n}');
  await choose(page, "Advanced JSON...");
  await page.getByRole("button", { name: "Minify JSON", exact: true }).click();
  await expect(original(page)).toHaveValue('{"apple":"\\u0061","pear":9007199254740993}');
  await choose(page, "Format JSON");
  await expect(original(page)).toHaveValue('{\n  "apple": "\\u0061",\n  "pear": 9007199254740993\n}');
});

test("JSON rejects trailing commas without replacing either input", async ({ page }) => {
  await original(page).fill('{"fruit":"apple"}');
  await modified(page).fill('{"fruit":"pear",}');
  await choose(page, "Apply to both sides, off");
  await page.getByRole("menuitem", { name: "Format JSON", exact: true }).click();
  await expect(original(page)).toHaveValue('{"fruit":"apple"}');
  await expect(modified(page)).toHaveValue('{"fruit":"pear",}');
  await expect(page.getByText("Text unchanged. This content could not be formatted.", { exact: true })).toBeVisible();
  await expect(page.getByText(/Invalid JSON/)).toHaveCount(0);
});
