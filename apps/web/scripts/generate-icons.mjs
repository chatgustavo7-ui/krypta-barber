/**
 * Renders the PWA icon set from the official K-Vértice symbol.
 *
 *   node scripts/generate-icons.mjs
 *
 * Installability needs real PNGs at 192 and 512, plus a maskable variant so
 * Android does not crop the mark inside its circle.
 */
import sharp from "sharp";
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const iconsDir = join(here, "..", "public", "icons");
mkdirSync(iconsDir, { recursive: true });

const symbol = readFileSync(join(iconsDir, "k-vertice.svg"), "utf8");
const BACKGROUND = "#071A2D";

// The glyph does not fill its 24×24 viewBox — it spans x 4→17.6, y 3→21 — so
// centering the viewBox would leave the mark visibly off to the left.
const GLYPH = { x: 4, y: 3, width: 13.6, height: 18 };

/** `padding` is the share of the canvas left empty around the mark. */
function composition(size, padding) {
  const box = size * (1 - padding * 2);
  const scale = Math.min(box / GLYPH.width, box / GLYPH.height);
  const x = (size - GLYPH.width * scale) / 2 - GLYPH.x * scale;
  const y = (size - GLYPH.height * scale) / 2 - GLYPH.y * scale;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" fill="${BACKGROUND}" />
  <g transform="translate(${x} ${y}) scale(${scale})">
    ${symbol.replace(/<\?xml[^>]*\?>/, "").replace(/<svg[^>]*>/, "").replace("</svg>", "")}
  </g>
</svg>`;
}

const targets = [
  { file: "icon-192.png", size: 192, padding: 0.18 },
  { file: "icon-512.png", size: 512, padding: 0.18 },
  // Maskable icons lose up to 20% on each edge inside the safe zone.
  { file: "icon-maskable-192.png", size: 192, padding: 0.28 },
  { file: "icon-maskable-512.png", size: 512, padding: 0.28 },
  { file: "apple-touch-icon.png", size: 180, padding: 0.16 },
];

for (const { file, size, padding } of targets) {
  await sharp(Buffer.from(composition(size, padding)))
    .png()
    .toFile(join(iconsDir, file));
  console.log("gerado", file);
}
