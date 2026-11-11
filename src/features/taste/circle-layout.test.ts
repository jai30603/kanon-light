import { describe, it, expect } from "vitest";
import {
  layoutCircle,
  hashUserIdToAngle,
  getRingAndRadius,
  type CircleLayoutMatch,
} from "./circle-layout";

describe("Circle Layout (Pure Unit Tests)", () => {
  function makeMatch(
    id: string,
    matchPercent: number,
    sharedCount = 10,
    rankScore?: number
  ): CircleLayoutMatch {
    return {
      id,
      matchPercent,
      sharedCount,
      rankScore: rankScore ?? matchPercent,
    };
  }

  describe("hashUserIdToAngle", () => {
    it("produces deterministic angles in [0, 2*PI)", () => {
      const a1 = hashUserIdToAngle("user-1");
      const a2 = hashUserIdToAngle("user-1");
      expect(a1).toBe(a2);
      expect(a1).toBeGreaterThanOrEqual(0);
      expect(a1).toBeLessThan(2 * Math.PI);

      const b = hashUserIdToAngle("user-2");
      expect(b).toBeGreaterThanOrEqual(0);
      expect(b).toBeLessThan(2 * Math.PI);
      expect(b).not.toBe(a1);
    });
  });

  describe("getRingAndRadius (Percent Ordering)", () => {
    it("orders radii monotonically so higher % means smaller radius", () => {
      const size = 500;
      const padding = 40;

      const p100 = getRingAndRadius(100, size, padding);
      const p95 = getRingAndRadius(95, size, padding);
      const p90 = getRingAndRadius(90, size, padding);
      const p89 = getRingAndRadius(89, size, padding);
      const p85 = getRingAndRadius(85, size, padding);
      const p80 = getRingAndRadius(80, size, padding);
      const p79 = getRingAndRadius(79, size, padding);
      const p70 = getRingAndRadius(70, size, padding);
      const p50 = getRingAndRadius(50, size, padding);

      // Rings
      expect(p100.ring).toBe(1);
      expect(p95.ring).toBe(1);
      expect(p90.ring).toBe(1);
      expect(p89.ring).toBe(2);
      expect(p85.ring).toBe(2);
      expect(p80.ring).toBe(2);
      expect(p79.ring).toBe(3);
      expect(p70.ring).toBe(3);
      expect(p50.ring).toBe(3);

      // Monotonic radius: strictly increasing as % decreases
      expect(p100.radius).toBeLessThan(p95.radius);
      expect(p95.radius).toBeLessThan(p90.radius);
      expect(p90.radius).toBeLessThan(p89.radius);
      expect(p89.radius).toBeLessThan(p85.radius);
      expect(p85.radius).toBeLessThan(p80.radius);
      expect(p80.radius).toBeLessThan(p79.radius);
      expect(p79.radius).toBeLessThan(p70.radius);
      expect(p70.radius).toBeLessThan(p50.radius);
    });
  });

  describe("Determinism", () => {
    it("produces identical positions when called multiple times with the same input", () => {
      const matches = [
        makeMatch("u1", 95, 20),
        makeMatch("u2", 88, 15),
        makeMatch("u3", 82, 12),
        makeMatch("u4", 75, 8),
      ];

      const res1 = layoutCircle(matches, { size: 500, maxNodes: 12 });
      const res2 = layoutCircle(matches, { size: 500, maxNodes: 12 });

      expect(res1.nodes.length).toBe(4);
      expect(res2.nodes.length).toBe(4);

      for (let i = 0; i < res1.nodes.length; i++) {
        expect(res1.nodes[i].x).toBe(res2.nodes[i].x);
        expect(res1.nodes[i].y).toBe(res2.nodes[i].y);
        expect(res1.nodes[i].radius).toBe(res2.nodes[i].radius);
        expect(res1.nodes[i].id).toBe(res2.nodes[i].id);
      }
    });

    it("breaks ties deterministically by existing compareMatches order", () => {
      // Same match % (85) and sharedCount (10), tie-broken by userId ascending: "alpha" < "beta"
      const m1 = makeMatch("beta", 85, 10);
      const m2 = makeMatch("alpha", 85, 10);

      const res = layoutCircle([m1, m2], { size: 500, maxNodes: 12 });
      expect(res.nodes[0].id).toBe("alpha");
      expect(res.nodes[1].id).toBe("beta");
    });
  });

  describe("Bounds", () => {
    it("keeps all nodes strictly inside viewBox with padding", () => {
      const size = 500;
      const padding = 40;
      const matches: CircleLayoutMatch[] = [];

      for (let i = 1; i <= 12; i++) {
        matches.push(makeMatch(`user-${i}`, 50 + i * 4, 5 + i));
      }

      const res = layoutCircle(matches, { size, padding, maxNodes: 12 });

      expect(res.nodes.length).toBe(12);
      for (const node of res.nodes) {
        expect(node.x).toBeGreaterThanOrEqual(padding);
        expect(node.x).toBeLessThanOrEqual(size - padding);
        expect(node.y).toBeGreaterThanOrEqual(padding);
        expect(node.y).toBeLessThanOrEqual(size - padding);
      }
    });
  });

  describe("Minimum distance enforcement", () => {
    function computeMinPairwiseDistance(
      nodes: Array<{ x: number; y: number }>
    ): number {
      let minDist = Infinity;
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const dx = nodes[i].x - nodes[j].x;
          const dy = nodes[i].y - nodes[j].y;
          const d = Math.sqrt(dx * dx + dy * dy);
          if (d < minDist) {
            minDist = d;
          }
        }
      }
      return minDist;
    }

    it("satisfies minimum distance for 1 node", () => {
      const matches = [makeMatch("solo", 92, 10)];
      const res = layoutCircle(matches, { size: 500, minDistance: 40 });
      expect(res.nodes.length).toBe(1);
    });

    it("satisfies minimum distance for 3 nodes", () => {
      const minDistance = 40;
      const matches = [
        makeMatch("u1", 94, 20),
        makeMatch("u2", 91, 18),
        makeMatch("u3", 85, 15),
      ];
      const res = layoutCircle(matches, {
        size: 500,
        minDistance,
        maxNodes: 12,
      });
      expect(res.nodes.length).toBe(3);
      expect(computeMinPairwiseDistance(res.nodes)).toBeGreaterThanOrEqual(
        minDistance - 0.5
      );
    });

    it("satisfies minimum distance for 8 nodes (phone limit)", () => {
      const minDistance = 38;
      const matches: CircleLayoutMatch[] = [];
      for (let i = 1; i <= 8; i++) {
        matches.push(makeMatch(`user-${i}`, 75 + i * 3, 10 + i));
      }
      const res = layoutCircle(matches, {
        size: 500,
        minDistance,
        maxNodes: 8,
      });
      expect(res.nodes.length).toBe(8);
      expect(computeMinPairwiseDistance(res.nodes)).toBeGreaterThanOrEqual(
        minDistance - 0.5
      );
    });

    it("satisfies minimum distance for 12 nodes (desktop limit), even under artificial angle collision", () => {
      const minDistance = 35;
      const matches: CircleLayoutMatch[] = [];
      // Even if all matches are 95% (same ring 1), overlap resolution nudges angles
      for (let i = 1; i <= 12; i++) {
        matches.push(makeMatch(`same-ring-${i}`, 95, 20 - i));
      }
      const res = layoutCircle(matches, {
        size: 500,
        minDistance,
        maxNodes: 12,
      });
      expect(res.nodes.length).toBe(12);
      expect(computeMinPairwiseDistance(res.nodes)).toBeGreaterThanOrEqual(
        minDistance - 0.5
      );
    });
  });

  describe("Percent ordering by radius in layoutCircle", () => {
    it("assigns smaller radii to higher match % when placed", () => {
      const mHigh = makeMatch("high", 95, 20);
      const mMid = makeMatch("mid", 85, 15);
      const mLow = makeMatch("low", 70, 10);

      const res = layoutCircle([mHigh, mMid, mLow], {
        size: 500,
        maxNodes: 12,
      });
      const nodeHigh = res.nodes.find((n) => n.id === "high")!;
      const nodeMid = res.nodes.find((n) => n.id === "mid")!;
      const nodeLow = res.nodes.find((n) => n.id === "low")!;

      expect(nodeHigh.radius).toBeLessThan(nodeMid.radius);
      expect(nodeMid.radius).toBeLessThan(nodeLow.radius);
    });
  });

  describe("Stable position when other nodes are added", () => {
    it("keeps existing top-ranked nodes at identical coordinates when lower-ranked nodes are added", () => {
      const top3 = [
        makeMatch("top-1", 96, 30),
        makeMatch("top-2", 91, 25),
        makeMatch("top-3", 87, 20),
      ];

      const resTop3 = layoutCircle(top3, { size: 500, maxNodes: 12 });
      expect(resTop3.nodes.length).toBe(3);

      // Add 5 more lower-ranked nodes
      const all8 = [
        ...top3,
        makeMatch("low-4", 82, 15),
        makeMatch("low-5", 79, 12),
        makeMatch("low-6", 76, 10),
        makeMatch("low-7", 73, 8),
        makeMatch("low-8", 70, 5),
      ];

      const resAll8 = layoutCircle(all8, { size: 500, maxNodes: 12 });
      expect(resAll8.nodes.length).toBe(8);

      // The top 3 nodes must have the exact same coordinates
      for (let i = 0; i < 3; i++) {
        expect(resAll8.nodes[i].id).toBe(resTop3.nodes[i].id);
        expect(resAll8.nodes[i].x).toBe(resTop3.nodes[i].x);
        expect(resAll8.nodes[i].y).toBe(resTop3.nodes[i].y);
        expect(resAll8.nodes[i].radius).toBe(resTop3.nodes[i].radius);
      }
    });
  });
});
