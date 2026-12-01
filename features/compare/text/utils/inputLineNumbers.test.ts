import { expect, it } from "vitest";
import { visibleInputLineNumbers } from "./inputLineNumbers";

it("keeps logical line numbers aligned over wrapped rows and padding", () => {
  const offsets = new Float64Array([0, 60, 80, 100]);
  expect(visibleInputLineNumbers(offsets, 0, 100, 8)).toEqual([
    { number: 1, top: 8 }, { number: 2, top: 68 }, { number: 3, top: 88 }
  ]);
  expect(visibleInputLineNumbers(offsets, 50, 40, 8)).toEqual([
    { number: 1, top: -42 }, { number: 2, top: 18 }, { number: 3, top: 38 }
  ]);
});

it("renders a bounded window even for hundreds of thousands of lines", () => {
  const offsets = Float64Array.from({ length: 300001 }, (_, index) => index * 20);
  const visible = visibleInputLineNumbers(offsets, 4_000_000, 400, 12);
  expect(visible.length).toBeLessThan(25);
  expect(visible.find(line => line.top === 12)?.number).toBe(200001);
});
