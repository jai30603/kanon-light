import { describe, it, expect, vi } from "vitest";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("@/hooks/use-require-auth", () => ({
  useRequireAuth: () => ({ requireAuth: (fn: () => void) => fn() }),
}));
vi.mock("@/components/ui/toast", () => ({
  useToast: () => ({ toast: vi.fn() }),
}));
vi.mock("@/features/economy/actions", () => ({
  buyShopItemAction: vi.fn(),
  equipShopItemAction: vi.fn(),
}));

import { LevelChip } from "./level-chip";
import { ShopGrid } from "./shop-grid";
import { SHOP_ITEMS } from "@/features/economy/rules";

describe("economy UI", () => {
  it("shows level and aura on the profile chip", () => {
    const html = renderToStaticMarkup(<LevelChip level={4} aura={37} />);
    expect(html).toContain("Level 4");
    expect(html).toContain("37 aura");
  });

  it("shows prices, owned items and the equipped item in the shop", () => {
    const html = renderToStaticMarkup(
      <ShopGrid
        items={SHOP_ITEMS}
        owned={["frame_aurora"]}
        coins={70}
        equippedFrame="frame_aurora"
        equippedBanner={null}
        username="mika"
        avatarColor="text-cyan"
      />
    );
    expect(html).toContain("Equipped · take off");
    // Unowned items show their price; ones above the balance say so.
    expect(html).toContain(">90<");
    expect(html).toContain("not enough");
    expect(html).toContain("You have");
    expect(html).not.toMatch(/#[0-9a-fA-F]{6}/);
  });
});
