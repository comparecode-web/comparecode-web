import { expect, test, type Page } from "@playwright/test";

const editor = (page: Page) => page.getByPlaceholder("Start typing Markdown, paste content, or drop a .md file.");

async function prepare(page: Page, source: string, start: number, end = start) {
  await page.goto("/markdown");
  await editor(page).fill(source);
  await editor(page).evaluate((element: HTMLTextAreaElement, range) => {
    element.focus();
    element.setSelectionRange(range.start, range.end);
  }, { start, end });
}

async function choose(page: Page, action: string) {
  await page.getByRole("button", { name: "Format code", exact: true }).click();
  await page.getByRole("menuitem", { name: action, exact: true }).click();
}

for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 780 }]) {
  test(`formats touched lines and supports one-step undo and redo at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const source = '# Fruit\n\n{"fruit":"apple"}\n\nLorem ipsum';
    await prepare(page, source, source.indexOf("apple"), source.indexOf("apple") + 2);
    await choose(page, "Format JSON");
    const expected = '# Fruit\n\n{\n  "fruit": "apple"\n}\n\nLorem ipsum';
    await expect(editor(page)).toHaveValue(expected);
    await expect(editor(page)).toBeFocused();
    const selected = await editor(page).evaluate((element: HTMLTextAreaElement) => element.value.slice(element.selectionStart, element.selectionEnd));
    expect(selected).toBe('{\n  "fruit": "apple"\n}');
    await editor(page).press("ControlOrMeta+z");
    await expect(editor(page)).toHaveValue(source);
    await page.getByRole("button", { name: "Redo", exact: true }).click();
    await expect(editor(page)).toHaveValue(expected);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
  });
}

test("formats the current XML code block without changing surrounding Markdown or its fences", async ({ page }) => {
  const source = '# Fruit\n\n~~~xml\n<fruit color=""red""><name>apple</name></fruit>\n~~~\n\nLorem ipsum\n\n```json\n{"fruit":"pear"}\n```';
  await prepare(page, source, source.indexOf("apple"));
  await choose(page, "Format XML");
  await expect(editor(page)).toHaveValue('# Fruit\n\n~~~xml\n<fruit color=""red"">\n  <name>apple</name>\n</fruit>\n~~~\n\nLorem ipsum\n\n```json\n{"fruit":"pear"}\n```');
});

test("preserves list indentation when selected fence lines are included", async ({ page }) => {
  const source = '- ```json\n  {"fruit":"apple"}\n  ```\n\nLorem ipsum';
  await prepare(page, source, 1, source.indexOf("\n\n"));
  await choose(page, "Format JSON");
  await expect(editor(page)).toHaveValue('- ```json\n  {\n    "fruit": "apple"\n  }\n  ```\n\nLorem ipsum');
});

test("advanced JSON retains selection across a modal and keeps the main action at two spaces", async ({ page }) => {
  const source = '# Fruit\n\n```json\n{"pear":9007199254740993,"apple":1}\n```\n\nLorem ipsum';
  await prepare(page, source, source.indexOf("pear"));
  await choose(page, "Advanced JSON...");
  const dialog = page.getByRole("dialog", { name: "Advanced JSON" });
  await dialog.getByRole("button", { name: "Indentation", exact: true }).click();
  await page.getByRole("option", { name: "Tabs", exact: true }).click();
  await dialog.getByRole("button", { name: "Format JSON", exact: true }).click();
  await expect(editor(page)).toHaveValue('# Fruit\n\n```json\n{\n\t"pear": 9007199254740993,\n\t"apple": 1\n}\n```\n\nLorem ipsum');
  await expect(editor(page)).toBeFocused();
  await choose(page, "Advanced JSON...");
  await dialog.getByRole("button", { name: "Minify JSON", exact: true }).click();
  await expect(editor(page)).toHaveValue(source);
  await choose(page, "Advanced JSON...");
  await dialog.getByRole("button", { name: "Sort JSON keys", exact: true }).click();
  await expect(editor(page)).toHaveValue('# Fruit\n\n```json\n{\n  "apple": 1,\n  "pear": 9007199254740993\n}\n```\n\nLorem ipsum');
  await choose(page, "Format JSON");
  await expect(editor(page)).toHaveValue('# Fruit\n\n```json\n{\n  "apple": 1,\n  "pear": 9007199254740993\n}\n```\n\nLorem ipsum');
  await choose(page, "Advanced JSON...");
  await dialog.press("Escape");
  await expect(dialog).not.toBeVisible();
  await expect(page.getByRole("button", { name: "Format code", exact: true })).toBeFocused();
});

test("excludes the next line at a selection boundary and never defaults to the whole document", async ({ page }) => {
  const source = '# Fruit\n\n{"fruit":"apple"}\nLorem ipsum\n{"fruit":"pear"}';
  await prepare(page, source, source.indexOf("apple"), source.indexOf("Lorem"));
  await choose(page, "Format JSON");
  await expect(editor(page)).toHaveValue('# Fruit\n\n{\n  "fruit": "apple"\n}\nLorem ipsum\n{"fruit":"pear"}');
});

test("rejects incomplete JSON and a selection crossing Markdown blocks without changing the document", async ({ page }) => {
  const source = '# Fruit\n\n```json\n{\n"fruit":"apple"\n}\n```\n\nLorem ipsum';
  await prepare(page, source, source.indexOf("fruit"), source.indexOf("fruit") + 2);
  await choose(page, "Format JSON");
  await expect(editor(page)).toHaveValue(source);
  await expect(page.getByText("Text unchanged. This content could not be formatted.", { exact: true })).toBeVisible();
  await expect(page.getByText(/Invalid JSON/)).toHaveCount(0);
  await editor(page).evaluate((element: HTMLTextAreaElement) => element.setSelectionRange(0, element.value.length));
  await choose(page, "Format JSON");
  await expect(editor(page)).toHaveValue(source);
  await expect(page.getByText("Text unchanged. This content could not be formatted.", { exact: true })).toBeVisible();
});

test("formatting keeps the editor scrolled to the working area", async ({ page }) => {
  const prefix = Array.from({ length: 100 }, (_, index) => `Lorem ipsum ${index}`).join("\n");
  const source = `${prefix}\n\n\`\`\`json\n{"fruit":"apple"}\n\`\`\`\n\n${prefix}`;
  await prepare(page, source, source.indexOf("apple"));
  await editor(page).evaluate(element => { element.scrollTop = 1000; });
  const before = await editor(page).evaluate(element => element.scrollTop);
  await choose(page, "Format JSON");
  await expect(editor(page)).toHaveValue(source.replace('{"fruit":"apple"}', '{\n  "fruit": "apple"\n}'));
  await expect.poll(() => editor(page).evaluate(element => element.scrollTop)).toBe(before);
});

