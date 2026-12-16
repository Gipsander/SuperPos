import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
export async function week3(t, call, pool, admin) {
  const password = "Testing-week3-2026";
  const branch = await call(
    "/api/sedes",
    "POST",
    {
      codigo: "WEEK3",
      nombre: "Semana Tres",
      estado: "Lara",
      ciudad: "Barquisimeto",
      direccion: "Pruebas aisladas",
      activa: true,
    },
    admin,
  );
  assert.equal(branch.status, 200);
  const sede = branch.body.id;
  for (const [username, role] of [
    ["week3cash", "cajero"],
    ["week3inv", "inventario"],
  ])
    assert.equal(
      (
        await call(
          "/api/usuarios",
          "POST",
          {
            username,
            name: username,
            role,
            sede_id: sede,
            password,
            activo: true,
          },
          admin,
        )
      ).status,
      200,
    );
  const cash = (
    await call("/api/auth/login", "POST", { username: "week3cash", password })
  ).body.token;
  const inv = (
    await call("/api/auth/login", "POST", { username: "week3inv", password })
  ).body.token;
  const client = {
    cedula: "V-93000001",
    nombres: "Prueba Semana",
    apellidos: "Tres",
    telefono: "04140000000",
    direccion: "Pruebas",
  };
  assert.equal((await call("/api/clientes", "POST", client, cash)).status, 200);
  const product = {
    codigo: "W3-001",
    nombre: "Producto Semana Tres",
    categoria: "Despensa",
    unidad_medida: "unidad",
    precio_global: 2,
    activo: true,
    sedes: [sede],
  };
  await t.test(
    "semana 3: producto y disponibilidad atómicos, errores sin alta parcial",
    async () => {
      assert.equal(
        (
          await call(
            "/api/productos",
            "POST",
            { ...product, sedes: ["no-existe"] },
            admin,
          )
        ).status,
        400,
      );
      assert.equal(
        (
          await pool.query("SELECT 1 FROM producto WHERE codigo=$1", [
            product.codigo,
          ])
        ).rowCount,
        0,
      );
      assert.equal(
        (await call("/api/productos", "POST", product, admin)).status,
        200,
      );
      assert.equal(
        (
          await call(
            "/api/inventario/entrada",
            "POST",
            { sede_id: sede, producto_codigo: product.codigo, cantidad: 50 },
            inv,
          )
        ).status,
        200,
      );
    },
  );
  await t.test(
    "semana 3: estado por rol, sin credenciales ni sedes ajenas",
    async () => {
      for (const [token, role] of [
        [cash, "cajero"],
        [inv, "inventario"],
        [admin, "admin"],
      ]) {
        const r = await call("/api/estado", "GET", null, token);
        assert.equal(r.status, 200);
        assert.ok(!JSON.stringify(r.body).includes("password_hash"));
        assert.ok(r.body.usuarios.every((u) => u.password === ""));
        if (role !== "admin") {
          assert.deepEqual(
            r.body.sedes.map((s) => s.id),
            [sede],
          );
          assert.ok(r.body.existencias.every((e) => e.sedeId === sede));
          assert.equal(r.body.usuarios.length, 1);
        }
        if (role === "inventario") {
          assert.deepEqual(r.body.clientes, []);
          assert.deepEqual(r.body.ventas, []);
        }
        if (role === "cajero") {
          assert.deepEqual(r.body.movimientos, []);
          assert.deepEqual(r.body.historialPrecios, []);
        }
      }
      assert.equal((await call("/api/estado")).status, 401);
    },
  );
  const sale = {
    sede_id: sede,
    cliente_cedula: client.cedula,
    metodo: "tarjeta",
    items: [{ codigo: product.codigo, cantidad: 1 }],
  };
  await t.test(
    "semana 3: reintento concurrente devuelve la misma venta y descuenta una vez",
    async () => {
      const body = { ...sale, solicitud_id: randomUUID() };
      const result = await Promise.all([
        call("/api/ventas", "POST", body, cash),
        call("/api/ventas", "POST", body, cash),
      ]);
      assert.ok(result.every((r) => r.status === 200));
      assert.equal(result[0].body.id, result[1].body.id);
      assert.equal(
        (
          await pool.query(
            "SELECT cantidad FROM existencia WHERE sede_id=$1 AND producto_codigo=$2",
            [sede, product.codigo],
          )
        ).rows[0].cantidad,
        "49.000",
      );
      assert.equal(
        (
          await call(
            "/api/ventas",
            "POST",
            { ...body, items: [{ codigo: product.codigo, cantidad: 2 }] },
            cash,
          )
        ).status,
        409,
      );
    },
  );
  await t.test(
    "semana 3: precio o tasa desactualizados no generan cobro",
    async () => {
      for (const change of [{ total_esperado: 1 }, { tasa_esperada: 0.01 }])
        assert.equal(
          (
            await call(
              "/api/ventas",
              "POST",
              { ...sale, ...change, solicitud_id: randomUUID() },
              cash,
            )
          ).status,
          409,
        );
      assert.equal(
        (
          await pool.query("SELECT count(*) FROM venta WHERE sede_id=$1", [
            sede,
          ])
        ).rows[0].count,
        "1",
      );
    },
  );
  await t.test(
    "semana 3: historiales de más de 200 filas sin omisiones, permisos y cursores",
    async () => {
      await pool.query(
        "INSERT INTO movimiento_inventario(id,sede_id,producto_codigo,fecha,tipo,cantidad,motivo) SELECT 'W3M-'||n,$1,$2,now(),'ENTRADA',1,'Fixture paginación' FROM generate_series(1,205) n",
        [sede, product.codigo],
      );
      let cursor = null;
      const ids = [];
      do {
        const r = await call(
          "/api/historial/movimientos?sede_id=" +
            sede +
            (cursor ? "&cursor=" + encodeURIComponent(cursor) : ""),
          "GET",
          null,
          inv,
        );
        assert.equal(r.status, 200);
        ids.push(...r.body.items.map((m) => m.id));
        cursor = r.body.next;
      } while (cursor);
      assert.equal(ids.length, 207);
      assert.equal(new Set(ids).size, 207);
      assert.equal(
        (await call("/api/historial/movimientos?sede_id=s1", "GET", null, inv))
          .status,
        403,
      );
      assert.equal(
        (await call("/api/historial/ventas", "GET", null, inv)).status,
        403,
      );
      assert.equal(
        (await call("/api/historial/precios", "GET", null, cash)).status,
        403,
      );
      assert.equal(
        (await call("/api/historial/ventas?cursor=invalid", "GET", null, admin))
          .status,
        400,
      );
      assert.equal(
        (await call("/api/historial/ventas?limit=0", "GET", null, admin))
          .status,
        400,
      );
    },
  );
  await t.test(
    "semana 3: reportes completos por fecha/sede, independientes del límite de listas",
    async () => {
      await pool.query(
        "INSERT INTO venta SELECT 'W3V-'||n,sede_id,cliente_cedula,fecha,total,metodo,cliente_copia,cajero_nombre,cajero_username,recibido,tasa FROM venta CROSS JOIN generate_series(1,205) n WHERE sede_id=$1",
        [sede],
      );
      const { rows: [other] } = await pool.query(
        `INSERT INTO venta_item
         SELECT 'W3V-1',1,codigo,nombre,unidad_medida,10,0.10
         FROM producto WHERE codigo <> $1 ORDER BY codigo LIMIT 1
         RETURNING producto_codigo`,
        [product.codigo],
      );
      const day = (
        await pool.query(
          "SELECT to_char(now() AT TIME ZONE 'America/Caracas','YYYY-MM-DD') dia",
        )
      ).rows[0].dia;
      const r = await call(
        "/api/panel?fecha=" + day + "&modo=dia&sede_id=" + sede,
        "GET",
        null,
        admin,
      );
      assert.equal(r.status, 200);
      assert.equal(r.body.resumen.ventas, "206");
      assert.equal(r.body.productos[0].codigo, product.codigo);
      assert.equal(r.body.productosPorUnidades[0].codigo, other.producto_codigo);
      assert.equal(Number(r.body.productosPorUnidades[0].cantidad), 10);
      assert.equal(Number(r.body.resumen.usd), 412);
      assert.equal(Number(r.body.cajeros[0].usd), 412);
      assert.equal(Number(r.body.sedes[0].usd), 412);
      assert.equal(
        (
          await call(
            "/api/panel?fecha=2000-01-01&sede_id=" + sede,
            "GET",
            null,
            admin,
          )
        ).body.resumen.ventas,
        "0",
      );
      assert.equal(
        (await call("/api/panel?fecha=" + day, "GET", null, cash)).status,
        403,
      );
      assert.equal(
        (await call("/api/panel?fecha=2026-02-30", "GET", null, admin)).status,
        400,
      );
    },
  );
  await t.test(
    "semana 3: clientes de más de 200 disponibles para la interfaz",
    async () => {
      await pool.query(
        "INSERT INTO cliente SELECT 'V-'||(94000000+n),'Cliente Demo','Prueba','04140000000','Pruebas',null FROM generate_series(1,205) n",
      );
      const r = await call("/api/estado", "GET", null, cash);
      assert.equal(r.status, 200);
      assert.ok(r.body.clientes.some((c) => c.cedula === "V-94000205"));
    },
  );
}
