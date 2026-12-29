import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
import { Pool } from "pg";
const { config } = require("../../apps/api/src/config");
const { createApp } = require("../../apps/api/src/app");
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { chromium } from "playwright";
(async () => {
  const app = await createApp(true);
  await app.listen(3000, "127.0.0.1");
  const vite = await import("vite");
  const server = await vite.createServer({
    root: process.cwd() + "/apps/web",
    server: { host: "127.0.0.1", port: 5173, strictPort: true },
  });
  await server.listen();
  let browser;
  try {
    browser = await chromium.launch({
      executablePath: process.env.CHROMIUM_PATH,
    });
    const page = await browser.newPage();
    await page.goto("http://127.0.0.1:5173");
    const check = async (status) => {
      const [result] = await Promise.all([
        page.waitForResponse((r) => r.url().endsWith("/api/health")),
        page.getByText("Verificar conexão").click(),
      ]);
      assert.equal(result.status(), status);
      console.log(status);
    };
    await check(200);
    const db = new Pool(config(true).database);
    try {
      const { rows } = await db.query("SHOW data_directory");
      assert.equal(rows[0].data_directory, process.env.PGDATA);
    } finally {
      await db.end();
    }
    execFileSync("pg_ctl", ["-D", process.env.PGDATA, "-m", "fast", "stop"]);
    try {
      await check(503);
    } finally {
      execFileSync("pg_ctl", [
        "-D",
        process.env.PGDATA,
        "-l",
        process.env.PGDATA + "/pg.log",
        "-o",
        "-k " + process.env.PGDATA + " -h 127.0.0.1 -p 55432",
        "start",
      ]);
    }
    await check(200);
  } finally {
    await browser?.close();
    await server.close();
    await app.close();
  }
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
