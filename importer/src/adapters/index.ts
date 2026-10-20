export * from "./base";
export * from "./jikan";
export * from "./tenrai";
export * from "./rss";

import { JikanAdapter, type ExtractionErrorHandler } from "./jikan";
import { TenraiAdapter } from "./tenrai";

export type ImportSourceType = "tenrai" | "jikan";

export function getImportSource(): ImportSourceType {
  const envSource = (process.env.IMPORT_SOURCE || "tenrai")
    .toLowerCase()
    .trim();
  return envSource === "jikan" ? "jikan" : "tenrai";
}

export interface AdapterFactoryOptions {
  source?: ImportSourceType;
  onExtractionError?: ExtractionErrorHandler;
}

export function createSourceAdapter(
  options?: AdapterFactoryOptions
): TenraiAdapter | JikanAdapter {
  const source = options?.source || getImportSource();
  if (source === "jikan") {
    return new JikanAdapter({ onExtractionError: options?.onExtractionError });
  }
  return new TenraiAdapter({ onExtractionError: options?.onExtractionError });
}
