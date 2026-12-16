import { rows, one, fail, role } from "./db.mjs";

const labels = {
  admin: "Administrador",
  inventario: "Encargado de inventario",
  cajero: "Cajero",
};
export const userView = (u) => ({
  username: u.username,
  name: u.name,
  role: u.role,
  sedeId: u.sede_id,
  activo: u.activo,
  label: labels[u.role],
  password: "",
});
export const clientView = (c) => ({
  cedula: c.cedula,
  nombres: c.nombres,
  apellidos: c.apellidos,
  telefono: c.telefono,
  direccion: c.direccion,
  telefonoConocido: c.telefono_conocido ?? "",
});
export const productView = (p) => ({
  codigo: p.codigo,
  codigoBarras: p.codigo_barras ?? "",
  nombre: p.nombre,
  categoria: p.categoria,
  unidadMedida: p.unidad_medida,
  precioGlobal: Number(p.precio_global),
  activo: p.activo,
});
const stockView = (e) => ({
  sedeId: e.sede_id,
  productoCodigo: e.producto_codigo,
  cantidad: Number(e.cantidad),
  stockMinimo: e.stock_minimo,
  habilitado: e.habilitado,
});
const movementView = (m) => ({
  id: m.id,
  sedeId: m.sede_id,
  productoCodigo: m.producto_codigo,
  fecha: m.fecha,
  tipo: m.tipo,
  cantidad: Number(m.cantidad),
  motivo: m.motivo,
});
const priceView = (p) => ({
  id: p.id,
  codigo: p.producto_codigo,
  nombre: p.nombre,
  anterior: Number(p.anterior),
  nuevo: Number(p.nuevo),
  fecha: p.fecha,
  usuario: p.usuario ?? "Usuario eliminado",
});
export const saleView = (v) => ({
  id: v.id,
  sedeId: v.sede_id,
  fecha: v.fecha,
  total: Number(v.total),
  metodo: v.metodo,
  cajero: v.cajero_nombre,
  tasa: Number(v.tasa),
  recibido: v.recibido === null ? undefined : Number(v.recibido),
  cliente: clientView(v.cliente_copia),
  items: (v.items ?? []).map((i) => ({
    codigo: i.producto_codigo,
    nombre: i.nombre,
    unidadMedida: i.unidad_medida,
    cantidad: Number(i.cantidad),
    precio: Number(i.precio),
  })),
});

// Keyset: nuevas inserciones no desplazan las páginas ya leídas.
export async function history(c, u, kind, q) {
  const definitions = {
    movimientos: ["movimiento_inventario", movementView],
    precios: ["cambio_precio", priceView],
    ventas: ["venta", saleView],
  };
  if (!definitions[kind]) fail("Historial inexistente", 404);
  role(
    u,
    ...(kind === "ventas" ? ["admin", "cajero"] : ["admin", "inventario"]),
  );
  const [table, map] = definitions[kind];
  const limit = Number(q.get("limit") || 50);
  if (!Number.isInteger(limit) || limit < 1 || limit > 200)
    fail("Límite de página inválido");
  const args = [];
  const clauses = [];
  if (kind !== "precios") {
    const sede = q.get("sede_id") || (u.role === "admin" ? "" : u.sede_id);
    if (u.role !== "admin" && sede !== u.sede_id)
      fail("Sede no autorizada", 403);
    if (sede) {
      args.push(sede);
      clauses.push(`sede_id=$${args.length}`);
    }
  }
  if (q.get("cursor")) {
    let cursor;
    try {
      cursor = JSON.parse(Buffer.from(q.get("cursor"), "base64url").toString());
    } catch {
      fail("Cursor inválido");
    }
    if (
      !Array.isArray(cursor) ||
      cursor.length !== 2 ||
      !Number.isFinite(Date.parse(cursor[0])) ||
      typeof cursor[1] !== "string"
    )
      fail("Cursor inválido");
    args.push(...cursor);
    clauses.push(
      `(fecha,id)<($${args.length - 1}::timestamptz,$${args.length})`,
    );
  }
  args.push(limit + 1);
  const list = await rows(
    c,
    `SELECT *,to_char(fecha AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS cursor_fecha FROM ${table} ${clauses.length ? "WHERE " + clauses.join(" AND ") : ""} ORDER BY fecha DESC,id DESC LIMIT $${args.length}`,
    args,
  );
  const more = list.length > limit;
  const page = list.slice(0, limit);
  if (kind === "ventas" && page.length) {
    const items = await rows(
      c,
      "SELECT * FROM venta_item WHERE venta_id=ANY($1::text[]) ORDER BY linea",
      [page.map((v) => v.id)],
    );
    const grouped = new Map();
    for (const item of items) {
      if (!grouped.has(item.venta_id)) grouped.set(item.venta_id, []);
      grouped.get(item.venta_id).push(item);
    }
    for (const v of page) v.items = grouped.get(v.id) || [];
  }
  const last = page.at(-1);
  return {
    items: page.map(map),
    next: more
      ? Buffer.from(JSON.stringify([last.cursor_fecha, last.id])).toString(
          "base64url",
        )
      : null,
  };
}

