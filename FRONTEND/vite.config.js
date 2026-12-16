import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  server: {
    host: true,
    port: 3000,
    proxy: {
      // The browser only ever talks to localhost:3000, so the cookie is first-party
      "/api": { target: process.env.VITE_PROXY_TARGET ?? "http://127.0.0.1:8000" ,changeOrigin: true},
    },
  },
});