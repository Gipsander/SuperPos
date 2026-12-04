import { readFile, readdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import { pool, tx } from "../src/db.mjs";
try {
  await tx(async (c) => {
    await c.query(
      "CREATE TABLE IF NOT EXISTS schema_migration(name TEXT PRIMARY KEY, checksum TEXT NOT NULL, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())",
    );
    for (const file of (
      await readdir(new URL("../migrations/", import.meta.url))
    )
      .filter((f) => f.endsWith(".sql"))
      .sort()) {
      const sql = await readFile(
        new URL("../migrations/" + file, import.meta.url),
        "utf8",
      );
      const checksum = createHash("sha256").update(sql).digest("hex");
      const old = (
        await c.query("SELECT checksum FROM schema_migration WHERE name=$1", [
          file,
        ])
      ).rows[0];
      if (old) {
        if (old.checksum !== checksum)
          throw Error("Migración aplicada modificada: " + file);
        continue;
      }
      await c.query(sql);
      await c.query(
        "INSERT INTO schema_migration(name,checksum) VALUES($1,$2)",
        [file, checksum],
      );
      console.log("Aplicada:", file);
    }
  });
} finally {
  await pool.end();
}
