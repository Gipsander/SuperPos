import { pool } from "../src/db.mjs";
import { writeFile } from "node:fs/promises";
const tables = (
  await pool.query(
    `SELECT table_name,column_name,data_type,character_maximum_length,numeric_precision,numeric_scale,is_nullable,column_default FROM information_schema.columns WHERE table_schema='public' ORDER BY table_name,ordinal_position`,
  )
).rows;
const constraints = (
  await pool.query(
    `SELECT conrelid::regclass::text AS tabla,conname,pg_get_constraintdef(oid) AS definicion FROM pg_constraint WHERE connamespace='public'::regnamespace ORDER BY 1,2`,
  )
).rows;
const indexes = (
  await pool.query(
    `SELECT tablename,indexname,indexdef FROM pg_indexes WHERE schemaname='public' ORDER BY 1,2`,
  )
).rows;
let md =
  "# Semana 2 — modelo PostgreSQL ejecutado\n\nDiccionario extraído de la base de pruebas PostgreSQL 19 el 4 de diciembre de 2026. La migración 001_initial.sql es la fuente ejecutable. No sustituye ni edita el documento de la semana 1.\n\n12 tablas de dominio + sesion + intento_login + schema_migration (infraestructura). Los timestamps tienen zona horaria; las ventas conservan cliente_copia. Los booleanos usan true/false.\n";
for (const table of [...new Set(tables.map((r) => r.table_name))]) {
  md +=
    "\n## " +
    table +
    "\n\n| Campo | Tipo | Nullable | Predeterminado |\n|---|---|---|---|\n";
  for (const r of tables.filter((r) => r.table_name === table)) {
    const type =
      r.data_type +
      (r.character_maximum_length
        ? "(" + r.character_maximum_length + ")"
        : r.data_type === "numeric"
          ? "(" + r.numeric_precision + "," + r.numeric_scale + ")"
          : "");
    md += `| ${r.column_name} | ${type} | ${r.is_nullable} | ${(r.column_default || "—").replaceAll("|", "\\|")} |\n`;
  }
}
md += "\n## Restricciones verificadas en catálogo\n\n";
for (const r of constraints)
  md += "- **" + r.tabla + " / " + r.conname + "**: `" + r.definicion + "`\n";
md += "\n## Índices efectivos\n\n";
for (const r of indexes) md += "- `" + r.indexdef + "`\n";
md +=
  "\n## Reglas de servicio\n\nLa API valida roles/sede, cantidades según unidad, clientes, última sede/admin activo, tasa actual y colisiones código/barras. Estas reglas no son todas CHECK SQL: un acceso SQL directo puede eludirlas. No entregar credenciales de base a cajeros. Las ventas coordinan sus escrituras en transacciones con bloqueo; la cuenta de ejecución es exclusivamente del servidor. La precisión NUMERIC redondea a su escala en SQL: la API rechaza cantidades con exceso de decimales antes de insertarlas.\n";
await writeFile(
  new URL("../../docs/semana-2/MODELO_POSTGRESQL_SEMANA_2.md", import.meta.url),
  md,
);
await pool.end();
