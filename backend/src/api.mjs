import {
  rows,
  one,
  id,
  fail,
  text,
  number,
  boolean,
  role,
  branch,
} from "./db.mjs";
import { hash, password } from "./auth.mjs";
const publicUser = "username,name,role,sede_id,activo";
const code = (v) => {
  v = text(v, 16, 2).toUpperCase();
  if (!/^[A-Z0-9-]+$/.test(v)) fail("Código inválido");
  return v;
};
const doc = (v) => {
  const m = /^([VEJG])?([0-9]+)$/.exec(
    text(v, 128)
      .toUpperCase()
      .replace(/[.\s-]/g, ""),
  );
  if (!m || !/[1-9]/.test(m[2])) fail("Documento inválido");
  const p = m[1] || "V";
  return p + "-" + (/[VE]/.test(p) ? m[2].replace(/^0+(?=\d)/, "") : m[2]);
};
const phone = (v, min = 10) => {
  v = text(v, 16);
  if (!new RegExp("^\\+?[0-9]{" + min + ",15}$").test(v))
    fail("Teléfono inválido");
  return v;
};
async function exists(c, table, key, value) {
  const r = await one(c, `SELECT * FROM ${table} WHERE ${key}=$1`, [value]);
  if (!r) fail("Registro no encontrado", 404);
  return r;
}
async function lastAdmin(c, username) {
  if (
    !(await one(
      c,
      "SELECT 1 FROM usuario WHERE role='admin' AND activo AND username<>$1",
      [username],
    ))
  )
    fail("Debe quedar un administrador activo");
}
async function lastBranch(c, s) {
  if (!(await one(c, "SELECT 1 FROM sede WHERE activa AND id<>$1", [s])))
    fail("Debe quedar una sede activa");
}
export async function api(c, u, method, path, b, q) {
  const [resource, key, action] = path;
  const sede = q.get("sede_id") || u.sede_id;
  if (method === "GET") {
    if (resource === "caja" && key === "productos") {
      role(u, "cajero");
      await branch(c, u, u.sede_id);
      return rows(
        c,
        `SELECT p.*,e.cantidad FROM producto p JOIN existencia e ON e.producto_codigo=p.codigo WHERE e.sede_id=$1 AND e.habilitado AND p.activo ORDER BY (e.cantidad=0),p.nombre`,
        [u.sede_id],
      );
    }
    if (resource === "tasa-actual") {
      return (
        (await one(
          c,
          "SELECT fecha,tasa FROM tasa_dia WHERE fecha<=(now() AT TIME ZONE 'America/Caracas')::date ORDER BY fecha DESC LIMIT 1",
        )) ?? { tasa: null }
      );
    }

    if (resource === "me") return u;
    if (resource === "usuarios") {
      role(u, "admin");
      return rows(c, `SELECT ${publicUser} FROM usuario ORDER BY username`);
    }
    if (resource === "sedes")
      return rows(c, "SELECT * FROM sede WHERE $1 OR id=$2 ORDER BY codigo", [
        u.role === "admin",
        u.sede_id,
      ]);
    if (resource === "categorias")
      return rows(c, "SELECT * FROM categoria ORDER BY nombre");
    if (resource === "unidades")
      return rows(c, "SELECT * FROM unidad_medida ORDER BY nombre");
    if (resource === "productos")
      return rows(c, "SELECT * FROM producto ORDER BY codigo");
    if (resource === "clientes") {
      role(u, "admin", "cajero");
      return rows(
        c,
        "SELECT * FROM cliente WHERE cedula ILIKE $1 OR nombres ILIKE $1 OR apellidos ILIKE $1 ORDER BY cedula LIMIT 200",
        ["%" + (q.get("q") || "") + "%"],
      );
    }
    if (resource === "tasas") {
      role(u, "admin");
      return rows(c, "SELECT * FROM tasa_dia ORDER BY fecha DESC LIMIT 366");
    }
    if (resource === "precios") {
      role(u, "admin", "inventario");
      return rows(
        c,
        "SELECT * FROM cambio_precio ORDER BY fecha DESC LIMIT 200",
      );
    }
    if (resource === "inventario") {
      role(u, "admin", "inventario");
      await branch(c, u, sede);
      return rows(
        c,
        `SELECT e.*,p.nombre,p.unidad_medida,p.precio_global,greatest(0,e.stock_minimo-e.cantidad) AS faltan FROM existencia e JOIN producto p ON p.codigo=e.producto_codigo WHERE e.sede_id=$1 AND e.habilitado AND p.activo ORDER BY p.nombre`,
        [sede],
      );
    }
    if (resource === "movimientos") {
      role(u, "admin", "inventario");
      await branch(c, u, sede);
      return rows(
        c,
        "SELECT * FROM movimiento_inventario WHERE sede_id=$1 ORDER BY fecha DESC LIMIT 200",
        [sede],
      );
    }
    if (resource === "ventas") {
      role(u, "admin", "cajero");
      if (key) {
        const v = await exists(c, "venta", "id", key);
        if (u.role !== "admin" && v.sede_id !== u.sede_id)
          fail("Sede no autorizada", 403);
        return {
          ...v,
          items: await rows(
            c,
            "SELECT * FROM venta_item WHERE venta_id=$1 ORDER BY linea",
            [key],
          ),
        };
      }
      return rows(
        c,
        "SELECT * FROM venta WHERE ($1 OR sede_id=$2) ORDER BY fecha DESC LIMIT 200",
        [u.role === "admin", u.sede_id],
      );
    }
    if (resource === "reportes") {
      role(u, "admin");
      const day =
        q.get("fecha") ||
        new Intl.DateTimeFormat("en-CA", {
          timeZone: "America/Caracas",
        }).format(new Date());
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) fail("Fecha inválida");
      const days = q.get("modo") === "semana" ? 6 : 0;
      const filter =
        "WHERE (fecha AT TIME ZONE 'America/Caracas')::date BETWEEN $1::date-$2::int AND $1::date AND ($3::text IS NULL OR sede_id=$3)";
      const args = [day, days, q.get("sede_id")];
      return {
        resumen: await one(
          c,
          "SELECT count(*) AS ventas,coalesce(sum(total),0) AS usd,coalesce(sum(total*tasa),0) AS bs FROM venta " +
            filter,
          args,
        ),
        serie: await rows(
          c,
          "SELECT date_trunc('hour',fecha AT TIME ZONE 'America/Caracas') AS hora,sum(total) AS usd,sum(total*tasa) AS bs FROM venta " +
            filter +
            " GROUP BY 1 ORDER BY 1",
          args,
        ),
        cajeros: await rows(
          c,
          "SELECT cajero_username,sum(total) AS usd FROM venta " +
            filter +
            " GROUP BY 1 ORDER BY 2 DESC",
          args,
        ),
        productos: await rows(
          c,
          "SELECT i.producto_codigo,sum(i.cantidad) AS cantidad,sum(round(i.precio*i.cantidad,2)) AS usd FROM venta_item i JOIN (SELECT id FROM venta " +
            filter +
            ") v ON v.id=i.venta_id GROUP BY 1 ORDER BY 3 DESC",
          args,
        ),
      };
    }
  }
  if (resource === "usuarios") {
    role(u, "admin");
    if (method === "DELETE") {
      const old = await exists(c, "usuario", "username", key);
      if (old.role === "admin" && old.activo) await lastAdmin(c, key);
      await c.query("DELETE FROM usuario WHERE username=$1", [key]);
      return { deleted: true };
    }
    if (method === "POST" || method === "PATCH") {
      const old = key ? await exists(c, "usuario", "username", key) : null;
      const v = { ...old, ...b };
      const username = old?.username || text(v.username, 30, 3).toLowerCase();
      if (!/^[a-z0-9._-]+$/.test(username)) fail("Usuario inválido");
      if (!["admin", "cajero", "inventario"].includes(v.role))
        fail("Rol inválido");
      await branch(c, u, v.sede_id);
      if (
        old?.role === "admin" &&
        old.activo &&
        (!v.activo || v.role !== "admin")
      )
        await lastAdmin(c, key);
      const h = b.password
        ? await hash(password(b.password))
        : old?.password_hash;
      if (!h) fail("Contraseña requerida");
      const params = [
        username,
        text(v.name, 80, 2),
        v.role,
        v.sede_id,
        boolean(v.activo ?? true),
        h,
      ];
      const sql = old
        ? `UPDATE usuario SET name=$2,role=$3,sede_id=$4,activo=$5,password_hash=$6 WHERE username=$1 RETURNING ${publicUser}`
        : `INSERT INTO usuario(username,name,role,sede_id,activo,password_hash) VALUES($1,$2,$3,$4,$5,$6) RETURNING ${publicUser}`;
      const result = await one(c, sql, params);
      if (old) await c.query("DELETE FROM sesion WHERE username=$1", [key]);
      return result;
    }
  }
  if (resource === "sedes") {
    role(u, "admin");
    if (method === "DELETE") {
      const old = await exists(c, "sede", "id", key);
      if (old.activa) await lastBranch(c, key);
      const used = await one(
        c,
        `SELECT 1 WHERE EXISTS(SELECT 1 FROM usuario WHERE sede_id=$1) OR EXISTS(SELECT 1 FROM venta WHERE sede_id=$1) OR EXISTS(SELECT 1 FROM movimiento_inventario WHERE sede_id=$1) OR EXISTS(SELECT 1 FROM existencia WHERE sede_id=$1 AND cantidad>0)`,
        [key],
      );
      if (used) fail("Sede con actividad: desactívala");
      await c.query("DELETE FROM existencia WHERE sede_id=$1", [key]);
      await c.query("DELETE FROM sede WHERE id=$1", [key]);
      return { deleted: true };
    }
    if (method === "POST" || method === "PATCH") {
      const old = key ? await exists(c, "sede", "id", key) : null;
      const v = { ...old, ...b };
      if (old?.activa && v.activa === false) await lastBranch(c, key);
      const params = [
        old?.id || (await id(c, "S-")),
        code(v.codigo),
        text(v.nombre, 80, 2),
        text(v.estado, 60),
        text(v.ciudad, 60),
        text(v.direccion),
        boolean(v.activa ?? true),
      ];
      const result = await one(
        c,
        old
          ? "UPDATE sede SET codigo=$2,nombre=$3,estado=$4,ciudad=$5,direccion=$6,activa=$7 WHERE id=$1 RETURNING *"
          : "INSERT INTO sede VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING *",
        params,
      );
      if (!old)
        await c.query(
          "INSERT INTO existencia(sede_id,producto_codigo) SELECT $1,codigo FROM producto",
          [result.id],
        );
      return result;
    }
  }
  if (resource === "clientes" && (method === "POST" || method === "PATCH")) {
    role(u, ...(method === "POST" ? ["admin", "cajero"] : ["admin"]));
    const old = key ? await exists(c, "cliente", "cedula", key) : null;
    const v = { ...old, ...b };
    const cedula = doc(v.cedula);
    const empresa = /^[JG]/.test(cedula);
    const p = [
      cedula,
      text(v.nombres, 120, 2),
      empresa ? "" : text(v.apellidos, 80, 2),
      phone(v.telefono),
      text(v.direccion, 300),
      v.telefono_conocido ? phone(v.telefono_conocido, 7) : null,
    ];
    return one(
      c,
      old
        ? "UPDATE cliente SET cedula=$1,nombres=$2,apellidos=$3,telefono=$4,direccion=$5,telefono_conocido=$6 WHERE cedula=$7 RETURNING *"
        : "INSERT INTO cliente VALUES($1,$2,$3,$4,$5,$6) RETURNING *",
      old ? [...p, key] : p,
    );
  }
  if (resource === "productos") {
    role(u, "admin");
    if (action === "precio" && method === "POST") {
      const p = await exists(c, "producto", "codigo", key);
      const nuevo = number(b.precio, 0, 9999999999.99);
      if (Number(p.precio_global) === nuevo) fail("El precio no cambió");
      await c.query("UPDATE producto SET precio_global=$2 WHERE codigo=$1", [
        key,
        nuevo,
      ]);
      await c.query(
        "INSERT INTO cambio_precio VALUES($1,$2,$3,$4,$5,now(),$6)",
        [await id(c, "H-"), key, p.nombre, p.precio_global, nuevo, u.username],
      );
      return { precio: nuevo };
    }
    if (method === "POST" || method === "PATCH") {
      const old = key ? await exists(c, "producto", "codigo", key) : null;
      const v = { ...old, ...b };
      const codigo = old?.codigo || code(v.codigo);
      const barras = v.codigo_barras ? text(v.codigo_barras, 8, 8) : null;
      if (barras && !/^\d{8}$/.test(barras)) fail("Barras: 8 dígitos");
      if (
        await one(
          c,
          "SELECT 1 FROM producto WHERE codigo<>$1 AND (codigo=$2 OR codigo_barras=$1)",
          [codigo, barras],
        )
      )
        fail("Colisión de código");
      if (
        old &&
        b.precio_global !== undefined &&
        Number(old.precio_global) !== b.precio_global
      )
        fail("Usa la operación de precio");
      if (old && old.unidad_medida !== v.unidad_medida)
        fail("La unidad no se cambia después del alta");
      const p = [
        codigo,
        barras,
        text(v.nombre, 120, 2),
        text(v.categoria, 40),
        text(v.unidad_medida, 20),
        old?.precio_global ?? number(v.precio_global, 0, 9999999999.99),
        boolean(v.activo ?? true),
      ];
      const result = await one(
        c,
        old
          ? "UPDATE producto SET codigo_barras=$2,nombre=$3,categoria=$4,unidad_medida=$5,precio_global=$6,activo=$7 WHERE codigo=$1 RETURNING *"
          : "INSERT INTO producto VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING *",
        p,
      );
      if (!old)
        await c.query(
          "INSERT INTO existencia(sede_id,producto_codigo) SELECT id,$1 FROM sede",
          [codigo],
        );
      // Alta/edición y disponibilidad forman una sola transacción.
      if (b.sedes !== undefined) {
        if (
          !Array.isArray(b.sedes) ||
          b.sedes.some((s) => typeof s !== "string")
        )
          fail("Sedes inválidas");
        for (const sedeId of new Set(b.sedes)) await branch(c, u, sedeId);
        await c.query(
          "UPDATE existencia SET habilitado=(sede_id=ANY($2::text[])) WHERE producto_codigo=$1 AND sede_id IN (SELECT id FROM sede WHERE activa)",
          [codigo, b.sedes],
        );
      }
      return result;
    }
  }
  if (resource === "tasas" && method === "PUT") {
    role(u, "admin");
    const today = (
      await one(
        c,
        "SELECT to_char(now() AT TIME ZONE 'America/Caracas','YYYY-MM-DD') AS dia",
      )
    ).dia;
    if (key !== today) fail("Solo se edita la tasa de hoy");
    return one(
      c,
      "INSERT INTO tasa_dia VALUES($1,$2) ON CONFLICT(fecha) DO UPDATE SET tasa=excluded.tasa RETURNING *",
      [today, number(b.tasa, 0.01, 10000000)],
    );
  }
  if (
    resource === "inventario" &&
    key === "habilitar-lote" &&
    method === "POST"
  ) {
    role(u, "admin");
    await branch(c, u, b.sede_id);
    if (
      !Array.isArray(b.productos) ||
      !b.productos.length ||
      b.productos.length > 200
    )
      fail("Selecciona entre 1 y 200 productos");
    boolean(b.habilitado);
    const productos = [...new Set(b.productos.map(code))];
    for (const codigo of productos) {
      const e = await one(
        c,
        "SELECT * FROM existencia WHERE sede_id=$1 AND producto_codigo=$2",
        [b.sede_id, codigo],
      );
      if (!e) fail("Producto no asociado a la sede");
      if (!b.habilitado && Number(e.cantidad) > 0 && b.confirmar_stock !== true)
        fail("Confirma ocultar productos con stock", 409);
    }
    await c.query(
      "UPDATE existencia SET habilitado=$3 WHERE sede_id=$1 AND producto_codigo=ANY($2::text[])",
      [b.sede_id, productos, b.habilitado],
    );
    return { actualizados: productos.length };
  }
  if (resource === "inventario" && method === "POST") {
    role(u, "admin", "inventario");
    await branch(c, u, b.sede_id);
    const p = await exists(c, "producto", "codigo", b.producto_codigo);
    const e = await one(
      c,
      "SELECT * FROM existencia WHERE sede_id=$1 AND producto_codigo=$2 FOR UPDATE",
      [b.sede_id, p.codigo],
    );
    if (!e) fail("Existencia no encontrada");
    if (key === "habilitar") {
      role(u, "admin");
      await c.query(
        "UPDATE existencia SET habilitado=$3 WHERE sede_id=$1 AND producto_codigo=$2",
        [b.sede_id, p.codigo, boolean(b.habilitado)],
      );
    } else {
      if (!p.activo || !e.habilitado) fail("Producto no operativo");
      if (key === "minimo")
        await c.query(
          "UPDATE existencia SET stock_minimo=$3 WHERE sede_id=$1 AND producto_codigo=$2",
          [b.sede_id, p.codigo, number(b.stock_minimo, 0, 100000, 0)],
        );
      else if (key === "entrada") {
        const n = number(
          b.cantidad,
          0.001,
          100000,
          p.unidad_medida === "kg" ? 3 : 0,
        );
        await c.query(
          "UPDATE existencia SET cantidad=cantidad+$3 WHERE sede_id=$1 AND producto_codigo=$2",
          [b.sede_id, p.codigo, n],
        );
        await c.query(
          "INSERT INTO movimiento_inventario VALUES($1,$2,$3,now(),'ENTRADA',$4,$5,NULL)",
          [
            await id(c, "M-"),
            b.sede_id,
            p.codigo,
            n,
            text(b.motivo || "Ingreso de mercancía", 120),
          ],
        );
      } else fail("Operación desconocida", 404);
    }
    return one(
      c,
      "SELECT * FROM existencia WHERE sede_id=$1 AND producto_codigo=$2",
      [b.sede_id, p.codigo],
    );
  }
  if (resource === "ventas" && method === "POST") {
    role(u, "cajero");
    await branch(c, u, b.sede_id);
    const customer = await exists(
      c,
      "cliente",
      "cedula",
      doc(b.cliente_cedula),
    );
    if (!Array.isArray(b.items) || !b.items.length || b.items.length > 200)
      fail("Carrito inválido");
    if (!["efectivo", "tarjeta", "transferencia"].includes(b.metodo))
      fail("Método inválido");
    if (
      b.items.some(
        (line) =>
          !line || typeof line !== "object" || typeof line.codigo !== "string",
      )
    )
      fail("L�nea de carrito inv�lida");
    const seen = new Set();
    const items = [];
    let total = "0";
    for (const line of [...b.items].sort((a, z) =>
      String(a.codigo).localeCompare(String(z.codigo)),
    )) {
      if (seen.has(line.codigo)) fail("Producto duplicado");
      seen.add(line.codigo);
      const p = await exists(c, "producto", "codigo", line.codigo);
      const e = await one(
        c,
        "SELECT * FROM existencia WHERE sede_id=$1 AND producto_codigo=$2 FOR UPDATE",
        [b.sede_id, p.codigo],
      );
      const qty = number(
        line.cantidad,
        0.001,
        100000,
        p.unidad_medida === "kg" ? 3 : 0,
      );
      if (!p.activo || !e?.habilitado || Number(e.cantidad) < qty)
        fail("Stock insuficiente o producto no operativo", 409);
      total = (
        await one(
          c,
          "SELECT $1::numeric+round($2::numeric*$3::numeric,2) AS total",
          [total, p.precio_global, qty],
        )
      ).total;
      items.push({ ...p, cantidad: qty });
    }
    const recibido =
      b.metodo === "efectivo" ? number(b.recibido, 0, 999999999999.99) : null;
    if (b.metodo === "efectivo" && recibido < Number(total))
      fail("Efectivo insuficiente");
    const rate = await one(
      c,
      "SELECT tasa FROM tasa_dia WHERE fecha<=(now() AT TIME ZONE 'America/Caracas')::date ORDER BY fecha DESC LIMIT 1",
    );
    if (!rate) fail("El administrador debe registrar una tasa");
    if (
      (b.total_esperado !== undefined &&
        number(b.total_esperado, 0, 999999999999.99) !== Number(total)) ||
      (b.tasa_esperada !== undefined &&
        number(b.tasa_esperada, 0.01, 10000000) !== Number(rate.tasa))
    )
      fail(
        "El precio o la tasa cambió. Actualiza los datos y revisa el cobro.",
        409,
      );
    const vid = await id(c, "V-");
    const sale = await one(
      c,
      "INSERT INTO venta(id,sede_id,cliente_cedula,fecha,total,metodo,cliente_copia,cajero_nombre,cajero_username,recibido,tasa) VALUES($1,$2,$3,now(),$4,$5,$6,$7,$8,$9,$10) RETURNING *",
      [
        vid,
        b.sede_id,
        customer.cedula,
        total,
        b.metodo,
        customer,
        u.name,
        u.username,
        recibido,
        rate.tasa,
      ],
    );
    for (const [i, p] of items.entries()) {
      await c.query("INSERT INTO venta_item VALUES($1,$2,$3,$4,$5,$6,$7)", [
        vid,
        i + 1,
        p.codigo,
        p.nombre,
        p.unidad_medida,
        p.cantidad,
        p.precio_global,
      ]);
      await c.query(
        "UPDATE existencia SET cantidad=cantidad-$3 WHERE sede_id=$1 AND producto_codigo=$2",
        [b.sede_id, p.codigo, p.cantidad],
      );
      await c.query(
        "INSERT INTO movimiento_inventario VALUES($1,$2,$3,now(),'SALIDA',$4,'Venta POS / Caja',$5)",
        [await id(c, "M-"), b.sede_id, p.codigo, p.cantidad, vid],
      );
    }
    return {
      ...sale,
      items: await rows(
        c,
        "SELECT * FROM venta_item WHERE venta_id=$1 ORDER BY linea",
        [vid],
      ),
    };
  }
  fail("Ruta o método no disponible", 404);
}
