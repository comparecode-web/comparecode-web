export interface InputLineNumber {
  number: number;
  top: number;
}

export function visibleInputLineNumbers(offsets: Float64Array, scrollTop: number, height: number, paddingTop: number): InputLineNumber[] {
  const count = offsets.length - 1;
  let low = 0, high = count;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (offsets[middle] + paddingTop < scrollTop) low = middle + 1;
    else high = middle;
  }
  const lines: InputLineNumber[] = [];
  for (let index = Math.max(0, low - 2); index < count; index++) {
    const top = offsets[index] + paddingTop - scrollTop;
    if (top > height) break;
    lines.push({ number: index + 1, top });
  }
  return lines;
}
