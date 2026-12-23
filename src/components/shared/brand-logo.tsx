import { APP_NAME } from "@/lib/constants";
import { cn } from "@/lib/utils";

/**
 * RationStock's own logo (redesign, 2026-12-12): a ration shop roof, rice
 * sacks and a paddy stalk. Drawn as SVG, so it is sharp at any size and
 * needs no image download. It deliberately has NO government emblem — this
 * is not an official Government of Kerala app.
 *
 * The same shapes make the app icons (scripts/generate-icons.tsx).
 */
export type BrandTone = "onDark" | "onLight" | "mono";

const TONES: Record<
  BrandTone,
  { roof: string; sack: string; sackLine: string; stalk: string }
> = {
  onDark: {
    roof: "#ffffff",
    sack: "#ffc928",
    sackLine: "#a86f00",
    stalk: "#ffc928",
  },
  onLight: {
    roof: "#d50032",
    sack: "#ffc928",
    sackLine: "#a86f00",
    stalk: "#e0a100",
  },
  // Android notification badge: only the shape counts, so all white.
  mono: {
    roof: "#ffffff",
    sack: "#ffffff",
    sackLine: "none",
    stalk: "#ffffff",
  },
};

/** One rice sack: a rounded bag with a tied neck and a stitched band. */
function Sack({
  x,
  y,
  line,
  fill,
}: {
  x: number;
  y: number;
  line: string;
  fill: string;
}) {
  return (
    <g>
      <rect
        x={x}
        y={y + 2}
        width={13}
        height={10}
        rx={3.5}
        fill={fill}
        stroke={line}
        strokeWidth={0.9}
      />
      <path
        d={`M${x + 4.5} ${y + 2.4} L${x + 6.5} ${y} L${x + 8.5} ${y + 2.4}`}
        fill={fill}
        stroke={line}
        strokeWidth={0.9}
        strokeLinejoin="round"
      />
      <path
        d={`M${x + 1.5} ${y + 7} H${x + 11.5}`}
        stroke={line}
        strokeWidth={0.9}
      />
    </g>
  );
}

/** The drawing inside a 64×64 box (no background). */
export function BrandShapes({ tone }: { tone: BrandTone }) {
  const c = TONES[tone];
  // Paddy grains along the stalk: [x, y, angle]
  const grains: [number, number, number][] = [
    [58.4, 11, 0],
    [55.6, 17, -32],
    [60.8, 20, 32],
    [55.4, 24, -32],
    [60.6, 27, 32],
    [55.3, 31, -32],
    [60.4, 34, 32],
  ];
  return (
    <g>
      {/* paddy stalk */}
      <path
        d="M55 57 C 56.5 45, 58 31, 58.2 14"
        stroke={c.stalk}
        strokeWidth={2}
        fill="none"
        strokeLinecap="round"
      />
      {grains.map(([x, y, angle]) => (
        <ellipse
          key={`${x}-${y}`}
          cx={x}
          cy={y}
          rx={1.9}
          ry={3.6}
          fill={c.stalk}
          transform={`rotate(${angle} ${x} ${y})`}
        />
      ))}
      {/* shop: roof, walls, floor */}
      <path
        d="M5 31 L29 12.5 L52 30"
        stroke={c.roof}
        strokeWidth={5}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M10.5 29 V55.5 M47.5 29 V38"
        stroke={c.roof}
        strokeWidth={3.6}
        strokeLinecap="round"
      />
      <path
        d="M8 56 H50"
        stroke={c.roof}
        strokeWidth={3}
        strokeLinecap="round"
      />
      {/* rice sacks: two below, one on top */}
      <Sack x={15.5} y={42} fill={c.sack} line={c.sackLine} />
      <Sack x={29.5} y={42} fill={c.sack} line={c.sackLine} />
      <Sack x={22.5} y={30.5} fill={c.sack} line={c.sackLine} />
    </g>
  );
}

/** The logo mark alone. Decorative unless `title` is given. */
export function BrandMark({
  tone = "onLight",
  className,
  title,
}: {
  tone?: BrandTone;
  className?: string;
  title?: string;
}) {
  return (
    <svg
      viewBox="0 0 64 64"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
    >
      {title && <title>{title}</title>}
      <BrandShapes tone={tone} />
    </svg>
  );
}

/** Mark + "RationStock" name, for headers and sidebars. */
export function BrandLogo({
  tone = "onLight",
  size = "md",
  className,
  subtitle,
}: {
  tone?: BrandTone;
  /** sm: phone header · md: sidebar. */
  size?: "sm" | "md";
  className?: string;
  /** Small second line, e.g. "Super Admin". */
  subtitle?: string;
}) {
  const onDark = tone === "onDark";
  return (
    <span className={cn("flex min-w-0 items-center gap-2", className)}>
      <BrandMark tone={tone} className={size === "sm" ? "size-9" : "size-11"} />
      <span className="flex min-w-0 flex-col leading-tight">
        <span
          className={cn(
            "font-extrabold tracking-tight",
            size === "sm" ? "text-base" : "text-xl",
            onDark ? "text-white" : "text-primary",
          )}
        >
          {APP_NAME}
        </span>
        {subtitle && (
          <span
            className={cn(
              "truncate text-xs font-semibold",
              // Pale yellow: the brand yellow on red is only 3.5:1 for this small
              // text; #ffe9a6 is 4.5:1+ (Phase 11D).
              onDark ? "text-[#ffe9a6]" : "text-muted-foreground",
            )}
          >
            {subtitle}
          </span>
        )}
      </span>
    </span>
  );
}

/** A paddy sprig, used as a soft decoration (sidebar bottom). */
export function WheatSprig({ className }: { className?: string }) {
  const grains: [number, number, number][] = [
    [20, 8, 0],
    [15, 18, -35],
    [25, 22, 35],
    [14, 30, -35],
    [26, 34, 35],
    [13.5, 42, -35],
    [26.5, 46, 35],
    [13.5, 54, -35],
    [26.5, 58, 35],
  ];
  return (
    <svg
      viewBox="0 0 40 100"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden
    >
      <path
        d="M20 98 C 21 70, 21 40, 20 10"
        stroke="currentColor"
        strokeWidth={2.4}
        fill="none"
        strokeLinecap="round"
      />
      {grains.map(([x, y, angle]) => (
        <ellipse
          key={`${x}-${y}`}
          cx={x}
          cy={y}
          rx={3.4}
          ry={6.5}
          fill="currentColor"
          transform={`rotate(${angle} ${x} ${y})`}
        />
      ))}
    </svg>
  );
}

/** The thin yellow wave under the red header. */
export function AccentWave({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 1200 14"
      preserveAspectRatio="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("block h-2.5 w-full", className)}
      aria-hidden
    >
      <path
        d="M0 0 H1200 V3 C 950 16, 700 -2, 450 8 C 280 14, 120 6, 0 10 Z"
        fill="#ffc928"
      />
    </svg>
  );
}
