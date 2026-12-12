import * as React from "react";
import qrcode from "qrcode-generator";

/** Dark modules of a QR code for `text`, as an SVG path (1 unit per module). */
export function qrPath(text: string): { size: number; d: string } {
  const qr = qrcode(0, "M");
  qr.addData(text);
  qr.make();
  const size = qr.getModuleCount();
  let d = "";
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (qr.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
    }
  }
  return { size, d };
}

/** Plain SVG QR code; dark modules on a light tile so phones read it. */
export function QrCode({
  text,
  pixels,
  className,
}: {
  text: string;
  pixels: number;
  className?: string;
}) {
  const { size, d } = React.useMemo(() => qrPath(text), [text]);
  const quiet = 2;
  const box = size + quiet * 2;
  return (
    <svg
      role="img"
      aria-label="QR code to this title on Kanon Light"
      width={pixels}
      height={pixels}
      viewBox={`${-quiet} ${-quiet} ${box} ${box}`}
      shapeRendering="crispEdges"
      className={className}
    >
      <rect
        x={-quiet}
        y={-quiet}
        width={box}
        height={box}
        rx={2}
        style={{ fill: "var(--text)" }}
      />
      <path d={d} style={{ fill: "var(--background)" }} />
    </svg>
  );
}
