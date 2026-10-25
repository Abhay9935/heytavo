import { DomainSchematic } from "./DomainSchematic";
import React, { useId } from "react";
import type { DesignConcept } from "../../data/designs/types";
const structures: Record<string, Array<[number, number, number, number]>> = {
  editorial: [
    [20, 22, 85, 204],
    [121, 22, 258, 62],
    [121, 96, 160, 130],
    [293, 96, 86, 130],
  ],
  bento: [
    [20, 22, 220, 128],
    [252, 22, 128, 58],
    [252, 92, 128, 58],
    [20, 162, 360, 64],
  ],
  "master-detail": [
    [20, 22, 360, 30],
    [20, 64, 110, 162],
    [142, 64, 238, 126],
    [142, 202, 238, 24],
  ],
  timeline: [
    [20, 22, 360, 32],
    [38, 70, 250, 35],
    [38, 120, 310, 35],
    [38, 170, 280, 56],
  ],
  kanban: [
    [20, 22, 360, 32],
    [20, 66, 112, 160],
    [144, 66, 112, 160],
    [268, 66, 112, 160],
  ],
  comparison: [
    [20, 22, 360, 35],
    [20, 70, 112, 120],
    [144, 70, 112, 120],
    [268, 70, 112, 120],
    [20, 203, 360, 23],
  ],
  wizard: [
    [20, 22, 360, 25],
    [70, 64, 260, 105],
    [70, 182, 260, 44],
  ],
  command: [
    [20, 22, 360, 42],
    [20, 78, 215, 148],
    [250, 78, 130, 148],
  ],
  canvas: [
    [20, 22, 360, 30],
    [20, 66, 250, 160],
    [285, 66, 95, 160],
  ],
  "product-stage": [
    [20, 22, 235, 163],
    [270, 22, 110, 163],
    [20, 200, 360, 26],
  ],
  perspective: [
    [65, 20, 270, 160],
    [48, 36, 270, 160],
    [30, 52, 270, 160],
    [30, 221, 350, 13],
  ],
  layered: [
    [30, 22, 265, 55],
    [52, 92, 265, 55],
    [74, 162, 265, 55],
  ],
  floating: [
    [142, 75, 118, 96],
    [20, 25, 95, 38],
    [285, 30, 95, 38],
    [20, 182, 95, 38],
    [285, 180, 95, 38],
  ],
  isometric: [
    [33, 43, 118, 69],
    [163, 18, 118, 69],
    [165, 112, 118, 69],
    [295, 92, 75, 95],
    [25, 211, 350, 20],
  ],
  hologram: [
    [20, 22, 360, 26],
    [20, 62, 100, 164],
    [135, 62, 140, 164],
    [290, 62, 90, 164],
  ],
  hud: [
    [20, 20, 360, 22],
    [20, 56, 50, 148],
    [84, 56, 212, 148],
    [310, 56, 70, 148],
    [20, 218, 360, 20],
  ],
  neural: [
    [20, 22, 360, 25],
    [22, 67, 100, 125],
    [154, 77, 90, 68],
    [275, 67, 105, 125],
    [144, 174, 112, 55],
  ],
  cockpit: [
    [20, 20, 360, 24],
    [20, 58, 65, 168],
    [99, 58, 175, 115],
    [288, 58, 92, 168],
    [99, 187, 175, 39],
  ],
  "glass-command": [
    [20, 22, 360, 30],
    [20, 67, 220, 159],
    [255, 67, 125, 72],
    [255, 154, 125, 72],
  ],
  mission: [
    [20, 22, 360, 47],
    [20, 84, 230, 142],
    [265, 84, 115, 94],
    [265, 194, 115, 32],
  ],
};
export function DesignPreview({
  design,
  large = false,
}: {
  design: DesignConcept;
  large?: boolean;
}) {
  const id = useId().replaceAll(":", ""),
    [bg, fg, accent] = design.pattern.colors,
    boxes = structures[design.pattern.id] || structures.bento;
  return (
    <svg
      className={`design-preview ${large ? "design-preview-large" : ""}`}
      viewBox="0 0 400 250"
      role="img"
      aria-labelledby={`${id}-title ${id}-desc`}
    >
      <title id={`${id}-title`}>
        {design.title} — original layout schematic
      </title>
      <desc id={`${id}-desc`}>
        {design.pattern.hierarchy} Regions: {design.pattern.regions.join(", ")}.
        No live data is represented.
      </desc>
      <defs>
        <linearGradient id={`${id}-gradient`} x2="1" y2="1">
          <stop stopColor={accent} stopOpacity=".22" />
          <stop offset="1" stopColor={bg} />
        </linearGradient>
      </defs>
      <rect width="400" height="250" rx="16" fill={bg} />
      {design.dimension === "Futuristic" && (
        <g stroke={accent} strokeOpacity=".12">
          {Array.from({ length: 12 }, (_, i) => (
            <path key={i} d={`M${i * 36} 0V250 M0 ${i * 25}H400`} />
          ))}
        </g>
      )}
      {["floating", "neural", "isometric"].includes(design.pattern.id) && (
        <g
          stroke={accent}
          strokeOpacity=".5"
          strokeDasharray={design.pattern.id === "neural" ? "3 3" : undefined}
        >
          {boxes.slice(1).map(([x, y, w, h], i) => (
            <path key={i} d={`M200 125 L${x + w / 2} ${y + h / 2}`} />
          ))}
        </g>
      )}
      {boxes.map(([x, y, w, h], i) => {
        const depth = design.dimension === "3D" ? (i % 3) * 3 : 0;
        const primary = boxes.reduce(
          (best, box, index) =>
            box[2] * box[3] > boxes[best][2] * boxes[best][3] ? index : best,
          0,
        );
        return (
          <g
            key={i}
            transform={
              design.pattern.id === "isometric"
                ? `translate(0 6) skewY(-4)`
                : undefined
            }
          >
            {depth > 0 && (
              <rect
                x={x + depth}
                y={y + depth}
                width={w}
                height={h}
                rx="7"
                fill={accent}
                opacity=".13"
              />
            )}
            <rect
              x={x}
              y={y}
              width={w}
              height={h}
              rx={design.pattern.id === "hud" ? 2 : 7}
              fill={i === 0 ? `url(#${id}-gradient)` : bg}
              stroke={accent}
              strokeOpacity={i === 0 ? ".75" : ".35"}
            />
            {h > 24 && (
              <>
                <rect
                  x={x + 10}
                  y={y + 12}
                  width={Math.max(10, w - 24)}
                  height="4"
                  rx="2"
                  fill={accent}
                  opacity=".8"
                />
                {h > 45 && (
                  <text
                    x={x + 10}
                    y={y + 34}
                    fontSize={large ? 8 : 7}
                    fill={fg}
                  >
                    {design.domain.entities[
                      i % design.domain.entities.length
                    ].slice(0, Math.floor(w / 5))}
                  </text>
                )}
                {i === primary && h > 70 ? (
                  <svg
                    x={x + 8}
                    y={y + 42}
                    width={w - 16}
                    height={h - 48}
                    viewBox="0 0 100 60"
                  >
                    <DomainSchematic domain={design.domain.id} color={accent} />
                  </svg>
                ) : (
                  h > 70 &&
                  Array.from(
                    { length: Math.min(4, Math.floor((h - 50) / 21)) },
                    (_, j) => (
                      <g key={j}>
                        <rect
                          x={x + 10}
                          y={y + 47 + j * 21}
                          width={Math.max(12, w - 24 - (j % 2) * 12)}
                          height="10"
                          rx="3"
                          fill={accent}
                          opacity=".1"
                        />
                        <rect
                          x={x + 15}
                          y={y + 51 + j * 21}
                          width={Math.max(8, (w - 34) * 0.6)}
                          height="2"
                          fill={fg}
                          opacity=".35"
                        />
                      </g>
                    ),
                  )
                )}
              </>
            )}
          </g>
        );
      })}
      <text x="20" y="244" fontSize="6" fill={fg} opacity=".65">
        ORIGINAL SCHEMATIC · {design.dimension} · NO LIVE DATA
      </text>
    </svg>
  );
}
