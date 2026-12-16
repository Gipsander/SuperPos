// Ejecutar solo contra una base aislada sembrada para esta prueba.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
if (
  !process.env.DATABASE_URL ||
  new URL(process.env.DATABASE_URL).pathname !== "/superpos_e2e"
)
  throw Error("Requiere superpos_e2e aislada");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
(async () => {
  const { createApp } = await import("../backend/src/server.mjs");
  const { pool } = await import("../backend/src/db.mjs");
  const server = createApp();
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const base = "http://127.0.0.1:" + server.address().port;
  let browser;
  const errors = [];
  const pages = [];
  fs.mkdirSync("test-results/week3", { recursive: true });
  try {
    browser = await chromium.launch({
      headless: true,
      ...(process.env.BROWSER_CHANNEL
        ? { channel: process.env.BROWSER_CHANNEL }
        : {}),
    });
    async function pageFor(name) {
      const context = await browser.newContext({
        viewport: { width: 1440, height: 1000 },
        timezoneId: "America/Caracas",
      });
      const page = await context.newPage();
      pages.push(page);
      page.on("pageerror", (e) => errors.push(e.message));
      await page.goto(base);
      await page.getByLabel("Usuario", { exact: true }).fill(name);
      await page
        .getByLabel("Contraseña", { exact: true })
        .fill(process.env.SEED_PASSWORD);
      await page
        .getByRole("button", { name: "Iniciar sesión", exact: true })
        .click();
      await page
        .getByRole("button", { name: "Cerrar sesión", exact: true })
        .waitFor();
      return page;
    }
    const admin = await pageFor("rafael");
    await admin
      .getByRole("navigation")
      .getByRole("button", { name: "Sedes", exact: true })
      .click();
    await admin
      .getByRole("button", { name: "Crear sede", exact: true })
      .click();
    let dialog = admin.getByRole("dialog");
    for (const [label, value] of [
      ["Código", "BROWSER"],
      ["Nombre de la sede", "Sede Navegador"],
      ["Estado geográfico", "Lara"],
      ["Ciudad", "Barquisimeto"],
      ["Dirección", "Calle de prueba"],
    ])
      await dialog.getByLabel(label, { exact: true }).fill(value);
    await dialog
      .getByRole("button", { name: "Crear sede", exact: true })
      .click();
    await dialog.waitFor({ state: "hidden" });
    const branch = (
      await pool.query("SELECT id FROM sede WHERE codigo='BROWSER'")
    ).rows[0];
    assert.ok(branch);
    await admin
      .getByRole("navigation")
      .getByRole("button", { name: "Usuarios y roles", exact: true })
      .click();
    await admin
      .getByRole("button", { name: "Crear usuario", exact: true })
      .click();
    dialog = admin.getByRole("dialog");
    await dialog
      .getByLabel("Nombre completo", { exact: true })
      .fill("Usuario Navegador");
    await dialog
      .getByLabel("Usuario de acceso", { exact: true })
      .fill("navegador");
    await dialog
      .getByLabel("Contraseña", { exact: true })
      .fill(process.env.SEED_PASSWORD);
    await dialog.getByLabel("Rol", { exact: true }).selectOption("inventario");
    await dialog
      .getByLabel("Sede asignada", { exact: true })
      .selectOption(branch.id);
    await dialog
      .getByRole("button", { name: "Crear usuario", exact: true })
      .click();
    await dialog.waitFor({ state: "hidden" });
    assert.equal(
      (
        await pool.query(
          "SELECT sede_id FROM usuario WHERE username='navegador'",
        )
      ).rows[0].sede_id,
      branch.id,
    );
    await admin
      .getByRole("navigation")
      .getByRole("button", { name: "Clientes", exact: true })
      .click();
    await admin
      .getByRole("button", { name: /Editar cliente/ })
      .first()
      .click();
    dialog = admin.getByRole("dialog");
    await dialog
      .getByLabel("Nombres", { exact: true })
      .fill("Cliente Actualizado");
    await dialog
      .getByRole("button", { name: "Guardar cambios", exact: true })
      .click();
    await dialog.waitFor({ state: "hidden" });
    assert.equal(
      (
        await pool.query(
          "SELECT nombres FROM cliente WHERE cedula='V-91000001'",
        )
      ).rows[0].nombres,
      "Cliente Actualizado",
    );
    await admin
      .getByRole("navigation")
      .getByRole("button", { name: "Precios", exact: true })
      .click();
    await admin
      .getByRole("row")
      .filter({ hasText: "Leche ejemplo" })
      .getByRole("button")
      .click();
    dialog = admin.getByRole("dialog");
    await dialog.getByLabel("Nuevo precio (USD)", { exact: true }).fill("2.75");
    await dialog
      .getByRole("button", { name: "Guardar precio", exact: true })
      .click();
    await dialog.waitFor({ state: "hidden" });
    assert.equal(
      (
        await pool.query(
          "SELECT precio_global FROM producto WHERE codigo='L-001'",
        )
      ).rows[0].precio_global,
      "2.75",
    );
    console.log(
      "PASS: sedes, usuarios, edición de clientes y precios guardan sus cambios desde la interfaz",
    );
    await admin
      .getByRole("navigation")
      .getByRole("button", { name: "Productos", exact: true })
      .click();
    await admin
      .getByRole("button", { name: "Nuevo producto", exact: true })
      .click();
    dialog = admin.getByRole("dialog");
    await dialog
      .getByLabel("Nombre", { exact: true })
      .fill("Producto navegador");
    await dialog
      .getByLabel("Código de barras", { exact: true })
      .fill("99887766");
    await dialog
      .getByLabel("Categoría", { exact: true })
      .selectOption("Despensa");
    await dialog
      .getByLabel("Unidad de medida", { exact: true })
      .selectOption("unidad");
    await dialog
      .getByLabel("Precio global (USD)", { exact: true })
      .fill("3.25");
    await dialog.getByLabel("Seleccionar / marcar todas las sedes").check();
    await dialog
      .getByRole("button", { name: "Registrar producto", exact: true })
      .click();
    await dialog.waitFor({ state: "hidden" });
    const product = (
      await pool.query("SELECT * FROM producto WHERE codigo_barras='99887766'")
    ).rows[0];
    assert.ok(product);
    console.log(
      "PASS: administrador registra producto y sedes desde la interfaz",
    );
    const inv = await pageFor("gipsander");
    const row = inv
      .getByRole("row")
      .filter({ hasText: "Producto navegador" })
      .first();
    await row.waitFor();
    const inputs = row.locator("input");
    await inputs.first().fill("10");
    await row.getByRole("button", { name: "Guardar Ingreso" }).click();
    await row.getByRole("button", { name: "Ingreso guardado" }).waitFor();
    assert.equal(
      (
        await pool.query(
          "SELECT cantidad FROM existencia WHERE sede_id=$1 AND producto_codigo=$2",
          ["s1", product.codigo],
        )
      ).rows[0].cantidad,
      "10.000",
    );
    console.log("PASS: inventarista registra mercancía en PostgreSQL");
    await inv.getByRole("tab", { name: "Stock mínimo", exact: true }).click();
    const minimum = inv
      .getByRole("row")
      .filter({ hasText: "Producto navegador" })
      .getByRole("spinbutton");
    await minimum.fill("7");
    await minimum.press("Tab");
    await inv
      .getByText("Mínimo de Producto navegador: 7", { exact: true })
      .waitFor();
    assert.equal(
      (
        await pool.query(
          "SELECT stock_minimo FROM existencia WHERE sede_id=$1 AND producto_codigo=$2",
          ["s1", product.codigo],
        )
      ).rows[0].stock_minimo,
      7,
    );
    await inv.getByRole("tab", { name: "Movimientos", exact: true }).click();
    await inv
      .getByRole("row")
      .filter({ hasText: "Producto navegador" })
      .first()
      .waitFor();
    console.log(
      "PASS: mínimos e historial de movimientos reflejan la base de datos",
    );
    const cash = await pageFor("luis");
    await cash.getByRole("button", { name: "Ver todos los clientes" }).click();
    dialog = cash.getByRole("dialog");
    await dialog
      .getByRole("button", { name: /Seleccionar/ })
      .first()
      .click();
    const code = cash.getByLabel(
      "Buscar por nombre, código o terminación · F2",
      { exact: true },
    );
    await code.fill("99887766");
    await code.press("Enter");
    const qty = cash.getByLabel("Cantidad", { exact: true });
    await qty.fill("2");
    await qty.press("Enter");
    await cash
      .getByRole("button", { name: /Cobrar/ })
      .first()
      .click();
    dialog = cash.getByRole("dialog");
    await dialog.getByRole("button", { name: "Monto exacto" }).click();
    let dropped = false;
    await cash.route("**/api/ventas", async (route) => {
      if (route.request().method() === "POST" && !dropped) {
        dropped = true;
        await route.fetch();
        await route.abort("failed");
      } else await route.continue();
    });
    await dialog
      .getByRole("button", { name: "Confirmar cobro", exact: true })
      .click();
    await dialog
      .getByRole("button", { name: "Reintentar el mismo cobro", exact: true })
      .waitFor();
    await dialog
      .getByRole("button", { name: "Reintentar el mismo cobro", exact: true })
      .click();
    await cash
      .getByRole("dialog")
      .filter({ hasText: /Recibo|Venta registrada/ })
      .waitFor();
    assert.equal(
      (
        await pool.query(
          "SELECT cantidad FROM existencia WHERE sede_id=$1 AND producto_codigo=$2",
          ["s1", product.codigo],
        )
      ).rows[0].cantidad,
      "8.000",
    );
    const sale = (
      await pool.query("SELECT * FROM venta ORDER BY fecha DESC LIMIT 1")
    ).rows[0];
    assert.equal(sale.total, "6.50");
    assert.equal(
      (await pool.query("SELECT count(*) FROM venta")).rows[0].count,
      "1",
    );
    await cash.screenshot({
      path: "test-results/week3/recibo.png",
      fullPage: true,
    });
    console.log(
      "PASS: cajero cobra, pierde la respuesta y recupera el mismo recibo sin duplicar venta ni stock",
    );
    await admin
      .getByRole("button", { name: "Actualizar datos", exact: true })
      .click();
    await admin
      .getByRole("navigation")
      .getByRole("button", { name: /Reportes/ })
      .click();
    await admin
      .getByRole("heading", { name: "Ingresos del periodo", exact: true })
      .waitFor();
    await admin.getByRole("button", { name: "Ver recibo" }).first().waitFor();
    const ranking = admin.getByRole("combobox", { name: "Ordenar por" });
    await admin.getByRole("img", { name: "Productos por unidades vendidas" }).waitFor();
    await ranking.selectOption("ingresos");
    await admin.getByRole("img", { name: "Productos por ingresos" }).waitFor();
    await ranking.selectOption("unidades");
    await admin.getByRole("img", { name: "Productos por unidades vendidas" }).waitFor();
    await admin.screenshot({
      path: "test-results/week3/reportes.png",
      fullPage: true,
    });
    console.log(
      "PASS: administrador consulta reportes de la venta de otra sesión",
    );
    await admin.setViewportSize({ width: 390, height: 844 });
    await admin.screenshot({
      path: "test-results/week3/reportes-movil.png",
      fullPage: true,
    });
    assert.ok(
      await admin.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth + 1,
      ),
      "El documento no debe desbordarse en móvil",
    );
    await pool.query(
      "UPDATE sesion SET vence=now()-interval '1 minute' WHERE username='rafael'",
    );
    await admin
      .getByRole("button", { name: "Actualizar datos", exact: true })
      .click();
    await admin
      .getByRole("button", { name: "Iniciar sesión", exact: true })
      .waitFor();
    console.log(
      "PASS: vista móvil y sesión expirada regresan al acceso sin datos de otra cuenta",
    );
    await inv.getByRole("button", { name: "Cerrar sesión" }).click();
    await inv.getByRole("button", { name: "Iniciar sesión" }).waitFor();
    await cash.reload();
    await cash.getByRole("button", { name: "Iniciar sesión" }).waitFor();
    assert.deepEqual(errors, []);
    console.log(
      "PASS: logout, recarga sin token persistido y cero errores JavaScript",
    );
  } catch (e) {
    for (let i = 0; i < pages.length; i++) {
      await pages[i]
        .screenshot({
          path: `test-results/week3/failure-${i}.png`,
          fullPage: true,
        })
        .catch(() => {});
      console.log(
        "Página " +
          i +
          ": " +
          (
            await pages[i]
              .locator("body")
              .innerText()
              .catch(() => "")
          ).slice(-5000),
      );
    }
    throw e;
  } finally {
    await browser?.close();
    await new Promise((r) => server.close(r));
    await pool.end();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
