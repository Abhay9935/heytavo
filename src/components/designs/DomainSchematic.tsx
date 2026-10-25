import React from "react";
/** Domain-specific component structure inside the selected layout's primary
 * region. These schematic marks never claim to be measured/live product data. */
export function DomainSchematic({
  domain,
  color,
}: {
  domain: string;
  color: string;
}) {
  const box = (
    x: number,
    y: number,
    w: number,
    h: number,
    key: string | number,
    opacity = 0.22,
  ) => (
    <rect
      key={key}
      x={x}
      y={y}
      width={w}
      height={h}
      rx="2"
      fill={color}
      opacity={opacity}
    />
  );
  const line = (x: number, y: number, w: number, key: string | number) => (
    <path
      key={key}
      d={`M${x} ${y}h${w}`}
      stroke={color}
      strokeWidth="1.4"
      opacity=".6"
    />
  );
  const circle = (x: number, y: number, r: number, key: string | number) => (
    <circle key={key} cx={x} cy={y} r={r} fill={color} opacity=".35" />
  );
  switch (domain) {
    case "ai-workspace":
      return (
        <>
          {box(2, 1, 67, 20, 1)}
          {box(32, 27, 66, 18, 2)}
          {[0, 1, 2].map((i) => box(2 + i * 32, 51, 28, 7, `source${i}`, 0.4))}
          {line(8, 7, 40, "a")}
          {line(38, 34, 45, "b")}
        </>
      );
    case "developer":
      return (
        <>
          {[0, 1, 2].map((i) => (
            <g key={i}>
              {circle(7, 9 + i * 17, 3, `c${i}`)}
              {box(17, 3 + i * 17, 80, 12, `b${i}`)}
              {line(24, 9 + i * 17, 40, `l${i}`)}
            </g>
          ))}
        </>
      );
    case "education":
      return (
        <>
          {[0, 1, 2, 3].map((i) => (
            <g key={i}>
              {circle(11 + i * 25, 12, 6, `c${i}`)}
              {i < 3 && line(18 + i * 25, 12, 11, `l${i}`)}
            </g>
          ))}
          {box(2, 28, 62, 27, "lesson")}
          {box(70, 28, 28, 27, "quiz", 0.35)}
        </>
      );
    case "commerce":
      return (
        <>
          {[0, 1, 2].map((i) => (
            <g key={i}>
              {box(2 + i * 33, 2, 28, 31, `image${i}`, 0.35)}
              {line(2 + i * 33, 40, 24, `name${i}`)}
              {box(2 + i * 33, 48, 18, 8, `cart${i}`)}
            </g>
          ))}
        </>
      );
    case "finance":
      return (
        <>
          {[18, 28, 12, 38, 22].map((h, i) =>
            box(5 + i * 18, 46 - h, 12, h, i, 0.2 + i * 0.1),
          )}
          {line(2, 48, 96, "axis")}
          {box(4, 53, 90, 5, "period")}
        </>
      );
    case "health":
      return (
        <>
          {Array.from({ length: 21 }, (_, i) =>
            box(
              3 + (i % 7) * 14,
              3 + Math.floor(i / 7) * 14,
              11,
              10,
              i,
              i === 9 ? 0.7 : 0.18,
            ),
          )}
          {box(3, 49, 94, 8, "slot", 0.4)}
        </>
      );
    case "portfolio":
      return (
        <>
          {box(2, 2, 58, 53, "case", 0.35)}
          {box(66, 2, 32, 24, "case2")}
          {box(66, 31, 32, 24, "contact")}
          {line(9, 43, 40, "result")}
        </>
      );
    case "pricing":
      return (
        <>
          {[0, 1, 2].map((i) => (
            <g key={i}>
              {box(3 + i * 33, 1, 28, 55, `plan${i}`, i === 1 ? 0.4 : 0.18)}
              {[0, 1, 2].map((j) =>
                line(8 + i * 33, 19 + j * 8, 17, `${i}-${j}`),
              )}
              {box(8 + i * 33, 45, 17, 6, `choose${i}`, 0.55)}
            </g>
          ))}
        </>
      );
    case "authentication":
      return (
        <>
          {box(14, 4, 72, 12, "email")}
          {box(14, 24, 72, 12, "password")}
          {box(14, 44, 72, 11, "signin", 0.55)}
          {line(20, 10, 35, "label")}
          {line(20, 30, 24, "mask")}
        </>
      );
    case "analytics":
      return (
        <>
          <polyline
            points="2,43 15,31 28,35 41,19 54,24 68,8 81,17 97,5"
            stroke={color}
            strokeWidth="2"
            fill="none"
          />
          <path d="M2 1V49H98" stroke={color} opacity=".45" />
          {[0, 1, 2].map((i) => box(4 + i * 32, 53, 26, 5, i))}
        </>
      );
    case "projects":
      return (
        <>
          {[0, 1, 2].map((i) => (
            <g key={i}>
              {box(2 + i * 33, 1, 29, 55, `lane${i}`, 0.12)}
              {Array.from({ length: 3 - i }, (_, j) =>
                box(5 + i * 33, 6 + j * 15, 23, 11, `${i}-${j}`, 0.35),
              )}
            </g>
          ))}
        </>
      );
    case "crm":
      return (
        <>
          {[0, 1, 2].map((i) => (
            <g key={i}>
              {circle(10, 9 + i * 18, 5, `avatar${i}`)}
              {line(22, 6 + i * 18, 40, `name${i}`)}
              {line(22, 12 + i * 18, 70, `detail${i}`)}
            </g>
          ))}
        </>
      );
    case "chat":
      return (
        <>
          {box(2, 3, 66, 12, "incoming")}
          {box(29, 21, 69, 12, "reply", 0.4)}
          {box(2, 39, 58, 12, "thread")}
          {line(2, 58, 96, "composer")}
        </>
      );
    case "social":
      return (
        <>
          {circle(9, 8, 5, "avatar")}
          {line(19, 7, 51, "author")}
          {box(2, 18, 96, 25, "post")}
          {[0, 1, 2].map((i) => circle(8 + i * 25, 53, 3, i))}
        </>
      );
    case "gaming":
      return (
        <>
          {[0, 1, 2, 3].map((i) => (
            <g key={i}>
              <path
                d={`M${6 + i * 25} 12l8 -8 8 8v17l-8 8 -8 -8z`}
                fill={color}
                opacity=".25"
              />
              {circle(14 + i * 25, 20, 4, i)}
            </g>
          ))}
          {box(20, 46, 60, 10, "ready", 0.5)}
        </>
      );
    case "music":
      return (
        <>
          {[15, 28, 42, 22, 36, 18, 29, 46, 24].map((h, i) =>
            box(3 + i * 11, 26 - h / 2, 5, h, i, 0.4),
          )}
          <path d="M43 47l12 6 -12 6z" fill={color} />
        </>
      );
    case "video":
      return (
        <>
          {box(3, 2, 94, 43, "video", 0.22)}
          <path d="M45 14l18 10 -18 10z" fill={color} opacity=".7" />
          {line(3, 52, 94, "timeline")}
          {[0, 1, 2].map((i) => circle(12 + i * 32, 52, 2, i))}
        </>
      );
    case "travel":
      return (
        <>
          <path d="M15 5V54" stroke={color} strokeDasharray="2 3" />
          {[0, 1, 2].map((i) => (
            <g key={i}>
              {circle(15, 9 + i * 20, 4, i)}
              {box(28, 3 + i * 20, 68, 13, `stop${i}`, 0.25)}
            </g>
          ))}
        </>
      );
    case "food":
      return (
        <>
          {[0, 1, 2].map((i) => (
            <g key={i}>
              {circle(15, 10 + i * 18, 7, i)}
              {line(29, 6 + i * 18, 63, `dish${i}`)}
              {line(29, 12 + i * 18, 40, `info${i}`)}
            </g>
          ))}
        </>
      );
    case "banking":
      return (
        <>
          {box(8, 2, 84, 18, "account", 0.35)}
          {line(16, 10, 48, "masked")}
          <path d="M50 25v13m-5 -5l5 5 5 -5" stroke={color} />
          {box(8, 43, 84, 13, "review", 0.5)}
        </>
      );
    case "iot":
      return (
        <>
          {[0, 1, 2, 3].map((i) => (
            <g key={i}>
              {box(
                3 + (i % 2) * 50,
                3 + Math.floor(i / 2) * 29,
                44,
                23,
                i,
                0.2,
              )}
              {circle(
                12 + (i % 2) * 50,
                11 + Math.floor(i / 2) * 29,
                3,
                `state${i}`,
              )}
              {line(
                21 + (i % 2) * 50,
                11 + Math.floor(i / 2) * 29,
                17,
                `unit${i}`,
              )}
            </g>
          ))}
        </>
      );
    case "research":
      return (
        <>
          {box(2, 1, 31, 56, "document")}
          {[0, 1, 2, 3, 4].map((i) => line(7, 9 + i * 8, 21, i))}
          {box(42, 1, 56, 35, "finding", 0.28)}
          {[0, 1, 2].map((i) => box(42 + i * 19, 44, 16, 10, `cite${i}`, 0.5))}
        </>
      );
    case "admin":
      return (
        <>
          {[0, 1, 2].map((i) => (
            <g key={i}>
              {line(3, 10 + i * 18, 48, `member${i}`)}
              {box(62, 4 + i * 18, 32, 11, i, 0.4)}
              {circle(85, 9 + i * 18, 3, `toggle${i}`)}
            </g>
          ))}
        </>
      );
    case "landing":
      return (
        <>
          {line(4, 7, 69, "headline")}
          {line(4, 17, 89, "description")}
          {box(4, 28, 42, 12, "cta", 0.55)}
          {[0, 1, 2].map((i) => box(4 + i * 32, 47, 28, 10, i))}
        </>
      );
    case "ide":
      return (
        <>
          {box(2, 1, 19, 56, "tree", 0.16)}
          {[0, 1, 2, 3, 4].map((i) =>
            line(28 + (i % 2) * 9, 6 + i * 8, 64 - (i % 3) * 12, i),
          )}
          {box(26, 48, 72, 9, "output", 0.3)}
        </>
      );
    case "spatial":
      return (
        <>
          <path
            d="M12 50L48 8l38 39z"
            fill="none"
            stroke={color}
            opacity=".45"
          />
          {[
            [12, 50],
            [48, 8],
            [86, 47],
          ].map(([x, y], i) => (
            <g key={i}>
              {circle(x, y, 7, i)}
              <circle
                cx={x}
                cy={y}
                r="10"
                fill="none"
                stroke={color}
                opacity=".4"
              />
            </g>
          ))}
        </>
      );
    default:
      return (
        <>
          {box(3, 3, 94, 52, "content")}
          {line(10, 20, 66, "text")}
        </>
      );
  }
}
