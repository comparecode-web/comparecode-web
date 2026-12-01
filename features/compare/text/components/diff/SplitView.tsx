"use client";

import { useEffect, useRef, useState, useMemo } from "react";
import { VirtualItem } from "@tanstack/react-virtual";
import { useEditorStore } from "@/features/compare/text/store/useTextStore";
import { useSettingsStore } from "@/store/useSettingsStore";
import { useDiffVirtualizer } from "@/features/compare/text/hooks/useDiffVirtualizer";
import { SplitRow, getSplitCellBackground } from "./SplitRow";
import { DiffSurfaceLayer } from "./DiffSurfaceLayer";
import { buildDiffSurfaces, getHoveredBlockSurface, getLineSurface, getSelectedBlockSurface } from "@/features/compare/text/utils/diffSurfaces";
import { useCalculateSplitRows } from "@/features/compare/text/hooks/useCalculateSplitRows";
import { useHiddenRanges } from "@/features/compare/text/hooks/useHiddenRanges";
import { CollapsedRow } from "./CollapsedRow";
import { UI_CONSTANTS } from "@/config/constants";
import { ComparisonResult } from "@/features/compare/text/types/diff";
import { useMoveFocus } from "@/features/compare/text/hooks/useMoveFocus";
import type { SyntaxLine } from "@/services/syntax/tokenizeSyntax";

