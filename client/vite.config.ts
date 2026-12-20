import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: false,
    proxy: {
      "/api": {
        target: "http://localhost:4000",
        changeOrigin: true
      },
      "/uploads": {
        target: "http://localhost:4000",
        changeOrigin: true
      }
    }
  },
  preview: {
    port: 4173
  },
  build: {
    sourcemap: false,
    // Split long-lived vendor code so route chunks stay small and the
    // vendor chunks can be cached across deploys (see bundle-report).
    rollupOptions: {
      output: {
        manualChunks: {
          "react-vendor": ["react", "react-dom", "react-router-dom"],
          "motion-vendor": ["framer-motion"],
          "data-vendor": ["@tanstack/react-query"]
        }
      }
    }
  }
});
