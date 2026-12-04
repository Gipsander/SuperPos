import {
  scrypt as derive,
  randomBytes,
  timingSafeEqual,
  createHash,
} from "node:crypto";
import { promisify } from "node:util";
import { one, fail } from "./db.mjs";
const scrypt = promisify(derive);
export const digest = (s) => createHash("sha256").update(s).digest("hex");
export async function hash(password) {
  const salt = randomBytes(16).toString("hex");
  return salt + ":" + (await scrypt(password, salt, 64)).toString("hex");
}
export async function verify(password, stored) {
  const [salt, key] = stored.split(":");
  const actual = await scrypt(password, salt, 64);
  const expected = Buffer.from(key, "hex");
  return expected.length === actual.length && timingSafeEqual(actual, expected);
}
export function password(v) {
  if (typeof v !== "string" || v.length < 10 || v.length > 128)
    fail("Contraseña: entre 10 y 128 caracteres");
  return v;
}
export async function authenticate(c, token) {
  if (!token) fail("Sesión requerida", 401);
  const u = await one(
    c,
    `SELECT u.username,u.name,u.role,u.sede_id,u.activo FROM sesion s JOIN usuario u USING(username) JOIN sede b ON b.id=u.sede_id WHERE s.token_hash=$1 AND s.vence>now() AND u.activo AND (u.role='admin' OR b.activa)`,
    [digest(token)],
  );
  if (!u) fail("Sesión inválida", 401);
  return u;
}
export async function login(c, b) {
  const username =
    typeof b.username === "string"
      ? b.username.trim().toLowerCase().slice(0, 30)
      : "";
  if (typeof b.password !== "string" || b.password.length > 128)
    fail("Credenciales inválidas", 401);
  await c.query(
    "DELETE FROM intento_login WHERE desde<now()-interval '15 minutes'",
  );
  const attempt = await one(
    c,
    "SELECT * FROM intento_login WHERE username=$1",
    [username],
  );
  if (attempt?.intentos >= 10)
    return { error: "Demasiados intentos; espera 15 minutos", status: 429 };
  const u = await one(
    c,
    "SELECT u.*,s.activa AS sede_activa FROM usuario u JOIN sede s ON s.id=u.sede_id WHERE username=$1",
    [username],
  );
  const valid = await verify(
    b.password,
    u?.password_hash ?? "00000000000000000000000000000000:" + "00".repeat(64),
  );
  if (!valid || !u?.activo || (u.role !== "admin" && !u.sede_activa)) {
    await c.query(
      "INSERT INTO intento_login(username,intentos) VALUES($1,1) ON CONFLICT(username) DO UPDATE SET intentos=intento_login.intentos+1",
      [username],
    );
    return { error: "Credenciales inválidas", status: 401 };
  }
  await c.query("DELETE FROM intento_login WHERE username=$1", [username]);
  await c.query("DELETE FROM sesion WHERE vence<now()");
  const token = randomBytes(32).toString("hex");
  await c.query("INSERT INTO sesion VALUES($1,$2,now()+interval '8 hours')", [
    digest(token),
    username,
  ]);
  return {
    token,
    expiresIn: 28800,
    user: {
      username: u.username,
      name: u.name,
      role: u.role,
      sede_id: u.sede_id,
    },
  };
}
