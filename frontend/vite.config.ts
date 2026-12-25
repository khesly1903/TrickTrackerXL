import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Ports differ from squadXL (5173 / 3000) so both apps can run side by side.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5180,
    // Fail instead of silently moving to another port (keeps the two apps apart).
    strictPort: true,
    proxy: {
      "/api": {
        target: "http://localhost:3100",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ""),
      },
    },
  },
});
