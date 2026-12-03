import sharp from "sharp";
import { writeFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = join(__dirname, "..", "public", "icons");

const svg = (size, padding) => `
<svg width="${size}" height="${size}" viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">
  <rect width="512" height="512" rx="${padding}" fill="#0f766e"/>
  <path d="M256 96 L400 208 V400 H320 V300 H192 V400 H112 V208 Z" fill="#ffffff"/>
</svg>`;

const targets = [
  { name: "icon-192.png", size: 192, radius: 96 },
  { name: "icon-512.png", size: 512, radius: 96 },
  { name: "maskable-512.png", size: 512, radius: 0 },
  { name: "apple-touch-icon.png", size: 180, radius: 40 },
];

for (const t of targets) {
  const svgBuffer = Buffer.from(svg(512, t.radius));
  const png = await sharp(svgBuffer).resize(t.size, t.size).png().toBuffer();
  writeFileSync(join(outDir, t.name), png);
  console.log("Wrote", t.name);
}