export async function snapshot(c, u) {
  const admin = u.role === "admin";
  const cash = u.role === "cajero";
  const sedes = await rows(
    c,
    'SELECT s.*, (SELECT count(*)::int FROM venta WHERE sede_id=s.id) AS "ventasRegistradas", (SELECT count(*)::int FROM movimiento_inventario WHERE sede_id=s.id) AS "movimientosRegistrados" FROM sede s WHERE $1 OR id=$2 ORDER BY codigo',
    [admin, u.sede_id],
  );
  const usuarios = admin
    ? await rows(
        c,
        "SELECT username,name,role,sede_id,activo FROM usuario ORDER BY username",
      )
    : [u];
  const productos = await rows(
    c,
    `SELECT p.* FROM producto p ${cash ? "JOIN existencia e ON e.producto_codigo=p.codigo WHERE e.sede_id=$1 AND e.habilitado AND p.activo" : ""} ORDER BY p.codigo`,
    cash ? [u.sede_id] : [],
  );
  const existencias = await rows(
    c,
    "SELECT * FROM existencia WHERE $1 OR sede_id=$2",
    [admin, u.sede_id],
  );
  const clientes =
    cash || admin ? await rows(c, "SELECT * FROM cliente ORDER BY cedula") : [];
  const tasas = await rows(
    c,
    "SELECT to_char(fecha,'YYYY-MM-DD') AS dia,tasa FROM tasa_dia WHERE fecha<=(now() AT TIME ZONE 'America/Caracas')::date ORDER BY fecha",
  );
  const movimientos = cash
    ? { items: [], next: null }
    : await history(c, u, "movimientos", new URLSearchParams());
  const precios = cash
    ? { items: [], next: null }
    : await history(c, u, "precios", new URLSearchParams());
  const ventas =
    cash || admin
      ? await history(c, u, "ventas", new URLSearchParams())
      : { items: [], next: null };
  return {
    usuarios: usuarios.map(userView),
    sedes,
    productos: productos.map(productView),
    existencias: existencias.map(stockView),
    clientes: clientes.map(clientView),
    tasas: Object.fromEntries(tasas.map((t) => [t.dia, Number(t.tasa)])),
    movimientos: movimientos.items,
    historialPrecios: precios.items,
    ventas: ventas.items,
    seq: 0,
    cursors: {
      movimientos: movimientos.next,
      precios: precios.next,
      ventas: ventas.next,
    },
  };
}

export async function report(c, u, q) {
  role(u, "admin");
  const fecha = q.get("fecha");
  const modo = q.get("modo") || "dia";
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(fecha || "") ||
    !["dia", "semana"].includes(modo)
  )
    fail("Periodo inválido");
  const args = [fecha, modo === "semana" ? 6 : 0, q.get("sede_id") || null];
  const filter =
    "WHERE fecha >= (($1::date-$2::int)::timestamp AT TIME ZONE 'America/Caracas') AND fecha < (($1::date+1)::timestamp AT TIME ZONE 'America/Caracas') AND ($3::text IS NULL OR sede_id=$3)";
  const resumen = await one(
    c,
    `SELECT count(*) AS ventas,coalesce(sum(total),0) AS usd,coalesce(sum(total*tasa),0) AS bs FROM venta ${filter}`,
    args,
  );
  const serie = await rows(
    c,
    `SELECT to_char(fecha AT TIME ZONE 'America/Caracas',${modo === "semana" ? "'YYYY-MM-DD'" : "'HH24'"}) AS etiqueta,sum(total) AS usd,sum(total*tasa) AS bs, sum((SELECT sum(cantidad) FROM venta_item WHERE venta_id=v.id)) AS unidades FROM venta v ${filter} GROUP BY 1 ORDER BY 1`,
    args,
  );
  const cajeros = await rows(
    c,
    `SELECT coalesce(cajero_username,cajero_nombre) AS id,max(cajero_nombre) AS nombre,count(*) AS ventas,sum(total) AS usd,sum(total*tasa) AS bs FROM venta ${filter} GROUP BY 1 ORDER BY usd DESC,id`,
    args,
  );
  const sedes = await rows(
    c,
    `SELECT sede_id,sum(total) AS usd,sum(total*tasa) AS bs FROM venta ${filter} GROUP BY sede_id ORDER BY usd DESC`,
    args,
  );
  const rankings = await rows(
    c,
    `WITH totales AS (
       SELECT i.producto_codigo AS codigo, max(i.nombre) AS nombre,
              sum(i.cantidad) AS cantidad, sum(round(i.precio*i.cantidad,2)) AS usd
       FROM venta_item i JOIN (SELECT id FROM venta ${filter}) v ON v.id=i.venta_id
       GROUP BY i.producto_codigo
     )
     (SELECT 'ingresos' AS criterio, usd AS valor, * FROM totales ORDER BY usd DESC, codigo LIMIT 20)
     UNION ALL
     (SELECT 'unidades' AS criterio, cantidad AS valor, * FROM totales ORDER BY cantidad DESC, codigo LIMIT 8)
     ORDER BY criterio, valor DESC, codigo`,
    args,
  );
  const ranking = (tipo) => rankings
    .filter((p) => p.criterio === tipo)
    .map(({ criterio, valor, ...p }) => p);
  const ultimas = await rows(
    c,
    `SELECT * FROM venta ${filter} ORDER BY fecha DESC,id DESC LIMIT 8`,
    args,
  );
  return {
    resumen,
    serie,
    cajeros,
    sedes,
    productos: ranking("ingresos"),
    productosPorUnidades: ranking("unidades"),
    ultimas: ultimas.map(saleView),
  };
}