for (const marker of ["-", "1."]) {
  test(`keeps one ${marker} list item when indented code starts on the marker line`, async ({ page }) => {
    const source = `${marker}     {"fruit":"apple"}`;
    const prefix = " ".repeat(marker.length + 5);
    await prepare(page, source, source.indexOf("apple"));
    await expect(page.locator("article li")).toHaveCount(1);
    await choose(page, "Format JSON");
    await expect(editor(page)).toHaveValue(`${marker}     {\n${prefix}  "fruit": "apple"\n${prefix}}`);
    await expect(page.locator("article li")).toHaveCount(1);
    await expect(page.locator("article li code")).toContainText('"fruit": "apple"');
    await expect(editor(page)).toBeFocused();
    await editor(page).press("ControlOrMeta+z");
    await expect(editor(page)).toHaveValue(source);
    await expect(page.locator("article li")).toHaveCount(1);
  });
}

test("keeps a false closing fence inside the code and gives a neutral response", async ({ page }) => {
  const source = '```json\n{"fruit":"apple"}\n// ```';
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await prepare(page, source, source.indexOf("apple"));
  await choose(page, "Format JSON");
  await expect(editor(page)).toHaveValue(source);
  await expect(page.getByText("Text unchanged. This content could not be formatted.", { exact: true })).toBeVisible();
  await expect(page.getByText(/Invalid JSON/)).toHaveCount(0);
  expect(errors).toEqual([]);
});
