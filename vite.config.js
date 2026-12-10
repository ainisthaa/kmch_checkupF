import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

// The backend is a separate project (FastAPI, default http://127.0.0.1:8010).
// In development the dev server forwards /api to it, so the browser sees one origin (cookies just work).
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  return {
    plugins: [react()],
    server: { port: 5180, strictPort: true, proxy: { "/api": env.VITE_API_TARGET || "http://127.0.0.1:8010" } },
  };
});
