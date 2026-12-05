import { spawnSync } from "node:child_process";
import pg from "../backend/node_modules/pg/lib/index.js";
const source = new URL(process.env.DATABASE_URL || "postgresql://invalid");
if (
  source.pathname !== "/superpos_test" ||
  !["127.0.0.1", "localhost"].includes(source.hostname)
)
  throw Error("Requiere superpos_test en una instancia local aislada");
const admin = new URL(source);
admin.pathname = "/postgres";
const pool = new pg.Pool({ connectionString: admin.href });
try {
  await pool.query("CREATE DATABASE superpos_e2e");
} finally {
  await pool.end();
}
source.pathname = "/superpos_e2e";
const env = {
  ...process.env,
  DATABASE_URL: source.href,
  SEED_PASSWORD: "Browser-test-2026",
};
for (const file of [
  "backend/scripts/migrate.mjs",
  "backend/scripts/seed.mjs",
  "tools/browser-week3.cjs",
]) {
  const result = spawnSync(process.execPath, [file], { env, stdio: "inherit" });
  if (result.status !== 0) {
    process.exitCode = 1;
    break;
  }
}
