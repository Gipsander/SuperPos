import pg from "pg";

const isLocal =
  !process.env.DATABASE_URL ||
  process.env.DATABASE_URL.includes("127.0.0.1") ||
  process.env.DATABASE_URL.includes("localhost");

export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  max: 10,
  connectionTimeoutMillis: 5000,
  statement_timeout: 15000,
  ssl: isLocal ? false : { rejectUnauthorized: false },
});

export async function tx(fn, serialize = true) {
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    if (!serialize)
      await c.query(
        "SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY",
      );
    await c.query("SET LOCAL TIME ZONE 'America/Caracas'");
    if (serialize) await c.query("SELECT pg_advisory_xact_lock(824271)");
    const result = await fn(c);
    await c.query("COMMIT");
    return result;
  } catch (e) {
    await c.query("ROLLBACK");
    throw e;
  } finally {
    c.release();
  }
}
export const rows = async (c, s, p = []) => (await c.query(s, p)).rows;
export const one = async (c, s, p = []) => (await rows(c, s, p))[0];
export const id = async (c, p) =>
  p + (await one(c, "SELECT nextval('entidad_seq') AS n")).n;
export function fail(message, status = 400) {
  throw Object.assign(new Error(message), { status });
}
export function text(v, max = 200, min = 1) {
  if (typeof v !== "string" || v.trim().length < min || v.trim().length > max)
    fail("Texto inválido");
  return v.trim();
}
export function number(v, min = 0, max = 100000, decimals = 2) {
  if (
    typeof v !== "number" ||
    !Number.isFinite(v) ||
    v < min ||
    v > max ||
    Math.abs(v * 10 ** decimals - Math.round(v * 10 ** decimals)) > 0.00001
  )
    fail("Número inválido");
  return v;
}
export function boolean(v) {
  if (typeof v !== "boolean") fail("Booleano inválido");
  return v;
}
export function role(u, ...allowed) {
  if (!allowed.includes(u.role)) fail("Sin permiso", 403);
}
export async function branch(c, u, s) {
  if (u.role !== "admin" && u.sede_id !== s) fail("Sede no autorizada", 403);
  const b = await one(c, "SELECT * FROM sede WHERE id=$1", [s]);
  if (!b?.activa) fail("Sede inexistente o inactiva");
  return b;
}
