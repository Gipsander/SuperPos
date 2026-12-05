# Semana 3: reglas y contrato de integración

Estas decisiones complementan D1–D32 de las entregas previas. El alcance funcional de referencia se encuentra en `ANALISIS.md`; sus exclusiones antiguas de backend/autenticación corresponden al prototipo y quedan superadas por las semanas 2 y 3.

## Decisiones D33–D43

1. **D33 — Fuente de verdad.** PostgreSQL conserva datos. El estado React es temporal. No se leen ni migran los datos ficticios de localStorage; tampoco se borran automáticamente.
2. **D34 — Sesión.** El token Bearer permanece únicamente en memoria. Recargar exige iniciar sesión. Logout intenta revocarlo en el servidor y siempre borra la sesión local. Si no hay conexión se explica que la revocación remota no pudo confirmarse. Los cambios de cuenta revocan sus sesiones, incluida la propia si se edita.
3. **D35 — Permisos.** El servidor decide rol/sede a partir del token, nunca del rol enviado por el navegador. Administrador supervisa todas las sedes y no vende; inventario opera solo en su sede y no recibe clientes/ventas; cajero vende y consulta ventas de su sede.
4. **D36 — Confirmación.** Ninguna escritura se anuncia como guardada antes de la respuesta. No se reintentan escrituras automáticamente. Si guardar se confirma pero falla la recarga de datos, se conserva el éxito y se muestra el error de actualización por separado.
5. **D37 — Disponibilidad atómica.** El formulario de producto envía sus sedes junto con sus atributos. Un error en cualquiera de ellas revierte toda la operación. Las sedes inactivas conservan su disponibilidad histórica. Ocultar productos no borra existencias.
6. **D38 — Unidad y formularios.** La unidad de producto es inmutable tras el alta. Contraseñas nuevas: 10–128 caracteres. Código de barras: ocho dígitos o vacío. Documento: hasta 128 caracteres, normalizado en servidor; cantidades fraccionarias solo para kg, hasta tres decimales. Las validaciones definitivas están en la API.
7. **D39 — Dinero.** El servidor calcula precios, redondeo por línea, total y tasa con NUMERIC. Los endpoints originales y los agregados devuelven decimales como cadenas; el adaptador de vista los convierte a números para presentación. Esa conversión no decide el importe cobrado. Si el precio o la tasa difieren de lo mostrado al confirmar, se rechaza y se actualizan los datos antes de volver a cobrar.
8. **D40 — Reintento de venta.** Cada intento lógico genera `solicitud_id` UUID. El servidor conserva su huella y la venta en la misma transacción. Repetir la misma solicitud devuelve la venta existente sin descontar otra vez. Reusar la clave con otro cuerpo responde 409. La clave se mantiene en memoria mientras el resultado sea incierto; no hay reintento automático.
9. **D41 — Sincronización.** Actualización cada 30 segundos con pestaña visible, al recuperar foco/conexión y después de guardar. No es tiempo real ni modo sin conexión. La base vuelve a validar stock y permisos aunque la pantalla esté desactualizada.
10. **D42 — Reportes.** Todo el reporte utiliza el mismo filtro de sede y periodo, con America/Caracas. La semana son siete días calendario, no 168 horas móviles. Los recibos conservan cliente, precio y tasa históricos. El historial completo de ventas se presenta aparte del periodo de gráficas.
11. **D43 — Ejecución y publicación.** Interfaz y API comparten origen. Desarrollo: servidor de Next más API en 3000. Producción: Node sirve `out/`, `/api/` y `/health`, en `PORT` o 3001. No se exponen credenciales PostgreSQL al frontend. Publicación real pendiente de cuentas y decisión del grupo.

## Si se pierde la respuesta de un cobro

La pantalla bloquea cambios del método y monto y ofrece **Reintentar el mismo cobro**. No cerrar ni recargar hasta recuperar la confirmación. Incluso si la primera solicitud se guardó, la segunda recupera el mismo recibo.

Si se recargó o cerró la página, la clave en memoria se pierde: entrar de nuevo y consultar **Ventas de mi sede** antes de volver a registrar esa compra. La idempotencia no puede relacionar dos ventas distintas creadas después de perder esa clave. No hay cobro a una pasarela bancaria: efectivo/tarjeta/transferencia son el registro del medio de pago académico.

## Endpoints nuevos

Todas las rutas requieren Bearer válido y devuelven errores JSON como en semana 2.

| Ruta | Uso |
|---|---|
| `GET /api/estado` | Estado inicial por rol, atributos camelCase para la interfaz, sin hashes ni contraseñas; campos `password` vacíos solo por compatibilidad de tipos. Historiales iniciales limitados a 50. Sedes incluyen contadores completos de ventas y movimientos. |
| `GET /api/historial/movimientos` | Admin/inventario; `sede_id` opcional, alcance de sede obligatorio para inventario. |
| `GET /api/historial/precios` | Admin/inventario; historial global. |
| `GET /api/historial/ventas` | Admin/cajero; incluye detalle y copia histórica del cliente; cajero solo su sede. |
| `GET /api/panel?fecha=YYYY-MM-DD&modo=dia|semana&sede_id=...` | Admin; resumen, serie, cajeros, sedes, primeros 20 productos por ingresos y últimas ocho ventas. |

Los historiales reciben `limit` (1–200, por defecto 50) y `cursor` opaco. Devuelven `{items,next}`. Usar `next` para continuar; `null` indica fin. La interfaz ofrece **Cargar más**. Una actualización general reinicia la lista por los registros recientes.

Extensiones compatibles:

- `POST/PATCH /api/productos`: `sedes: string[]` opcional para guardar disponibilidad de sedes activas en la misma transacción.
- `POST /api/ventas`: `solicitud_id`, `total_esperado` y `tasa_esperada` opcionales para clientes anteriores; la interfaz integrada siempre los envía.
- Los endpoints de listas antiguos mantienen su contrato y sus límites de semana 2. La interfaz utiliza el estado y los nuevos historiales para no truncar clientes o reportes.

## Base de datos

`002_integration.sql` agrega `solicitud_venta` y tres índices de navegación. No modifica la migración inicial ni borra tablas. No editar migraciones aplicadas: cualquier cambio posterior va en una nueva migración. No vaciar `solicitud_venta` mientras sea necesario resolver reintentos antiguos.

Quedan fuera del alcance académico: facturación fiscal, devoluciones/anulación, integración de balanza, pasarela de pago, operación offline y garantías de disponibilidad continua.
