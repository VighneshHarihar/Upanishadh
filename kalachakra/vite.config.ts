import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";
import { fileURLToPath } from "node:url";

// BASE lets the app live under a sub-path (e.g. GitHub Pages: BASE=/kalachakra/ npm run build).
const base = process.env.BASE || "/";

export default defineConfig({
  base,
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: "prompt",
      injectRegister: false,
      includeAssets: ["favicon.svg", "icons/apple-touch-icon.png"],
      manifest: {
        id: base,
        name: "Kālacakra · The Wheel of Becoming",
        short_name: "Kālacakra",
        description: "Track, plan and project your potential with the Upanishads: vows across five sheaths, every hour of the day on one continuous thread, a time wheel of past, present and future, and an AI charioteer.",
        lang: "en",
        start_url: base,
        scope: base,
        display: "standalone",
        display_override: ["window-controls-overlay", "standalone"],
        orientation: "portrait",
        background_color: "#0a0c0b",
        theme_color: "#0a0c0b",
        categories: ["lifestyle", "productivity", "health"],
        icons: [
          { src: "icons/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icons/icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
        shortcuts: [
          { name: "Switch: what are you doing now?", short_name: "Switch", url: `${base}#switch`, icons: [{ src: "icons/icon-192.png", sizes: "192x192" }] },
          { name: "Today", url: `${base}#now`, icons: [{ src: "icons/icon-192.png", sizes: "192x192" }] },
          { name: "The wheel", url: `${base}#wheel`, icons: [{ src: "icons/icon-192.png", sizes: "192x192" }] },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,woff2,wasm}"],
        // Precache the Latin and Devanāgarī font subsets the app uses; other scripts load on demand.
        globIgnores: ["**/*-cyrillic*", "**/*-greek*", "**/*-vietnamese*"],
        navigateFallback: "index.html",
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  server: { port: 5180, host: true },
  preview: { port: 5181, host: true },
});
