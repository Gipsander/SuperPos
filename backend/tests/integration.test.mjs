import { fileURLToPath } from "node:url";
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { pool } from "../src/db.mjs";
import { createApp } from "../src/server.mjs";
import { week3 } from './week3-scenarios.mjs';
if (
  !process.env.DATABASE_URL ||
  !new URL(process.env.DATABASE_URL).pathname.endsWith("/superpos_test")
)
  throw Error("Las pruebas requieren una base dedicada llamada superpos_test");
// La base debe estar vacía: las migraciones/seed fallan antes de borrar datos existentes.
const env = { ...process.env, SEED_PASSWORD: "Testing-only-2026" };
for (const file of ["migrate.mjs", "seed.mjs"])
  execFileSync(
    process.execPath,
    [fileURLToPath(new URL("../scripts/" + file, import.meta.url))],
    { env, stdio: "pipe" },
  );
const server = createApp();
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = "http://127.0.0.1:" + server.address().port;
after(async () => {
  await new Promise((r) => server.close(r));
  await pool.end();
});
async function call(path, method = "GET", data, token) {
  const r = await fetch(base + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    ...(data ? { body: JSON.stringify(data) } : {}),
  });
  return { status: r.status, body: await r.json() };
}
let admin, cash, inv;
test("Semana 2: integración HTTP y PostgreSQL", async (t) => {
  await t.test("salud, acceso protegido y credenciales erróneas", async () => {
    assert.equal((await call("/health")).status, 200);
    assert.equal((await call("/api/productos")).status, 401);
    assert.equal(
      (
        await call("/api/auth/login", "POST", {
          username: "rafael",
          password: "bad",
        })
      ).status,
      401,
    );
  });
  await t.test(
    "login tres roles; hashes y tokens no guardados en claro",
    async () => {
      for (const [name, set] of [
        ["rafael", (v) => (admin = v)],
        ["luis", (v) => (cash = v)],
        ["gipsander", (v) => (inv = v)],
      ]) {
        const r = await call("/api/auth/login", "POST", {
          username: name,
          password: env.SEED_PASSWORD,
        });
        assert.equal(r.status, 200);
        set(r.body.token);
      }
      assert.notEqual(
        (
          await pool.query(
            "SELECT password_hash FROM usuario WHERE username='rafael'",
          )
        ).rows[0].password_hash,
        env.SEED_PASSWORD,
      );
      assert.equal(
        (await pool.query("SELECT 1 FROM sesion WHERE token_hash=$1", [admin]))
          .rowCount,
        0,
      );
    },
  );
  await t.test("permisos de rol y sede", async () => {
    assert.equal((await call("/api/usuarios", "GET", null, cash)).status, 403);
    assert.equal(
      (await call("/api/inventario?sede_id=s2", "GET", null, inv)).status,
      403,
    );
    assert.equal((await call("/api/reportes", "GET", null, inv)).status, 403);
    assert.equal((await call("/api/clientes", "GET", null, inv)).status, 403);
  });
  const sale = {
    sede_id: "s1",
    cliente_cedula: "V-91000001",
    metodo: "tarjeta",
    items: [{ codigo: "R-001", cantidad: 0.333 }],
  };
  let vid;
  await t.test(
    "venta por peso, redondeo, detalle, stock y movimiento",
    async () => {
      const r = await call("/api/ventas", "POST", sale, cash);
      assert.equal(r.status, 200, JSON.stringify(r));
      assert.equal(r.body.total, "2.26");
      vid = r.body.id;
      assert.equal(r.body.items.length, 1);
      assert.equal(
        (
          await pool.query(
            "SELECT cantidad FROM existencia WHERE sede_id='s1' AND producto_codigo='R-001'",
          )
        ).rows[0].cantidad,
        "19.667",
      );
      assert.equal(
        (
          await pool.query(
            "SELECT 1 FROM movimiento_inventario WHERE venta_id=$1",
            [vid],
          )
        ).rowCount,
        1,
      );
    },
  );
  await t.test("cliente y tasa históricos permanecen intactos", async () => {
    assert.equal(
      (
        await call(
          "/api/clientes/V-91000001",
          "PATCH",
          { nombres: "Actualizado" },
          admin,
        )
      ).status,
      200,
    );
    const day = new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Caracas",
    }).format(new Date());
    assert.equal(
      (await call("/api/tasas/" + day, "PUT", { tasa: 60 }, admin)).status,
      200,
    );
    const r = await call("/api/ventas/" + vid, "GET", null, cash);
    assert.equal(r.body.cliente_copia.nombres, "Cliente");
    assert.equal(r.body.tasa, "45.00");
  });
  await t.test("venta inválida es atómica", async () => {
    const before = await pool.query(
      "SELECT * FROM existencia ORDER BY sede_id,producto_codigo",
    );
    const count = (await pool.query("SELECT count(*) FROM venta")).rows[0]
      .count;
    const r = await call(
      "/api/ventas",
      "POST",
      {
        ...sale,
        items: [
          { codigo: "L-001", cantidad: 1 },
          { codigo: "R-001", cantidad: 1000 },
        ],
      },
      cash,
    );
    assert.equal(r.status, 409);
    assert.deepEqual(
      (
        await pool.query(
          "SELECT * FROM existencia ORDER BY sede_id,producto_codigo",
        )
      ).rows,
      before.rows,
    );
    assert.equal(
      (await pool.query("SELECT count(*) FROM venta")).rows[0].count,
      count,
    );
  });
  await t.test(
    "rechaza duplicados, fracciones por unidad y cliente ausente",
    async () => {
      for (const changes of [
        { items: [{ codigo: "L-001", cantidad: 0.5 }] },
        {
          items: [
            { codigo: "L-001", cantidad: 1 },
            { codigo: "L-001", cantidad: 1 },
          ],
        },
        { cliente_cedula: "V-99999" },
        { metodo: "efectivo", recibido: 0 },
      ]) {
        assert.ok(
          (await call("/api/ventas", "POST", { ...sale, ...changes }, cash))
            .status >= 400,
        );
      }
    },
  );
  await t.test(
    "dos cajeros compiten por última existencia sin sobreventa",
    async () => {
      const s = { ...sale, items: [{ codigo: "L-001", cantidad: 20 }] };
      const r = await Promise.all([
        call("/api/ventas", "POST", s, cash),
        call("/api/ventas", "POST", s, cash),
      ]);
      assert.deepEqual(r.map((x) => x.status).sort(), [200, 409]);
      assert.equal(
        (
          await pool.query(
            "SELECT cantidad FROM existencia WHERE sede_id='s1' AND producto_codigo='L-001'",
          )
        ).rows[0].cantidad,
        "0.000",
      );
    },
  );
  await t.test(
    "inventario: entrada, mínimo y habilitación conservan stock",
    async () => {
      assert.equal(
        (
          await call(
            "/api/inventario/entrada",
            "POST",
            { sede_id: "s1", producto_codigo: "L-001", cantidad: 5 },
            inv,
          )
        ).status,
        200,
      );
      assert.equal(
        (
          await call(
            "/api/inventario/minimo",
            "POST",
            { sede_id: "s1", producto_codigo: "L-001", stock_minimo: 8 },
            inv,
          )
        ).status,
        200,
      );
      const r = await call(
        "/api/inventario/habilitar",
        "POST",
        { sede_id: "s1", producto_codigo: "L-001", habilitado: false },
        admin,
      );
      assert.equal(r.body.cantidad, "5.000");
      assert.equal(
        (
          await call(
            "/api/inventario/entrada",
            "POST",
            { sede_id: "s1", producto_codigo: "L-001", cantidad: 1 },
            inv,
          )
        ).status,
        400,
      );
    },
  );
  await t.test(
    "sedes: alta, eliminar vacía y proteger historial/última activa",
    async () => {
      const r = await call(
        "/api/sedes",
        "POST",
        {
          codigo: "OESTE",
          nombre: "Oeste",
          estado: "Lara",
          ciudad: "Cabudare",
          direccion: "Calle 1",
        },
        admin,
      );
      assert.equal(r.status, 200);
      assert.equal(
        (await call("/api/sedes/" + r.body.id, "DELETE", null, admin)).status,
        200,
      );
      assert.equal(
        (await call("/api/sedes/s1", "DELETE", null, admin)).status,
        400,
      );
      assert.equal(
        (await call("/api/sedes/s2", "PATCH", { activa: false }, admin)).status,
        200,
      );
      assert.equal(
        (await call("/api/sedes/s1", "PATCH", { activa: false }, admin)).status,
        400,
      );
    },
  );
  await t.test(
    "protección último administrador, invalidación de sesiones",
    async () => {
      assert.equal(
        (await call("/api/usuarios/rafael", "PATCH", { activo: false }, admin))
          .status,
        400,
      );
      assert.equal(
        (await call("/api/usuarios/luis", "PATCH", { activo: false }, admin))
          .status,
        200,
      );
      assert.equal((await call("/api/me", "GET", null, cash)).status, 401);
    },
  );
  await t.test("catálogo, precio e historial", async () => {
    const p = {
      codigo: "T-001",
      nombre: "Prueba",
      categoria: "Despensa",
      unidad_medida: "unidad",
      precio_global: 3,
    };
    assert.equal((await call("/api/productos", "POST", p, admin)).status, 200);
    assert.equal((await call("/api/productos", "POST", p, admin)).status, 409);
    assert.equal(
      (await call("/api/productos/T-001/precio", "POST", { precio: 4 }, admin))
        .status,
      200,
    );
    const history = await call("/api/precios", "GET", null, admin);
    assert.equal(history.body[0].nuevo, "4.00");
  });
  await t.test("reportes, fechas y SQL parametrizado", async () => {
    const r = await call("/api/reportes", "GET", null, admin);
    assert.equal(r.status, 200);
    assert.equal(Number(r.body.resumen.ventas), 2);
    assert.equal(
      (await call("/api/reportes?fecha=bad", "GET", null, admin)).status,
      400,
    );
    assert.equal(
      (
        await call(
          "/api/clientes?q=" + encodeURIComponent("' OR 1=1 --"),
          "GET",
          null,
          admin,
        )
      ).body.length,
      0,
    );
  });
  await t.test("restricciones directas en PostgreSQL", async () => {
    await assert.rejects(
      pool.query("UPDATE existencia SET cantidad=-1 WHERE sede_id='s1'"),
      (e) => e.code === "23514",
    );
    await assert.rejects(
      pool.query(
        "INSERT INTO existencia(sede_id,producto_codigo) VALUES('missing','L-001')",
      ),
      (e) => e.code === "23503",
    );
  });
  await t.test("selección masiva atómica y confirmación de stock", async () => {
    const body = {
      sede_id: "s1",
      productos: ["L-001", "R-001"],
      habilitado: false,
    };
    assert.equal(
      (await call("/api/inventario/habilitar-lote", "POST", body, admin))
        .status,
      409,
    );
    assert.equal(
      (
        await call(
          "/api/inventario/habilitar-lote",
          "POST",
          { ...body, confirmar_stock: true },
          admin,
        )
      ).status,
      200,
    );
    assert.equal(
      (
        await call(
          "/api/inventario/habilitar-lote",
          "POST",
          { ...body, habilitado: true },
          admin,
        )
      ).status,
      200,
    );
    assert.equal(
      (
        await call(
          "/api/inventario/habilitar-lote",
          "POST",
          { ...body, productos: ["L-001", "MISSING"], confirmar_stock: true },
          admin,
        )
      ).status,
      400,
    );
    assert.equal(
      (
        await pool.query(
          "SELECT habilitado FROM existencia WHERE sede_id='s1' AND producto_codigo='L-001'",
        )
      ).rows[0].habilitado,
      true,
    );
  });
  await t.test(
    "sesión expirada y revocación al cambiar contraseña",
    async () => {
      const login = await call("/api/auth/login", "POST", {
        username: "gipsander",
        password: env.SEED_PASSWORD,
      });
      await pool.query(
        "UPDATE sesion SET vence=now()-interval '1 second' WHERE username='gipsander'",
      );
      assert.equal(
        (await call("/api/me", "GET", null, login.body.token)).status,
        401,
      );
      assert.equal(
        (
          await call(
            "/api/usuarios/gipsander",
            "PATCH",
            { password: "UnaNuevaClave-2026" },
            admin,
          )
        ).status,
        200,
      );
      assert.equal(
        (
          await call("/api/auth/login", "POST", {
            username: "gipsander",
            password: env.SEED_PASSWORD,
          })
        ).status,
        401,
      );
    },
  );
  await t.test(
    "caja consulta solo sede propia y rechaza líneas malformadas",
    async () => {
      await call("/api/usuarios/luis", "PATCH", { activo: true }, admin);
      const r = await call("/api/auth/login", "POST", {
        username: "luis",
        password: env.SEED_PASSWORD,
      });
      cash = r.body.token;
      assert.equal(
        (await call("/api/caja/productos", "GET", null, cash)).status,
        200,
      );
      assert.equal(
        (await call("/api/tasa-actual", "GET", null, cash)).status,
        200,
      );
      assert.equal(
        (await call("/api/ventas", "POST", { ...sale, items: [null] }, cash))
          .status,
        400,
      );
      assert.equal(
        (await call("/api/tasas/2000-01-01", "PUT", { tasa: 1 }, admin)).status,
        400,
      );
    },
  );
  await t.test("limitación de intentos de acceso", async () => {
    for (let i = 0; i < 10; i++)
      assert.equal(
        (
          await call("/api/auth/login", "POST", {
            username: "noexiste",
            password: "incorrecta",
          })
        ).status,
        401,
      );
    assert.equal(
      (
        await call("/api/auth/login", "POST", {
          username: "noexiste",
          password: "incorrecta",
        })
      ).status,
      429,
    );
  });
  await week3(t,call,pool,admin);
  await t.test("migración repetible y logout", async () => {
    execFileSync(
      process.execPath,
      [fileURLToPath(new URL("../scripts/migrate.mjs", import.meta.url))],
      { env, stdio: "pipe" },
    );
    assert.equal(
      (await call("/api/auth/logout", "POST", {}, admin)).status,
      200,
    );
    assert.equal((await call("/api/me", "GET", null, admin)).status, 401);
  });
});