export function SplitView({ syntax }: { syntax: { left: SyntaxLine[] | null; right: SyntaxLine[] | null } }) {
  const { comparisonResult, selectBlock, mergeBlock, leftText, rightText } = useEditorStore();
  const { settings } = useSettingsStore();

  const scrollRef = useRef<HTMLDivElement>(null);
  const fakeScrollRef = useRef<HTMLDivElement>(null);
  const [hoveredBlock, setHoveredBlock] = useState<{ result: ComparisonResult | null; id: string | null }>({ result: null, id: null });
  const hoveredBlockId = hoveredBlock.result === comparisonResult ? hoveredBlock.id : null;
  const setHoveredBlockId = (id: string | null) => setHoveredBlock({ result: comparisonResult, id });
  const [selectionSide, setSelectionSide] = useState<"left" | "right" | null>(null);
  const selectedBlockId = comparisonResult?.blocks.find((block) => block.isSelected)?.id ?? null;
  const { activeMoveId, activateMove } = useMoveFocus(comparisonResult);

  useEffect(() => {
    if (!selectionSide) return;
    const clearSelectionSide = () => setSelectionSide(null);
    window.addEventListener("pointerup", clearSelectionSide);
    window.addEventListener("blur", clearSelectionSide);
    return () => {
      window.removeEventListener("pointerup", clearSelectionSide);
      window.removeEventListener("blur", clearSelectionSide);
    };
  }, [selectionSide]);

  const hiddenRanges = useHiddenRanges(comparisonResult, settings);
  const rows = useCalculateSplitRows(comparisonResult, hiddenRanges);

  const maxLineChars = useMemo(() => {
    let max = 0;
    if (!comparisonResult || settings.isWordWrapEnabled) return max;

    comparisonResult.blocks.forEach((block) => {
      block.oldLines.forEach((line) => {
        const len = line.fragments.reduce((acc, f) => acc + f.text.length, 0);
        if (len > max) max = len;
      });
      block.newLines.forEach((line) => {
        const len = line.fragments.reduce((acc, f) => acc + f.text.length, 0);
        if (len > max) max = len;
      });
    });
    return max;
  }, [comparisonResult, settings.isWordWrapEnabled]);

  const estimateSize = (index: number) => {
    const row = rows[index];
    if (row.type === "header-controls") return (row.block.move ? 28 : 0) + (row.block.isSelected ? UI_CONSTANTS.VIRTUAL_ROW_HEADER_HEIGHT : 0);
    if (row.type === "controls") return row.block.isSelected ? UI_CONSTANTS.VIRTUAL_ROW_CONTROLS_HEIGHT : 0;
    if (row.type === "collapsed") return UI_CONSTANTS.VIRTUAL_ROW_COLLAPSED_HEIGHT;
    return UI_CONSTANTS.VIRTUAL_ROW_DEFAULT_HEIGHT;
  };

  const virtualizer = useDiffVirtualizer(
    rows.length,
    () => scrollRef.current,
    estimateSize,
    (index) => rows[index]?.id ?? `${index}`
  );

  if (!comparisonResult) {
    return null;
  }

  const lineNumChars = Math.max(
    UI_CONSTANTS.LINE_NUM_MIN_CHARS,
    Math.max(leftText?.split(/\r\n|\r|\n/).length || 0, rightText?.split(/\r\n|\r|\n/).length || 0).toString().length
  );

  const customStyles = { '--line-num-width': `${lineNumChars}ch` } as React.CSSProperties;
  const virtualItems = virtualizer.getVirtualItems();
  const lineSurfaces = (side: "old" | "new") => buildDiffSurfaces(virtualItems, (index) => {
    const row = rows[index];
    return row?.type === "line" ? getLineSurface(row, side, getSplitCellBackground(row, side)) : null;
  });

  const handleScrollX = (e: React.UIEvent<HTMLDivElement>) => {
    if (scrollRef.current) {
      scrollRef.current.style.setProperty('--scroll-x', `${e.currentTarget.scrollLeft}px`);
    }
  };

  const handleWheel = (e: React.WheelEvent) => {
    if (!settings.isWordWrapEnabled && Math.abs(e.deltaX) > 0 && fakeScrollRef.current) {
      fakeScrollRef.current.scrollLeft += e.deltaX;
    }
  };

  return (
    <div className="flex flex-col h-full min-h-0 w-full relative pr-0 sm:pr-6" style={customStyles}>
      <div
        id="diff-scroll-area"
        className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-y-contain custom-scrollbar pb-2"
        ref={scrollRef}
        onWheel={handleWheel}
      >
        <div
          className="relative w-full"
          style={{ height: `${virtualizer.getTotalSize()}px` }}
        >
          <DiffSurfaceLayer target="row" surfaces={buildDiffSurfaces(virtualItems, (index) => getSelectedBlockSurface(rows[index], false))} />
          <DiffSurfaceLayer target="split-old" surfaces={lineSurfaces("old")} />
          <DiffSurfaceLayer target="split-new" surfaces={lineSurfaces("new")} />
          {virtualItems.map((virtualRow: VirtualItem) => {
            const row = rows[virtualRow.index];
            if (row.type === "collapsed" && row.collapsed) {
              return <CollapsedRow key={virtualRow.key} blockId={row.block.id} info={row.collapsed} virtualRow={virtualRow} measureRef={virtualizer.measureElement} />;
            }
            return (
              <SplitRow
                key={virtualRow.key}
                row={row}
                oldSyntaxLine={syntax.left?.[(row.block.oldLines[row.oldIndex]?.lineNumber ?? 0) - 1]}
                newSyntaxLine={syntax.right?.[(row.block.newLines[row.newIndex]?.lineNumber ?? 0) - 1]}
                virtualRow={virtualRow}
                settings={settings}
                selectedBlockId={selectedBlockId}
                activeMoveId={activeMoveId}
                onActivateMove={activateMove}
                setHoveredBlockId={setHoveredBlockId}
                selectBlock={selectBlock}
                mergeBlock={mergeBlock}
                selectionSide={selectionSide}
                setSelectionSide={setSelectionSide}
                measureRef={virtualizer.measureElement}
              />
            );
          })}
          <DiffSurfaceLayer target="row" className="z-10" surfaces={buildDiffSurfaces(virtualItems, (index) => getHoveredBlockSurface(rows[index], hoveredBlockId))} />
        </div>
      </div>

      {!settings.isWordWrapEnabled && maxLineChars > 0 && (
        <div
          className="h-3 sm:h-4 overflow-x-auto overflow-y-hidden custom-scrollbar shrink-0 border-t border-border-default bg-bg-primary z-20"
          ref={fakeScrollRef}
          onScroll={handleScrollX}
        >
          <div style={{ width: `calc(50% + ${maxLineChars}ch + 4rem)` }} className="h-1"></div>
        </div>
      )}
    </div>
  );
}


