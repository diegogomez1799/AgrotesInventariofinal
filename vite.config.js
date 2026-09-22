import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),

    VitePWA({
      registerType: "autoUpdate",

      manifest: {
        name: "Agrotes Inventario",
        short_name: "Inventario",
        description: "Sistema de inventario offline",

        theme_color: "#ffffff",
        background_color: "#ffffff",

        display: "standalone",

        start_url: "/",
        scope: "/",
      },

      workbox: {
        globPatterns: ["**/*.{js,css,html,ico,png,svg,webmanifest,woff,woff2}"],

        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,

        navigateFallback: "/index.html",
      },
    }),
  ],

  server: {
    port: 5173,

    proxy: {
      "/api": {
        target: "http://localhost:3001",
        changeOrigin: true,
      },
    },
  },
});
