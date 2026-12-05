import { createServer } from "node:http";
import { pathToFileURL } from "node:url";
import { pool, tx, fail } from "./db.mjs";
import { login, authenticate, digest } from "./auth.mjs";
import { api } from "./api.mjs";
import { snapshot, history, report } from "./integration.mjs";
import { serveFrontend } from "./static.mjs";
export function createApp(frontendHandler) {
  return createServer(async (req, res) => {
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    try {
      const url = new URL(req.url, "http://localhost");
      if (!url.pathname.startsWith("/api/") && url.pathname !== "/health") {
        if (frontendHandler) {
          res.removeHeader("Content-Type");
          await frontendHandler(req, res);
          return;
        }
        await serveFrontend(req, res, url);
        return;
      }
      let status = 200;
      let result;
      if (req.method === "GET" && url.pathname === "/health") {
        await pool.query("SELECT 1");
        result = { ok: true, database: true };
      } else {
        if (!url.pathname.startsWith("/api/")) fail("Ruta inexistente", 404);
        let chunks = [],
          size = 0;
        for await (const chunk of req) {
          size += chunk.length;
          if (size > 65536) fail("Cuerpo demasiado grande", 413);
          chunks.push(chunk);
        }
        let b = {};
        if (size) {
          if (!req.headers["content-type"]?.startsWith("application/json"))
            fail("Se requiere application/json", 415);
          try {
            b = JSON.parse(Buffer.concat(chunks).toString("utf8"));
          } catch {
            fail("JSON inválido");
          }
          if (!b || Array.isArray(b) || typeof b !== "object")
            fail("Objeto JSON requerido");
        }
        const token = req.headers.authorization?.match(
          /^Bearer ([a-f0-9]{64})$/,
        )?.[1];
        result = await tx(async (c) => {
          if (url.pathname === "/api/auth/login" && req.method === "POST")
            return login(c, b);
          const u = await authenticate(c, token);
          if (req.method === "GET" && url.pathname === "/api/estado")
            return snapshot(c, u);
          if (
            req.method === "GET" &&
            url.pathname.startsWith("/api/historial/")
          )
            return history(c, u, url.pathname.split("/")[3], url.searchParams);
          if (req.method === "GET" && url.pathname === "/api/panel")
            return report(c, u, url.searchParams);
          if (url.pathname === "/api/auth/logout" && req.method === "POST") {
            await c.query("DELETE FROM sesion WHERE token_hash=$1", [
              digest(token),
            ]);
            return { ok: true };
          }
          const saleKey =
            req.method === "POST" && url.pathname === "/api/ventas"
              ? b.solicitud_id
              : null;
          if (
            saleKey &&
            (typeof saleKey !== "string" ||
              !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
                saleKey,
              ))
          )
            fail("Identificador de cobro inválido");
          const fingerprint = saleKey ? digest(JSON.stringify(b)) : null;
          if (saleKey) {
            const previous = (
              await c.query(
                "SELECT huella,venta_id FROM solicitud_venta WHERE username=$1 AND clave=$2",
                [u.username, saleKey],
              )
            ).rows[0];
            if (previous) {
              if (previous.huella !== fingerprint)
                fail("Este identificador ya corresponde a otro cobro", 409);
              return api(
                c,
                u,
                "GET",
                ["ventas", previous.venta_id],
                {},
                new URLSearchParams(),
              );
            }
          }
          const result = await api(
            c,
            u,
            req.method,
            url.pathname.slice(5).split("/").map(decodeURIComponent),
            b,
            url.searchParams,
          );
          if (saleKey)
            await c.query("INSERT INTO solicitud_venta VALUES($1,$2,$3,$4)", [
              u.username,
              saleKey,
              fingerprint,
              result.id,
            ]);
          return result;
        }, req.method !== "GET");
        if (result?.error && result?.status) {
          status = result.status;
          result = { error: result.error };
        }
      }
      res.writeHead(status);
      res.end(JSON.stringify(result));
    } catch (e) {
      const dbErrors = {
        23505: [409, "Registro duplicado"],
        23503: [409, "Referencia inexistente o registro con dependencias"],
        23514: [400, "Restricción de datos incumplida"],
        23502: [400, "Falta un campo obligatorio"],
        22001: [400, "Texto demasiado largo"],
        22007: [400, "Fecha inválida"],
        22008: [400, "Fecha inválida"],
        "22P02": [400, "Formato inválido"],
        22003: [400, "Número fuera de rango"],
      };
      const mapped = dbErrors[e.code];
      const status = e.status || mapped?.[0] || 500;
      if (status === 500) console.error("API error:", e.code || e.name);
      res.writeHead(status);
      res.end(
        JSON.stringify({
          error: e.status ? e.message : mapped?.[1] || "Error interno",
        }),
      );
    }
  });
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  if (!process.env.DATABASE_URL) throw Error("Configura DATABASE_URL");
  const server = createApp();
  server.requestTimeout = 15000;
  server.listen(
    Number(process.env.PORT || 3001),
    process.env.HOST || "127.0.0.1",
    () => console.log("SuperPOS API escuchando"),
  );
  for (const signal of ["SIGINT", "SIGTERM"])
    process.on(signal, () =>
      server.close(async () => {
        await pool.end();
        process.exit(0);
      }),
    );
}
