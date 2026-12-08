import { formatJson } from "./jsonFormat";
import { formatXml } from "./xmlFormat";

export const TEXT_FORMAT_OPTIONS = [
  { id: "json", label: "Format JSON", run: formatJson },
  { id: "xml", label: "Format XML", run: formatXml }
];
