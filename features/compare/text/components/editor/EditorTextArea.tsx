import { forwardRef, memo, useEffect, useImperativeHandle, useRef, type ReactNode } from "react";
import { MdFileOpen } from "react-icons/md";
import { FileDropZone } from "@/components/ui/FileDropZone";
import { IconButton } from "@/components/ui/IconButton";
import { useInputLineNumbers } from "@/features/compare/text/hooks/useInputLineNumbers";

interface EditorTextAreaProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  fontSize: number;
  fontFamily: string;
  isWordWrapEnabled: boolean;
  onFileDrop?: (files: FileList) => void;
  onOpenFile?: () => void;
  mobileActions?: ReactNode;
}

export const EditorTextArea = memo(forwardRef<HTMLTextAreaElement | null, EditorTextAreaProps>(({ label, value, onChange, placeholder, fontSize, fontFamily, isWordWrapEnabled, onFileDrop, onOpenFile, mobileActions }, ref) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const mirrorRef = useRef<HTMLDivElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);
  const { lines, gutterWidth, onScroll } = useInputLineNumbers({ textareaRef, mirrorRef, gutterRef, value, fontSize, fontFamily, isWordWrapEnabled });
  useImperativeHandle<HTMLTextAreaElement | null, HTMLTextAreaElement | null>(ref, () => textareaRef.current, []);
  const initialSyncDone = useRef(false);

  useEffect(() => {
    if (initialSyncDone.current) return;
    
    const timer = setTimeout(() => {
      if (textareaRef.current && textareaRef.current.value !== value) {
        onChange(textareaRef.current.value);
      }
      initialSyncDone.current = true;
    }, 100);
    
    return () => clearTimeout(timer);
  }, [value, onChange]);

  return (
    <FileDropZone
      className="flex min-w-0 flex-col flex-1 min-h-0"
      label={`Drop file into ${label.toLowerCase()} text`}
      onFilesDrop={(files) => onFileDrop?.(files)}
    >
      <div className="mb-1 flex items-center justify-between gap-2 sm:hidden">
        <span className="font-bold text-text-primary text-xs">{label}</span>
        <div className="flex items-center gap-1">{mobileActions}<IconButton size="sm" aria-label={`Import ${label.toLowerCase()} text file`} title="Import" onClick={onOpenFile}><MdFileOpen /></IconButton></div>
      </div>
      <div className="relative flex min-h-0 min-w-0 flex-1 overflow-hidden rounded-xl border border-border-default bg-bg-primary shadow-sm focus-within:border-accent focus-within:ring-1 focus-within:ring-accent"
        style={{ fontSize: `${fontSize}px`, fontFamily, lineHeight: 1.5 }}>
        <div ref={gutterRef} aria-hidden="true" className="relative shrink-0 overflow-hidden border-r border-border-default bg-bg-secondary text-text-secondary select-none" style={{ width: gutterWidth }}>
          {lines.map(line => <div key={line.number} className="absolute inset-x-0 pr-2 text-right tabular-nums" style={{ top: line.top }}>{line.number}</div>)}
        </div>
        <textarea
          ref={textareaRef}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onScroll={onScroll}
          className="min-h-0 min-w-0 flex-1 resize-none border-0 bg-bg-primary text-text-primary p-2 sm:p-3 outline-none overscroll-y-contain custom-scrollbar"
          style={{
            fontSize: "inherit",
            fontFamily: "inherit",
            lineHeight: "inherit",
            whiteSpace: isWordWrapEnabled ? "pre-wrap" : "pre"
          }}
          placeholder={placeholder}
          spellCheck={false}
        />
        <div ref={mirrorRef} aria-hidden="true" className="pointer-events-none invisible absolute left-0 top-0 -z-10" />
      </div>
    </FileDropZone>
  );
}));

EditorTextArea.displayName = "EditorTextArea";


