export * from "./base";
export * from "./jikan";
export * from "./tenrai";
export * from "./rss";

import { JikanAdapter, type ExtractionErrorHandler } from "./jikan";
import { TenraiAdapter, type ImportOrder } from "./tenrai";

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
  order?: ImportOrder;
}

export function createSourceAdapter(
  options?: AdapterFactoryOptions
): TenraiAdapter | JikanAdapter {
  const source = options?.source || getImportSource();
  if (source === "jikan") {
    if (options?.order === "newest") {
      throw new Error("Newest-first import is only supported for Tenrai.");
    }
    return new JikanAdapter({ onExtractionError: options?.onExtractionError });
  }
  return new TenraiAdapter({
    onExtractionError: options?.onExtractionError,
    order: options?.order,
  });
}
