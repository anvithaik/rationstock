/**
 * Makes the PWA app icons from the RationStock logo
 * (src/components/shared/brand-logo.tsx): the logo on a red square with a
 * yellow wave. Run again after changing the logo:
 *
 *   npx tsx scripts/generate-icons.tsx
 *
 * Uses next/og (the image renderer that ships with Next.js), so no extra
 * image library is needed.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

import { ImageResponse } from "next/og";
import { renderToStaticMarkup } from "react-dom/server";

import { BrandShapes } from "../src/components/shared/brand-logo";

const RED = "#d50032";
const DARK_RED = "#a80026";
const YELLOW = "#ffc928";

type Kind = "normal" | "maskable" | "badge";

/**
 * - normal:   rounded red square, logo large.
 * - maskable: Android may cut the icon into a circle, so the logo stays
 *             inside the middle "safe zone" and the red fills every corner.
 * - badge:    the small status-bar icon; Android uses only its SHAPE, so
 *             it is a white logo on a see-through background.
 */
function iconSvg(kind: Kind): string {
  // The logo's centre is about (34, 33) in its 64×64 box.
  const scale = { normal: 0.8, maskable: 0.62, badge: 0.95 }[kind];
  const tx = Math.max(0, 32 - 34 * scale);
  const ty = 32 - 33 * scale;
  return renderToStaticMarkup(
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
      {kind !== "badge" && (
        <>
          <rect
            width="64"
            height="64"
            rx={kind === "normal" ? 13 : 0}
            fill={RED}
          />
          <path d="M0 47 C 20 40, 40 58, 64 46 V64 H0 Z" fill={DARK_RED} />
          <path
            d="M0 58 C 20 52, 42 64, 64 55"
            stroke={YELLOW}
            strokeWidth={2.5}
            fill="none"
          />
        </>
      )}
      <g transform={`translate(${tx} ${ty}) scale(${scale})`}>
        <BrandShapes tone={kind === "badge" ? "mono" : "onDark"} />
      </g>
    </svg>,
  );
}

function icon(size: number, kind: Kind) {
  const src = `data:image/svg+xml;base64,${Buffer.from(iconSvg(kind)).toString("base64")}`;
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex" }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- rendered to PNG, not a web page */}
      <img src={src} width={size} height={size} alt="" />
    </div>,
    { width: size, height: size },
  );
}

async function main() {
  const out = path.join(process.cwd(), "public", "icons");
  mkdirSync(out, { recursive: true });

  const files: [string, ImageResponse][] = [
    ["icon-192.png", icon(192, "normal")],
    ["icon-512.png", icon(512, "normal")],
    ["icon-maskable-512.png", icon(512, "maskable")],
    ["apple-touch-icon.png", icon(180, "maskable")], // iOS rounds it itself
    ["badge-96.png", icon(96, "badge")],
  ];

  for (const [name, response] of files) {
    const bytes = Buffer.from(await response.arrayBuffer());
    writeFileSync(path.join(out, name), bytes);
    console.log(`public/icons/${name}`, `${bytes.length} bytes`);
  }

  // Browser-tab icon: src/app/favicon.ico with 16, 32 and 48 px pictures.
  const sizes = [16, 32, 48];
  const pngs = await Promise.all(
    sizes.map(async (size) =>
      Buffer.from(await icon(size, "normal").arrayBuffer()),
    ),
  );
  const ico = icoFromPngs(sizes, pngs);
  writeFileSync(path.join(process.cwd(), "src", "app", "favicon.ico"), ico);
  console.log("src/app/favicon.ico", `${ico.length} bytes`);
}

/**
 * An .ico file is a small table of contents followed by the pictures.
 * Modern browsers accept PNG pictures inside it.
 */
function icoFromPngs(sizes: number[], pngs: Buffer[]): Buffer {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type 1 = icon
  header.writeUInt16LE(pngs.length, 4);
  let offset = 6 + 16 * pngs.length;
  const entries = pngs.map((png, i) => {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(sizes[i]! % 256, 0); // width
    entry.writeUInt8(sizes[i]! % 256, 1); // height
    entry.writeUInt16LE(1, 4); // colour planes
    entry.writeUInt16LE(32, 6); // bits per pixel
    entry.writeUInt32LE(png.length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += png.length;
    return entry;
  });
  return Buffer.concat([header, ...entries, ...pngs]);
}

void main();
