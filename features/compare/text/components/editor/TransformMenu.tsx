"use client";

import { useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { MdAutoFixHigh, MdCheck } from "react-icons/md";
import { IconButton } from "@/components/ui/IconButton";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { DialogHeader } from "@/components/ui/DialogHeader";
import { FormField } from "@/components/ui/FormField";
import { SelectDropdown } from "@/components/ui/SelectDropdown";
import { MenuItem, PopoverMenu } from "@/components/ui/PopoverMenu";
import { TEXT_TRANSFORMS, TextTransformId } from "@/features/compare/text/services/transforms/textTransforms";
import type { TransformRun, TransformSide, TransformTarget } from "@/features/compare/text/hooks/useTextTransforms";
import { formatJson, minifyJson, sortJsonKeys, type JsonIndent } from "@/features/compare/text/services/transforms/jsonFormat";
import { formatXml } from "@/features/compare/text/services/transforms/xmlFormat";

export interface TransformOption {
  id: string;
  label: string;
  run: TransformRun;
}

const textOption = (id: TextTransformId, label: string): TransformOption => ({ id, label, run: TEXT_TRANSFORMS[id] });

export const TRANSFORM_GROUPS: TransformOption[][] = [[
  textOption("lowercase", "Lowercase"),
  textOption("sort-lines", "Sort lines"),
  textOption("join-lines", "Replace line breaks with spaces"),
  textOption("trim-whitespace", "Trim whitespace")
], [
  { id: "json", label: "Format JSON", run: (text) => formatJson(text, "2") },
  { id: "xml", label: "Format XML", run: formatXml }
]];

interface TransformMenuProps {
  side: TransformSide;
  label: string;
  disabled?: boolean;
  onTransform: (target: TransformTarget, run: TransformRun) => void;
  className?: string;
}

export function TransformMenu({ side, label, disabled = false, onTransform, className }: TransformMenuProps) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [applyToBoth, setApplyToBoth] = useState(false);
  const [isAdvancedOpen, setIsAdvancedOpen] = useState(false);
  const [indent, setIndent] = useState<JsonIndent>("2");
  const titleId = useId();
  const runAdvanced = (run: TransformRun) => {
    flushSync(() => setIsAdvancedOpen(false));
    onTransform(applyToBoth ? "both" : side, run);
  };

  return (
    <div className={className}>
      <IconButton ref={triggerRef} size="sm" aria-label={`Transform ${label.toLowerCase()} text`} title="Transform"
        aria-haspopup="menu" aria-expanded={isOpen} disabled={disabled} onClick={() => setIsOpen((open) => !open)}>
        <MdAutoFixHigh />
      </IconButton>
      <PopoverMenu isOpen={isOpen} onOpenChange={setIsOpen} triggerRef={triggerRef} align="end" className="min-w-60 overflow-hidden py-1">
        {TRANSFORM_GROUPS.map((group, index) => (
          <div key={index} className={index ? "mt-1 border-t border-border-default pt-1" : undefined}>
            {group.map((option) => (
              <MenuItem key={option.id} onClick={() => {
                setIsOpen(false);
                onTransform(applyToBoth ? "both" : side, option.run);
              }}>
                {option.label}
              </MenuItem>
            ))}
            {index === 1 && <MenuItem onClick={() => {
              setIsOpen(false);
              triggerRef.current?.focus();
              setIsAdvancedOpen(true);
            }}>Advanced JSON...</MenuItem>}
          </div>
        ))}
        <div className="mt-1 border-t border-border-default pt-1">
          <MenuItem isSelected={applyToBoth} aria-label={`Apply to both sides, ${applyToBoth ? "on" : "off"}`} onClick={() => setApplyToBoth((value) => !value)}>
            <span className="flex size-4 shrink-0 items-center justify-center">{applyToBoth && <MdCheck />}</span>
            Apply to both sides
          </MenuItem>
        </div>
      </PopoverMenu>
      <Dialog open={isAdvancedOpen} onOpenChange={setIsAdvancedOpen} aria-labelledby={titleId}>
        <DialogHeader title="Advanced JSON" titleId={titleId} onClose={() => setIsAdvancedOpen(false)} />
        <div className="space-y-4 p-4">
          <p className="text-sm text-text-secondary">{applyToBoth ? "Apply to both sides." : `Apply to ${label.toLowerCase()} text.`}</p>
          <FormField label="Indentation">
            {field => <SelectDropdown {...field} value={indent} onChange={setIndent} options={[
              { value: "2", label: "2 spaces" }, { value: "4", label: "4 spaces" }, { value: "tab", label: "Tabs" }
            ]} />}
          </FormField>
          <Button className="w-full" onClick={() => runAdvanced(text => formatJson(text, indent))}>Format JSON</Button>
          <div className="flex flex-wrap gap-2 border-t border-border-default pt-4">
            <Button variant="outline" onClick={() => runAdvanced(minifyJson)}>Minify JSON</Button>
            <Button variant="outline" onClick={() => runAdvanced(sortJsonKeys)}>Sort JSON keys</Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
