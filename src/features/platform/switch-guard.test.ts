import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Every Platform v2 action that creates or changes content must check its
 * switch. Removals and admin moderation stay open so content can still be
 * cleaned up while a feature is off; they are listed here by name.
 */
const FILES = [
  "arena/actions.ts",
  "clubs/actions.ts",
  "discovery/actions.ts",
  "economy/actions.ts",
  "interest/actions.ts",
  "platform/extras-actions.ts",
  "safety/actions.ts",
  "season/actions.ts",
  "tiers/actions.ts",
  "vibe/actions.ts",
];

const OPEN_WHEN_OFF = new Set([
  "removeArenaPollAction",
  "toggleArenaFeaturedAction",
  "leaveClubAction",
  "deleteClubPostAction",
  "deleteClubReplyAction",
  "toggleClubHiddenAction",
  "adminSetTrustedCriticAction",
  "resolveAppealAction",
  "deleteEpisodeCommentAction",
  "deleteTierListAction",
  "clearVibeAction",
  "adminRemoveVibeAction",
]);

const SWITCH_CHECK =
  /featureOn\(|isPlatformFeatureOn\(|getPlatformFeatures\(|features\.\w+/;

function actionsIn(file: string): { name: string; body: string }[] {
  const src = readFileSync(
    path.join(process.cwd(), "src/features", file),
    "utf8"
  );
  return src
    .split(/(?=export async function )/)
    .slice(1)
    .map((body) => ({
      name: body.match(/export async function (\w+)/)?.[1] ?? "",
      body,
    }));
}

describe("Platform v2 switch guard", () => {
  for (const file of FILES) {
    it(`${file}: write actions check their switch`, () => {
      const missing = actionsIn(file)
        .filter((a) => !OPEN_WHEN_OFF.has(a.name))
        .filter((a) => !SWITCH_CHECK.test(a.body))
        .map((a) => a.name);
      expect(missing).toEqual([]);
    });
  }

  it("the open-when-off list names real actions", () => {
    const all = new Set(FILES.flatMap((f) => actionsIn(f).map((a) => a.name)));
    for (const name of OPEN_WHEN_OFF) expect(all.has(name)).toBe(true);
  });
});
