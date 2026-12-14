# Semana 3: pruebas y correcciones

Fecha: 5 de diciembre de 2026. Entorno local: Windows, Node 22.19.0, PostgreSQL 19, Playwright 1.62.1 y Microsoft Edge sin interfaz. Se usaron instancias/bases aisladas para escrituras de prueba. No se ejecutaron ventas de prueba contra la base habitual del usuario.

## Resultados observados

| Comprobación | Resultado |
|---|---|
| Compilación TypeScript | Aprobada. |
| Compilación Next.js y exportación de producción | Aprobada. |
| Servidor de desarrollo integrado | HTML con Content-Type correcto, salud PostgreSQL y protección de rutas verificadas en 3000. |
| Regresión del prototipo conservado | 26 pruebas aprobadas. No equivale por sí sola a validar la interfaz integrada. |
| Integración HTTP/PostgreSQL semanas 2 y 3 | 26 escenarios aprobados; el runner cuenta 27 incluyendo el contenedor. |
| Navegador, aplicación de producción y PostgreSQL | Recorridos descritos abajo aprobados. |
| JavaScript en los recorridos del navegador | Cero errores de página capturados. |
| Vista móvil | Reportes a 390 × 844 sin desbordamiento horizontal del documento. Tablas tienen desplazamiento dentro de su contenedor. |
| Migración 002 en base de desarrollo | Aplicada sin borrar ni sembrar datos. |
| GitHub Actions de semana 3 | Workflow ampliado; ejecución remota pendiente de subir los cambios. |
| Render/Neon | Desplegado en https://superpos-5oxh.onrender.com. 14 de diciembre de 2026: `/health` con base conectada. Pendiente recorrido de roles, venta y persistencia en el alojamiento. |

## Matriz funcional

| Referencia | Recorrido y evidencia |
|---|---|
| F01 | Login de administrador, inventario y cajero; logout; recargar regresa al acceso; sesión vencida en base provoca regreso al login. |
| F02 | Crear usuario desde la interfaz y verificar en PostgreSQL su rol/sede. API verifica revocación, permisos y protección del último administrador. |
| F03 | Crear sede desde la interfaz y verificar persistencia. API prueba sedes vacías, historial y última sede activa. |
| F04–F06 | Alta de producto con código de barras y sedes desde UI; aparece en el inventario de otra sesión. API verifica rollback completo si una sede no existe. |
| F07 | Cambiar precio desde UI y comprobar el nuevo NUMERIC en PostgreSQL; API verifica historial y conservación de valores históricos. |
| Clientes | Administrador edita cliente desde UI; cajero lo selecciona del directorio. API comprueba consulta de clientes que exceden el antiguo límite de 200. |
| F08–F10 | Cajero selecciona cliente, ingresa código, cantidad y efectivo exacto; se confirma total, recibo y descuento de stock. Se pierde deliberadamente la respuesta HTTP después de guardar y se reintenta: una sola venta y un solo descuento. |
| F11–F13 | Inventario ingresa 10 unidades desde UI; verifica PostgreSQL, cambia mínimo a 7 y consulta movimientos. API comprueba concurrencia por últimas existencias y rechazo de otra sede. |
| F14–F16 | Administrador ve la venta de otra sesión, reporte y recibo. API verifica 206 ventas del periodo, importe completo 412 USD y filtro de fecha/sede. |
| Historiales | Paginación de 207 movimientos sin duplicados ni omisiones; cursor inválido y límite inválido rechazados; alcance por rol/sede. |
| Sesión/datos | Estado inicial sin hashes/contraseñas; inventario sin clientes ni ventas; cajero sin inventario de otra sede. |

## Correcciones detectadas durante esta etapa

- Los formularios anteriores asumían guardado sincrónico: ahora esperan la respuesta y bloquean el envío repetido.
- El alta de producto omitía inicialmente la selección de sedes al convertirla a HTTP. La prueba de navegador lo detectó; el cuerpo ahora incluye sedes y se guarda atómicamente.
- La tasa se escribía por cada pulsación: se reemplazó por Guardar tasa y validación del servidor.
- El reporte anterior mezclaba periodos y podía calcular sobre una lista limitada. Los agregados ahora usan el mismo periodo/sede en SQL.
- Los contadores de sede ya no dependen de las 50 ventas recientes cargadas: se calculan completos en la base.
- Una respuesta de cobro perdida podía inducir un segundo registro: se agregó clave idempotente, bloqueo del diálogo y recuperación del recibo.
- El reintento de un cobro incierto no se bloquea por el stock ya descontado: el servidor recupera el resultado original.
- Se preservan microsegundos en los cursores; redondearlos a milisegundos podía omitir movimientos.
- Las gráficas horizontales resultaban diminutas en móvil: se reemplazaron por barras adaptables con texto legible.
- La búsqueda automática de clases CSS recorría una unión circular en dependencias locales: se restringió a `app/` y `components/`.
- El servidor de desarrollo heredaba inicialmente la cabecera JSON de la API: se deja a Next.js establecer la cabecera HTML de las páginas.

## Reproducir

```powershell
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
```

Para API, ejecutar `npm.cmd test --prefix backend` con DATABASE_URL apuntando a una base **vacía** llamada `superpos_test`. El conjunto aplica migraciones/seed y no borra una base existente. Cada repetición necesita un entorno vacío nuevo.

En Windows se incluye `tools/test-isolated.ps1`, que crea una instancia nueva en `.local/week3-*`, escucha solo en loopback, ejecuta pruebas y la detiene. Requiere PostgreSQL instalado; parámetros `-PgBin` y `-Port`. Dentro de un entorno restringido puede necesitar permiso para iniciar procesos PostgreSQL. La autenticación trust se limita a esa instancia temporal de pruebas.

La opción `-Browser` añade el recorrido de navegador y requiere haber compilado `out/` y tener Playwright disponible. `PLAYWRIGHT_MODULE` puede indicar su ruta; `BROWSER_CHANNEL=msedge` permite usar Edge instalado. Alternativamente se puede instalar Playwright en un directorio de herramientas aislado e instalar Chromium. La versión utilizada es 1.62.1.

En CI, `.github/workflows/verify-api.yml` prepara PostgreSQL nuevo, ejecuta la API, compila la interfaz e instala Chromium. `tools/prepare-browser-db.mjs` crea `superpos_e2e` sin borrar bases y ejecuta `tools/browser-week3.cjs`. Las capturas quedan en `test-results/week3/`, excluido de Git; el workflow las adjunta como artefacto.

## Límites de esta validación y semana 4

Estas pruebas no demuestran ausencia absoluta de errores. Falta ejecutar la misma matriz en el alojamiento definitivo y desde el equipo del profesor, probar restauración de un respaldo y hacer pruebas integrales exploratorias con el grupo. No se han realizado carga sostenida, Safari/Firefox ni impresora física; se verificó el recibo en pantalla. La prueba móvil es de viewport, no de un teléfono físico.

Antes de entregar el enlace: registrar URL, fecha, versión publicada y resultado de los tres roles en ese entorno. No marcar publicación como aprobada solo por pasar las pruebas locales.
