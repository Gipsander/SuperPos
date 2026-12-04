import { pool, tx, one } from "../src/db.mjs";
import { hash, password } from "../src/auth.mjs";
try {
  const h = await hash(password(process.env.SEED_PASSWORD));
  await tx(async (c) => {
    if (await one(c, "SELECT 1 FROM sede LIMIT 1"))
      throw Error(
        "Seed solo permitido en una base sin sedes. No se sobrescriben datos.",
      );
    await c.query(
      "INSERT INTO sede VALUES('s1','CENTRO','Sede Centro','Lara','Barquisimeto','Av. de ejemplo',true),('s2','NORTE','Sede Norte','Lara','Barquisimeto','Calle de ejemplo',true)",
    );
    for (const [username, name, role] of [
      ["rafael", "Rafael", "admin"],
      ["gipsander", "Gipsander", "inventario"],
      ["luis", "Luis", "cajero"],
    ])
      await c.query("INSERT INTO usuario VALUES($1,$2,$3,'s1',true,$4)", [
        username,
        name,
        role,
        h,
      ]);
    await c.query(
      "INSERT INTO cliente VALUES('V-91000001','Cliente','Ejemplo','04121234567','Dirección ficticia',NULL)",
    );
    await c.query(
      "INSERT INTO producto VALUES('L-001','75900001','Leche ejemplo','Lácteos','unidad',2.50,true),('R-001','75900002','Carne ejemplo','Carnes','kg',6.80,true)",
    );
    await c.query(
      "INSERT INTO existencia(sede_id,producto_codigo,cantidad,habilitado) SELECT s.id,p.codigo,0,true FROM sede s CROSS JOIN producto p",
    );
    await c.query(
      "INSERT INTO tasa_dia VALUES((now() AT TIME ZONE 'America/Caracas')::date,45)",
    );
    await c.query("UPDATE existencia SET cantidad=20 WHERE sede_id='s1'");
    await c.query(
      "INSERT INTO movimiento_inventario SELECT 'M-'||nextval('entidad_seq'),sede_id,producto_codigo,now(),'ENTRADA',20,'Carga de prueba',NULL FROM existencia WHERE sede_id='s1'",
    );
  });
  console.log("Datos de prueba cargados; 3 usuarios, 2 sedes, 2 productos.");
} finally {
  await pool.end();
}
