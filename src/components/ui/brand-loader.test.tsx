import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { BrandLoader } from "./brand-loader";

describe("BrandLoader", () => {
  it("announces loading with the brand mark and a caption", () => {
    const html = renderToStaticMarkup(<BrandLoader label="Loading titles" />);
    expect(html).toContain('role="status"');
    expect(html).toContain("Loading titles");
    expect(html).toContain("<svg");
    expect(html).not.toContain("min-h-[60vh]");
  });

  it("fills the page area for route loading", () => {
    expect(renderToStaticMarkup(<BrandLoader fullPage />)).toContain(
      "min-h-[60vh]"
    );
  });
});
