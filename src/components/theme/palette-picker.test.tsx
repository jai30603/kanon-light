import React from "react";
import fs from "fs";
import path from "path";
import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import {
  AppearanceSettings,
  PaletteMenu,
  PaletteSwatch,
} from "./palette-picker";
import { BrandMark } from "@/components/ui/brand-mark";
import { BrandLogo } from "@/components/ui/brand-logo";

describe("Appearance settings", () => {
  it("shows the three themes as a radio group with names and previews", () => {
    const html = renderToStaticMarkup(<AppearanceSettings />);
    for (const id of ["aurora", "nebula", "ember"]) {
      expect(html).toContain(`data-palette-option="${id}"`);
      expect(html).toContain(`data-palette-swatch="${id}"`);
    }
    for (const name of ["Aurora Mint", "Nebula Violet", "Ember"]) {
      expect(html).toContain(name);
    }
    expect(html.match(/role="radiogroup"/g)).toHaveLength(2);
  });

  it("offers dark, light and system modes as 44px options", () => {
    const html = renderToStaticMarkup(<AppearanceSettings />);
    for (const label of ["Dark", "Light", "System"]) {
      expect(html).toContain(`>${label}</button>`);
    }
    expect(html.match(/min-h-11/g)?.length).toBeGreaterThanOrEqual(3);
  });

  it("the header popover lists the three themes", () => {
    const html = renderToStaticMarkup(<PaletteMenu />);
    expect(html).toContain('aria-label="Theme colours"');
    expect(html.match(/role="radio"/g)).toHaveLength(3);
  });

  it("swatches read token variables, never raw colours", () => {
    const html = renderToStaticMarkup(<PaletteSwatch id="ember" />);
    expect(html).toContain("var(--swatch-1)");
    expect(html).not.toMatch(/#[0-9a-f]{6}/i);
  });

  it("settings has an Appearance tab reachable with ?tab=appearance", () => {
    const client = fs.readFileSync(
      path.resolve(__dirname, "../../app/settings/settings-client.tsx"),
      "utf-8"
    );
    const page = fs.readFileSync(
      path.resolve(__dirname, "../../app/settings/page.tsx"),
      "utf-8"
    );
    expect(client).toContain('<TabsTrigger value="appearance"');
    expect(client).toContain("<AppearanceSettings />");
    expect(page).toContain('resolvedSearchParams?.tab === "appearance"');
  });
});

describe("logo follows the palette", () => {
  it("auto mark fills the ring with the --logo-a → --logo-b gradient", () => {
    for (const size of [24, 48]) {
      const html = renderToStaticMarkup(<BrandMark size={size} />);
      expect(html).toContain('fill="url(#kl-logo-gradient)"');
      expect(html).toContain("stop-color:var(--logo-a)");
      expect(html).toContain("stop-color:var(--logo-b)");
    }
  });

  it("fixed variants (export cards) keep their fixed colours and no gradient", () => {
    const html = renderToStaticMarkup(<BrandMark size={48} variant="dark" />);
    expect(html).not.toContain("kl-logo-gradient");
  });

  it("wordmark LIGHT uses the palette gradient text in auto mode only", () => {
    expect(renderToStaticMarkup(<BrandLogo href="" />)).toContain(
      "text-gradient-brand"
    );
    expect(
      renderToStaticMarkup(<BrandLogo href="" markVariant="dark" />)
    ).not.toContain("text-gradient-brand");
  });
});
