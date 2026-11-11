import { compareMatches, type MatchCandidate } from "./scoring";

export interface CircleLayoutMatch {
  id: string;
  matchPercent: number;
  sharedCount?: number;
  rankScore?: number;
  [key: string]: unknown;
}

export interface CircleLayoutOptions {
  size?: number;
  maxNodes?: number;
  padding?: number;
  minDistance?: number;
}

export interface CircleNode<T extends CircleLayoutMatch = CircleLayoutMatch> {
  id: string;
  x: number;
  y: number;
  radius: number;
  angle: number;
  ring: 1 | 2 | 3;
  match: T;
}

export interface CircleRingGuide {
  ring: 1 | 2 | 3;
  radius: number;
  label: string;
}

export interface CircleLayoutResult<
  T extends CircleLayoutMatch = CircleLayoutMatch,
> {
  center: {
    x: number;
    y: number;
    radius: number;
  };
  nodes: CircleNode<T>[];
  rings: CircleRingGuide[];
  size: number;
}

/**
 * Deterministic 32-bit FNV-1a hash mapping a string (user ID) to an angle in radians [0, 2*PI).
 */
export function hashUserIdToAngle(userId: string): number {
  let hash = 2166136261;
  for (let i = 0; i < userId.length; i++) {
    hash ^= userId.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const unsigned = hash >>> 0;
  return (unsigned / 4294967296) * (2 * Math.PI);
}

/**
 * Determine the ring tier and base radius for a given match percentage.
 * Higher match % -> smaller radius (closer to the center).
 * 3 Concentric Rings:
 * - Ring 1: 90%+
 * - Ring 2: 80% to 89%
 * - Ring 3: < 80%
 */
export function getRingAndRadius(
  matchPercent: number,
  size: number,
  padding: number
): { ring: 1 | 2 | 3; radius: number } {
  const scale = size / 500;
  const rMin = 80 * scale;
  const rMax = size / 2 - padding;

  if (matchPercent >= 90) {
    // Ring 1: 90%..100% -> radius 80..115 (scale)
    const clamped = Math.min(100, Math.max(90, matchPercent));
    const t = (100 - clamped) / 10; // 0 at 100%, 1 at 90%
    const rStart = rMin;
    const rSpan = 35 * scale;
    return { ring: 1, radius: rStart + t * rSpan };
  }

  if (matchPercent >= 80) {
    // Ring 2: 80%..89% -> radius 125..160 (scale)
    const clamped = Math.min(89, Math.max(80, matchPercent));
    const t = (89 - clamped) / 9; // 0 at 89%, 1 at 80%
    const rStart = 125 * scale;
    const rSpan = 35 * scale;
    return { ring: 2, radius: rStart + t * rSpan };
  }

  // Ring 3: <80% -> radius 170..rMax (scale)
  const clamped = Math.min(79, Math.max(50, matchPercent));
  const t = (79 - clamped) / 29; // 0 at 79%, 1 at 50%
  const rStart = 170 * scale;
  const rSpan = Math.max(10 * scale, rMax - rStart);
  return { ring: 3, radius: rStart + t * rSpan };
}

function checkCollision<T extends CircleLayoutMatch>(
  candX: number,
  candY: number,
  placed: CircleNode<T>[],
  minDistance: number
): boolean {
  const minDistSq = minDistance * minDistance;
  for (const p of placed) {
    const dx = candX - p.x;
    const dy = candY - p.y;
    if (dx * dx + dy * dy < minDistSq) {
      return true;
    }
  }
  return false;
}

function toCandidate(m: CircleLayoutMatch): MatchCandidate {
  return {
    userId: m.id,
    rankScore: m.rankScore ?? m.matchPercent,
    sharedCount: m.sharedCount ?? 0,
  };
}

/**
 * Pure function computing node positions for the Taste Circle diagram.
 * - Viewer at center (cx, cy).
 * - Best matches win available slots up to maxNodes (ties broken via compareMatches).
 * - Higher match % gives smaller radius (3 concentric rings with gentle spread).
 * - Angle derived from stable hash of user ID.
 * - Deterministic overlap resolution by nudging angles.
 * - All nodes strictly within viewBox [padding, size - padding].
 * - Minimum distance enforced between all nodes for up to 12 nodes.
 */
export function layoutCircle<T extends CircleLayoutMatch = CircleLayoutMatch>(
  matches: T[],
  options?: CircleLayoutOptions
): CircleLayoutResult<T> {
  const size = options?.size ?? 500;
  const cx = size / 2;
  const cy = size / 2;
  const scale = size / 500;
  const padding = options?.padding ?? 40 * scale;
  const minDistance = options?.minDistance ?? 40 * scale;
  const maxNodes = options?.maxNodes ?? 12;

  const rMin = 80 * scale;
  const rMax = size / 2 - padding;

  // 1. Sort matches deterministically using compareMatches
  const sorted = [...matches].sort((a, b) =>
    compareMatches(toCandidate(a), toCandidate(b))
  );

  // 2. Select top matches up to maxNodes
  const selected = sorted.slice(0, Math.max(0, maxNodes));

  // 3. Place nodes in priority order
  const placed: CircleNode<T>[] = [];

  for (const match of selected) {
    const { ring, radius: baseRadius } = getRingAndRadius(
      match.matchPercent,
      size,
      padding
    );
    const theta0 = hashUserIdToAngle(match.id);

    let bestX = cx + baseRadius * Math.cos(theta0);
    let bestY = cy + baseRadius * Math.sin(theta0);
    let bestAngle = theta0;
    let bestRadius = baseRadius;

    if (checkCollision(bestX, bestY, placed, minDistance)) {
      const angularStep = (1.5 * Math.PI) / 180; // 1.5 degrees
      let found = false;

      // Search angular offsets alternating + and -
      for (let k = 1; k <= 120; k++) {
        for (const sign of [1, -1]) {
          const candidateAngle = theta0 + sign * k * angularStep;
          const candX = cx + baseRadius * Math.cos(candidateAngle);
          const candY = cy + baseRadius * Math.sin(candidateAngle);

          if (!checkCollision(candX, candY, placed, minDistance)) {
            bestX = candX;
            bestY = candY;
            bestAngle = candidateAngle;
            found = true;
            break;
          }
        }
        if (found) break;
      }

      // Fallback: slight radial nudge if high angular congestion
      if (!found) {
        for (const radiusDelta of [
          6 * scale,
          -6 * scale,
          12 * scale,
          -12 * scale,
        ]) {
          const candidateR = Math.min(
            rMax,
            Math.max(rMin, baseRadius + radiusDelta)
          );
          for (let k = 0; k <= 120; k++) {
            for (const sign of [1, -1]) {
              const candidateAngle = theta0 + sign * k * angularStep;
              const candX = cx + candidateR * Math.cos(candidateAngle);
              const candY = cy + candidateR * Math.sin(candidateAngle);

              if (!checkCollision(candX, candY, placed, minDistance)) {
                bestX = candX;
                bestY = candY;
                bestAngle = candidateAngle;
                bestRadius = candidateR;
                found = true;
                break;
              }
            }
            if (found) break;
          }
          if (found) break;
        }
      }
    }

    placed.push({
      id: match.id,
      x: Math.round(bestX * 100) / 100,
      y: Math.round(bestY * 100) / 100,
      radius: Math.round(bestRadius * 100) / 100,
      angle: bestAngle,
      ring,
      match,
    });
  }

  // 4. Ring guides for visual rendering
  const rings: CircleRingGuide[] = [
    { ring: 1, radius: Math.round(115 * scale), label: "90%+" },
    { ring: 2, radius: Math.round(160 * scale), label: "80–89%" },
    { ring: 3, radius: Math.round(rMax), label: "<80%" },
  ];

  return {
    center: {
      x: cx,
      y: cy,
      radius: Math.round(24 * scale),
    },
    nodes: placed,
    rings,
    size,
  };
}
