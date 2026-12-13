import { readFile } from "node:fs/promises";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// Only the local presentation server can supply the seeded demo account.
const demoAdmin = {
  name: "local-demo-admin",
  apply: "serve",
  configureServer(server) {
    if (
      server.config.env.VITE_LOCAL_DEMO !== "true" ||
      server.config.env.VITE_API_URL !== "http://localhost:5000/api"
    )
      return;
    server.middlewares.use("/__demo/admin", async (req, res) => {
      res.setHeader("Cache-Control", "no-store");
      if (
        req.method !== "POST" ||
        req.headers.host !== "localhost:5173" ||
        req.headers["sec-fetch-site"] !== "same-origin" ||
        !["::1", "127.0.0.1", "::ffff:127.0.0.1"].includes(
          req.socket.remoteAddress,
        )
      ) {
        res.writeHead(403).end();
        return;
      }
      try {
        const csv = await readFile(
          new URL("../server/temp/presentation/logins.csv", import.meta.url),
          "utf8",
        );
        const row = csv
          .split(/\r?\n/)
          .find((line) => line.startsWith("admin,admin@eventsphere.test,"));
        const [, email, password] = row.split(",");
        res
          .writeHead(200, { "Content-Type": "application/json" })
          .end(JSON.stringify({ email, password }));
      } catch {
        res.writeHead(404).end();
      }
    });
  },
};

export default defineConfig({
  plugins: [react(), tailwindcss(), demoAdmin],
  cacheDir: "./.vite-cache",
  server: {
    port: 5173,
    strictPort: true,
    // Apply before Vite's injected scripts can send a reset URL as Referer.
    headers: { "Referrer-Policy": "no-referrer" },
  },
  preview: { headers: { "Referrer-Policy": "no-referrer" } },
});
