// Agrega las sedes Sur y Este, el catálogo base y el stock inicial de cada sede.
// Solo añade: no modifica sedes/productos existentes ni existencias que ya tengan movimientos.
// Se puede ejecutar varias veces; la segunda vez no cambia nada.
import { pool, tx, rows } from "../src/db.mjs";

const SEDES = [
  ["s3", "SUR", "Sede Sur", "Lara", "Barquisimeto", "Av. Ribereña, sector Sur"],
  ["s4", "ESTE", "Sede Este", "Lara", "Barquisimeto", "Av. Lara, sector Este"],
];

// [codigo, barras, nombre, categoria, unidad, precio, stock base]
const PRODUCTOS = [
  ["L-001", "75901012", "Leche entera 1 L", "Lácteos", "litro", 1.35, 40],
  ["L-002", "75901029", "Queso blanco", "Lácteos", "kg", 6.8, 15.5],
  ["L-003", "75901036", "Yogur natural 1 kg", "Lácteos", "unidad", 2.9, 24],
  ["L-004", "75901043", "Mantequilla 250 g", "Lácteos", "unidad", 2.2, 30],
  ["P-001", "75908143", "Pan campesino", "Panadería", "unidad", 1.1, 60],
  ["P-002", "75902026", "Pan de sandwich", "Panadería", "paquete", 2.4, 25],
  ["B-001", "75903016", "Agua mineral 5 L", "Bebidas", "botella", 1.9, 36],
  ["B-002", "75903023", "Refresco cola 2 L", "Bebidas", "botella", 2.1, 48],
  ["B-003", "75903030", "Jugo de naranja 1 L", "Bebidas", "litro", 2.6, 24],
  ["A-001", "75904013", "Arroz blanco 1 kg", "Despensa", "paquete", 1.45, 80],
  ["A-002", "75904020", "Harina de maíz 1 kg", "Despensa", "paquete", 1.6, 100],
  ["A-003", "75904037", "Pasta larga 500 g", "Despensa", "paquete", 1.25, 70],
  ["A-004", "75904044", "Aceite vegetal 1 L", "Despensa", "botella", 3.3, 40],
  ["A-005", "75904051", "Azúcar 1 kg", "Despensa", "paquete", 1.55, 60],
  ["A-006", "75904068", "Café molido 250 g", "Despensa", "paquete", 3.9, 30],
  ["F-001", "75905010", "Tomate", "Frutas y verduras", "kg", 2.3, 25],
  ["F-002", "75905027", "Cebolla", "Frutas y verduras", "kg", 1.7, 20],
  ["F-003", "75905034", "Plátano", "Frutas y verduras", "kg", 1.4, 30],
  ["R-001", "75906017", "Pechuga de pollo", "Carnes", "kg", 5.2, 18.5],
  ["R-002", "75906024", "Carne molida", "Carnes", "kg", 7.4, 12],
  ["M-001", "75907014", "Detergente líquido 2 L", "Limpieza", "botella", 6.5, 20],
  ["M-002", "75907021", "Papel higiénico x4", "Limpieza", "paquete", 3.1, 40],
  ["C-001", "75909018", "Jabón de baño", "Cuidado personal", "unidad", 1.05, 50],
  ["C-002", "75909025", "Shampoo 400 ml", "Cuidado personal", "botella", 4.6, 20],
];

// Proporción del stock base que recibe cada sede.
const FACTOR = { s1: 1, s2: 0.8, s3: 0.6, s4: 0.5 };

try {
  const r = await tx(async (c) => {
    let sedes = 0, productos = 0, cargas = 0;
    for (const s of SEDES)
      sedes += (
        await c.query("INSERT INTO sede VALUES($1,$2,$3,$4,$5,$6,true) ON CONFLICT DO NOTHING", s)
      ).rowCount;
    // ON CONFLICT sin destino: omite códigos o códigos de barras ya registrados.
    for (const [codigo, barras, nombre, cat, unidad, precio] of PRODUCTOS)
      productos += (
        await c.query(
          "INSERT INTO producto VALUES($1,$2,$3,$4,$5,$6,true) ON CONFLICT DO NOTHING",
          [codigo, barras, nombre, cat, unidad, precio],
        )
      ).rowCount;
    await c.query(
      "INSERT INTO existencia(sede_id,producto_codigo) SELECT s.id,p.codigo FROM sede s CROSS JOIN producto p ON CONFLICT DO NOTHING",
    );
    const base = new Map(PRODUCTOS.map((p) => [p[0], p[6]]));
    // Solo existencias vacías y sin historial: no se pisa stock real ni cargas previas.
    const vacias = await rows(
      c,
      `SELECT e.sede_id,e.producto_codigo,u.admite_decimales FROM existencia e
       JOIN producto p ON p.codigo=e.producto_codigo JOIN unidad_medida u ON u.nombre=p.unidad_medida
       WHERE e.cantidad=0 AND NOT EXISTS (SELECT 1 FROM movimiento_inventario m
         WHERE m.sede_id=e.sede_id AND m.producto_codigo=e.producto_codigo)`,
    );
    for (const e of vacias) {
      const b = base.get(e.producto_codigo);
      const f = FACTOR[e.sede_id];
      if (!b || !f) continue;
      const cantidad = e.admite_decimales ? Math.round(b * f * 10) / 10 : Math.max(1, Math.round(b * f));
      await c.query(
        "UPDATE existencia SET cantidad=$3,habilitado=true WHERE sede_id=$1 AND producto_codigo=$2",
        [e.sede_id, e.producto_codigo, cantidad],
      );
      await c.query(
        "INSERT INTO movimiento_inventario SELECT 'M-'||nextval('entidad_seq'),$1,$2,now(),'ENTRADA',$3,'Stock inicial',NULL",
        [e.sede_id, e.producto_codigo, cantidad],
      );
      cargas++;
    }
    return { sedes, productos, cargas };
  });
  console.log(
    `Stock inicial: ${r.sedes} sedes nuevas, ${r.productos} productos nuevos, ${r.cargas} existencias cargadas.`,
  );
} finally {
  await pool.end();
}
