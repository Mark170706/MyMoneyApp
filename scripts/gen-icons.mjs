// Генерирует PNG-иконки для PWA и iOS из public/favicon.svg
import sharp from 'sharp';
import { readFileSync } from 'node:fs';

const svg = readFileSync(new URL('../public/favicon.svg', import.meta.url));
const out = (n) => new URL(`../public/${n}`, import.meta.url).pathname;

// iOS сам скругляет углы, поэтому для apple-touch-icon фон без прозрачности
const flat = Buffer.from(
  svg.toString().replace('rx="112"', 'rx="0"'),
);

await sharp(flat).resize(180, 180).png().toFile(out('apple-touch-icon.png'));
await sharp(svg).resize(192, 192).png().toFile(out('pwa-192.png'));
await sharp(svg).resize(512, 512).png().toFile(out('pwa-512.png'));
// maskable: иконка с отступом (safe zone 80%) на сплошном фоне
const inner = await sharp(flat).resize(400, 400).png().toBuffer();
await sharp({ create: { width: 512, height: 512, channels: 4, background: '#0b0f0e' } })
  .composite([{ input: inner, top: 56, left: 56 }])
  .png()
  .toFile(out('pwa-maskable-512.png'));
console.log('icons ok');
