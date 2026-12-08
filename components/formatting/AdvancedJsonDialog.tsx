"use client";

import { useId, useState } from "react";
import { flushSync } from "react-dom";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { DialogHeader } from "@/components/ui/DialogHeader";
import { FormField } from "@/components/ui/FormField";
import { SelectDropdown } from "@/components/ui/SelectDropdown";
import { formatJson, minifyJson, sortJsonKeys, type JsonIndent } from "@/services/formatting/jsonFormat";
import type { TextFormatter } from "@/services/formatting/types";

interface AdvancedJsonDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onFormat: (format: TextFormatter) => void;
  description: string;
}

export function AdvancedJsonDialog({ open, onOpenChange, onFormat, description }: AdvancedJsonDialogProps) {
  const [indent, setIndent] = useState<JsonIndent>("2");
  const titleId = useId();
  const run = (format: TextFormatter) => {
    flushSync(() => onOpenChange(false));
    onFormat(format);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange} aria-labelledby={titleId}>
      <DialogHeader title="Advanced JSON" titleId={titleId} onClose={() => onOpenChange(false)} />
      <div className="space-y-4 p-4">
        <p className="text-sm text-text-secondary">{description}</p>
        <FormField label="Indentation">
          {field => <SelectDropdown {...field} value={indent} onChange={setIndent} options={[
            { value: "2", label: "2 spaces" }, { value: "4", label: "4 spaces" }, { value: "tab", label: "Tabs" }
          ]} />}
        </FormField>
        <Button className="w-full" onClick={() => run(text => formatJson(text, indent))}>Format JSON</Button>
        <div className="flex flex-wrap gap-2 border-t border-border-default pt-4">
          <Button variant="outline" onClick={() => run(minifyJson)}>Minify JSON</Button>
          <Button variant="outline" onClick={() => run(sortJsonKeys)}>Sort JSON keys</Button>
        </div>
      </div>
    </Dialog>
  );
}
