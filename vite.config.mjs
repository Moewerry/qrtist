import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import fs from "node:fs";
import { createHash } from "node:crypto";

export default defineConfig({
  base: "./",
  build: { commonjsOptions: { include: [/node_modules/, /qr-bundle\.js$/] } },
  resolve: { alias: { "@": new URL("./src", import.meta.url).pathname } },
  plugins: [
    react(),
    tailwindcss(),
    {
      name: "qrtist-static-and-offline",
      transformIndexHtml: {
        order: "post",
        handler: () => [
          {
            tag: "link",
            attrs: { rel: "manifest", href: "./manifest.json" },
            injectTo: "head",
          },
        ],
      },
      generateBundle(_, bundle) {
        for (const name of [
          "logo.svg",
          "favicon.ico",
          "app-icon-180.png",
          "app-icon-192.png",
          "app-icon-512.png",
          "app-icon-maskable-512.png",
          "manifest.json",
          "og-image.png",
          "robots.txt",
        ]) {
          this.emitFile({
            type: "asset",
            fileName: name,
            source: fs.readFileSync(name),
          });
        }
        const files = [
          ...new Set([
            "",
            "index.html",
            ...Object.keys(bundle),
            "logo.svg",
            "app-icon-180.png",
            "app-icon-192.png",
            "app-icon-512.png",
            "app-icon-maskable-512.png",
            "manifest.json",
          ]),
        ];
        const version = createHash("sha256")
          .update(
            Object.values(bundle)
              .map((item) => item.code || item.source)
              .join(""),
          )
          .digest("hex")
          .slice(0, 12);
        this.emitFile({
          type: "asset",
          fileName: "sw.js",
          source: `const CACHE='qrtist-react-${version}';const FILES=${JSON.stringify(files.map((file) => "./" + file))};
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)));self.skipWaiting()});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('qrtist-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;e.respondWith(fetch(e.request).then(r=>{if(r.ok){const copy=r.clone();caches.open(CACHE).then(c=>c.put(e.request,copy))}return r}).catch(()=>caches.match(e.request).then(r=>r||Response.error())))})`,
        });
      },
    },
  ],
});
