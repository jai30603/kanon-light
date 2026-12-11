import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { BrandMark } from "./brand-mark";

describe("BrandMark", () => {
  it("places the small mark's stem like the favicon file does", () => {
    const favicon = readFileSync(
      path.join(process.cwd(), "public/brand/favicon-mark.svg"),
      "utf8"
    );
    expect(favicon).toContain('transform="translate(80 80)"');
    const html = renderToStaticMarkup(<BrandMark size={24} />);
    expect(html).toContain('viewBox="155 144 1089 1089"');
    expect(html).toContain('transform="translate(80 80)"');
  });

  it("keeps the full mark's stem unshifted", () => {
    const html = renderToStaticMarkup(<BrandMark size={48} />);
    expect(html).toContain('viewBox="90 78 1060 1060"');
    expect(html).not.toContain("translate(");
  });
});
