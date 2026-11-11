import * as React from "react";
import {
  layoutCircle,
  type CircleLayoutResult,
  type CircleNode,
} from "@/features/taste/circle-layout";
import type { TasteMatchItem } from "@/features/taste/queries";

export interface TasteCircleViewProps {
  matches: TasteMatchItem[];
  layoutMode?: "responsive" | "desktop" | "phone";
  className?: string;
}

function renderSvgDiagram(
  layout: CircleLayoutResult<TasteMatchItem>,
  testIdPrefix = "taste-circle"
) {
  const { center, nodes, rings, size } = layout;

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      className="h-full w-full select-none"
      data-testid={`${testIdPrefix}-svg`}
      aria-label="Taste Circle Diagram"
      role="img"
    >
      <defs>
        {/* Subtle drop filter for node focus rings */}
        <filter id="focus-glow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow
            dx="0"
            dy="0"
            stdDeviation="3"
            floodColor="var(--primary)"
            floodOpacity="0.5"
          />
        </filter>
      </defs>

      {/* 1. Background Concentric Rings (Rings 1, 2, 3) */}
      <g
        aria-hidden="true"
        className="text-border/50"
        data-testid={`${testIdPrefix}-rings`}
      >
        {rings.map((ring) => (
          <g key={ring.ring}>
            <circle
              cx={center.x}
              cy={center.y}
              r={ring.radius}
              fill="none"
              stroke="currentColor"
              strokeWidth="1"
              strokeDasharray="4 4"
            />
            <text
              x={center.x}
              y={center.y - ring.radius + 12}
              textAnchor="middle"
              className="fill-muted/70 font-mono text-[10px] tracking-wider uppercase select-none"
            >
              {ring.label}
            </text>
          </g>
        ))}
      </g>

      {/* 2. Center Node (The Viewer) */}
      <g data-testid={`${testIdPrefix}-center-node`} aria-label="You (Center)">
        <title>You (Center)</title>
        <circle
          cx={center.x}
          cy={center.y}
          r={center.radius}
          className="fill-primary"
        />
        <text
          x={center.x}
          y={center.y + 4}
          textAnchor="middle"
          className="fill-primary-foreground font-display pointer-events-none text-xs font-bold select-none"
        >
          You
        </text>
      </g>

      {/* 3. Match Nodes (Sibling SVG Anchors Only — Zero Nested Links) */}
      <g data-testid={`${testIdPrefix}-nodes`}>
        {nodes.map((node: CircleNode<TasteMatchItem>) => {
          const match = node.match;
          const labelName = match.displayName || match.username;
          const initial = labelName.charAt(0).toUpperCase();
          const isTwin = match.isTasteTwin === true;

          return (
            <a
              key={match.id}
              href={`/taste/compare/${match.username}`}
              aria-label={`${labelName}, ${match.matchPercent}% match`}
              className="focus-visible:ring-ring group cursor-pointer focus:outline-none"
              data-testid={`${testIdPrefix}-node-${match.username}`}
            >
              <title>{`${labelName}: ${match.matchPercent}% match`}</title>

              {/* Node Outer Ring / Highlight */}
              {isTwin ? (
                <>
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r={19}
                    className="fill-primary/20 stroke-primary transition-transform group-hover:scale-110"
                    strokeWidth="2"
                  />
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r={14}
                    fill={match.avatarColor || "var(--surface-2)"}
                  />
                </>
              ) : (
                <circle
                  cx={node.x}
                  cy={node.y}
                  r={16}
                  fill={match.avatarColor || "var(--surface-2)"}
                  stroke="var(--border)"
                  strokeWidth="1.5"
                  className="transition-transform group-hover:scale-110"
                />
              )}

              {/* User Initial */}
              <text
                x={node.x}
                y={node.y + 4}
                textAnchor="middle"
                className="fill-text pointer-events-none text-[11px] font-bold select-none"
              >
                {initial}
              </text>

              {/* Visible Match % Text */}
              <text
                x={node.x}
                y={node.y + 24}
                textAnchor="middle"
                className={`pointer-events-none font-mono text-[10px] font-bold tabular-nums select-none ${
                  isTwin ? "fill-primary" : "fill-text"
                }`}
              >
                {match.matchPercent}%
              </text>
            </a>
          );
        })}
      </g>
    </svg>
  );
}

export function TasteCircleView({
  matches,
  layoutMode = "responsive",
  className,
}: TasteCircleViewProps) {
  const desktopLayout = layoutCircle<TasteMatchItem>(matches, {
    size: 500,
    maxNodes: 12,
  });
  const phoneLayout = layoutCircle<TasteMatchItem>(matches, {
    size: 500,
    maxNodes: 8,
  });

  return (
    <div
      data-testid="taste-circle-view-container"
      className={`bg-surface-2 border-border flex flex-col items-center justify-center space-y-4 rounded-[var(--radius-card)] border p-4 sm:p-6 ${
        className || ""
      }`}
    >
      <div className="relative aspect-square w-full max-w-md sm:max-w-lg">
        {layoutMode === "desktop" && renderSvgDiagram(desktopLayout, "desktop")}
        {layoutMode === "phone" && renderSvgDiagram(phoneLayout, "phone")}
        {layoutMode === "responsive" && (
          <>
            <div className="hidden h-full w-full sm:block">
              {renderSvgDiagram(desktopLayout, "desktop")}
            </div>
            <div className="block h-full w-full sm:hidden">
              {renderSvgDiagram(phoneLayout, "phone")}
            </div>
          </>
        )}
      </div>

      {/* One-line caption under the circle */}
      <p className="text-muted text-center text-xs sm:text-sm">
        Closer to the center means a closer match.
      </p>
    </div>
  );
}
