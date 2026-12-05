// Render every installed-app icon from the same vector used by the website.
// New filenames let installed browsers discover the corrected artwork.
import fs from "node:fs/promises";
import { chromium } from "@playwright/test";

const root = new URL("../", import.meta.url);
const logo = await fs.readFile(new URL("logo.svg", root), "utf8");
// Keep all white details inside the central 80% diameter safe circle.
const maskable = logo
  .replace('rx="4"', 'rx="0"')
  .replaceAll("<g ", '<g transform="translate(3.2 3.2) scale(.8)" ');
const browser = await chromium.launch({ channel: process.env.ICON_BROWSER_CHANNEL || "chrome" });
try {
  const page = await browser.newPage();
  for (const [name, size, svg] of [
    ["app-icon-180.png", 180, logo],
    ["app-icon-192.png", 192, logo],
    ["app-icon-512.png", 512, logo],
    ["app-icon-maskable-512.png", 512, maskable],
  ]) {
    const data = await page.evaluate(async ({ size, svg }) => {
      const image = new Image();
      image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = size;
      canvas.getContext("2d").drawImage(image, 0, 0, size, size);
      return canvas.toDataURL("image/png").split(",")[1];
    }, { size, svg });
    await fs.writeFile(new URL(name, root), Buffer.from(data, "base64"));
  }
} finally {
  await browser.close();
}
