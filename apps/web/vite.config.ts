import { defineConfig } from "vite";
export default defineConfig({
  server: {
    headers: {
      "Content-Security-Policy":
        "default-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self' ws://127.0.0.1:5173; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
      "Referrer-Policy": "no-referrer",
    },
    proxy: { "/api": "http://127.0.0.1:3000" },
  },
});
