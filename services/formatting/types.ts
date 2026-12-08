export class TextTransformError extends Error {}

export interface TextFormatResult {
  text: string;
  warning?: string;
}

export type TextFormatter = (source: string) => TextFormatResult;
