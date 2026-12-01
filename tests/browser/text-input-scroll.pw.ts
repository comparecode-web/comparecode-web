import { expect, test, type Page } from "@playwright/test";

async function settleInputTransition(page: Page) {
  await page.evaluate(async () => {
    await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
    await Promise.all(document.getAnimations().map(animation => animation.finished.catch(() => {})));
  });
}

for (const viewport of [{ width: 929, height: 500 }, { width: 390, height: 600 }, { width: 1440, height: 900 }]) {
  for (const layout of ["Split", "Unified"] as const) {
    test(`${layout} input toggle keeps the workspace fixed after scrolling to the bottom at ${viewport.width}x${viewport.height}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto("/text");
      await page.getByRole("textbox", { name: "Paste original text..." }).fill(Array.from({ length: 200 }, (_, index) => `Original line ${index}`).join("\n"));
      await page.getByRole("textbox", { name: "Paste modified text..." }).fill(Array.from({ length: 200 }, (_, index) => `Modified line ${index}`).join("\n"));
      if (layout === "Unified") {
        await page.getByRole("button", { name: "Options", exact: true }).click();
        await page.getByRole("radio", { name: "Unified", exact: true }).click();
        await page.getByRole("button", { name: "Options", exact: true }).click();
      }
      await page.getByRole("button", { name: /^(Check it!|Compare)$/ }).click();
      const inputToggle = page.getByRole("button", { name: "Input editor", exact: true });
      await inputToggle.click();
      await settleInputTransition(page);
      const diff = page.locator("#diff-scroll-area");
      const initialTop = (await diff.boundingBox())!.y;

      const scrollPastBottom = async () => {
        await expect.poll(async () => diff.evaluate(element => {
          const remaining = element.scrollHeight - element.clientHeight - element.scrollTop;
          element.scrollTop = element.scrollHeight;
          return remaining;
        })).toBeLessThan(2);
        const bounds = (await diff.boundingBox())!;
        await diff.hover({ position: { x: 30, y: Math.min(10, bounds.height / 2) } });
        await page.mouse.wheel(0, 1600);
        await page.waitForTimeout(150);
      };

      for (let cycle = 0; cycle < 3; cycle++) {
        await scrollPastBottom();
        expect((await diff.boundingBox())!.y).toBeCloseTo(initialTop, 0);
        await inputToggle.click();
        await settleInputTransition(page);
        expect((await diff.boundingBox())!.y).toBeCloseTo(initialTop, 0);
        await inputToggle.click();
        await settleInputTransition(page);
        expect((await diff.boundingBox())!.y).toBeCloseTo(initialTop, 0);
      }

      const original = page.getByRole("textbox", { name: "Paste original text..." });
      await original.evaluate(element => { element.scrollTop = element.scrollHeight; });
      await original.hover();
      const topBeforeInputWheel = (await diff.boundingBox())!.y;
      await page.mouse.wheel(0, 1600);
      await page.waitForTimeout(150);
      expect((await diff.boundingBox())!.y).toBeCloseTo(topBeforeInputWheel, 0);

      const outerCanScroll = await diff.evaluate(element => {
        for (let parent = element.parentElement; parent; parent = parent.parentElement) {
          if (getComputedStyle(parent).overflowY === "auto" && parent.scrollHeight > parent.clientHeight) {
            parent.scrollTop = parent.scrollHeight;
            const canScroll = parent.scrollTop > 0;
            parent.scrollTop = 0;
            return canScroll;
          }
        }
        return false;
      });
      if (viewport.height <= 600) expect(outerCanScroll).toBe(true);
      if (outerCanScroll) {
        await page.getByRole("button", { name: "Copy original text", exact: true }).hover();
        await page.mouse.wheel(0, 1600);
        await page.waitForTimeout(150);
        const outerMoved = await diff.evaluate(element => {
          for (let parent = element.parentElement; parent; parent = parent.parentElement) {
            if (getComputedStyle(parent).overflowY === "auto" && parent.scrollHeight > parent.clientHeight) return parent.scrollTop > 0;
          }
          return false;
        });
        expect(outerMoved).toBe(true);
      }
    });
  }
}
