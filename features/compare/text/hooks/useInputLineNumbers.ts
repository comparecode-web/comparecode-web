import { useCallback, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import { visibleInputLineNumbers, type InputLineNumber } from "../utils/inputLineNumbers";

interface InputLineNumberOptions {
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  mirrorRef: RefObject<HTMLDivElement | null>;
  gutterRef: RefObject<HTMLDivElement | null>;
  value: string;
  fontSize: number;
  fontFamily: string;
  isWordWrapEnabled: boolean;
}

export function useInputLineNumbers({ textareaRef, mirrorRef, gutterRef, value, fontSize, fontFamily, isWordWrapEnabled }: InputLineNumberOptions) {
  const sourceLines = useMemo(() => value.split(/\r\n|\r|\n/u), [value]);
  const geometry = useRef({ offsets: new Float64Array([0, fontSize * 1.5]), paddingTop: 0 });
  const [lines, setLines] = useState<InputLineNumber[]>([{ number: 1, top: 0 }]);
  const updateViewport = useCallback(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const next = visibleInputLineNumbers(geometry.current.offsets, textarea.scrollTop, textarea.clientHeight, geometry.current.paddingTop);
    setLines(current => current.length === next.length && current.every((line, index) => line.number === next[index].number && line.top === next[index].top) ? current : next);
  }, [textareaRef]);

  useLayoutEffect(() => {
    const textarea = textareaRef.current;
    const mirror = mirrorRef.current;
    const gutter = gutterRef.current;
    if (!textarea || !mirror || !gutter) return;
    const context = typeof CanvasRenderingContext2D === "undefined" ? null : document.createElement("canvas").getContext("2d");
    const measure = () => {
      const style = getComputedStyle(textarea);
      gutter.style.font = style.font;
      gutter.style.lineHeight = style.lineHeight;
      const lineHeight = parseFloat(style.lineHeight) || fontSize * 1.5;
      const width = textarea.clientWidth - parseFloat(style.paddingLeft || "0") - parseFloat(style.paddingRight || "0");
      mirror.style.width = `${Math.max(0, width)}px`;
      for (const property of ["font", "lineHeight", "letterSpacing", "tabSize", "wordBreak", "overflowWrap", "whiteSpace"] as const) mirror.style[property] = style[property];
      if (context) context.font = style.font;
      const offsets = new Float64Array(sourceLines.length + 1);
      const heights = new Map<string, number>();
      for (let index = 0; index < sourceLines.length; index++) {
        const line = sourceLines[index];
        let height = lineHeight;
        if (isWordWrapEnabled && width > 0 && index < sourceLines.length - 1) {
          const cached = heights.get(line);
          if (cached !== undefined) height = cached;
          else {
            if (line && (!context || line.includes("\t") || context.measureText(line).width > width)) {
              mirror.textContent = line;
              height = Math.max(lineHeight, mirror.getBoundingClientRect().height);
            }
            heights.set(line, height);
          }
        }
        offsets[index + 1] = offsets[index] + height;
      }
      mirror.textContent = "";
      geometry.current = { offsets, paddingTop: parseFloat(style.paddingTop || "0") };
      updateViewport();
    };
    measure();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    observer?.observe(textarea);
    document.fonts?.addEventListener("loadingdone", measure);
    return () => {
      observer?.disconnect();
      document.fonts?.removeEventListener("loadingdone", measure);
    };
  }, [sourceLines, fontSize, fontFamily, isWordWrapEnabled, textareaRef, mirrorRef, gutterRef, updateViewport]);

  return { lines, gutterWidth: `${Math.max(2, String(sourceLines.length).length) + 2}ch`, onScroll: updateViewport };
}
