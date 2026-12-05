import next from "next";
import { createApp } from "../backend/src/server.mjs";
import { pool } from "../backend/src/db.mjs";
if (!process.env.DATABASE_URL)
  throw Error("Configura backend/.env siguiendo docs/semana-3/INSTALACION.md");
const app = next({ dev: true, hostname: "127.0.0.1", port: 3000 });
await app.prepare();
const server = createApp(app.getRequestHandler());
server.on("upgrade", app.getUpgradeHandler());
server.listen(3000, "127.0.0.1", () =>
  console.log("SuperPOS integrado: http://127.0.0.1:3000"),
);
async function close() {
  server.close();
  await app.close();
  await pool.end();
  process.exit();
}
process.on("SIGINT", close);
process.on("SIGTERM", close);
