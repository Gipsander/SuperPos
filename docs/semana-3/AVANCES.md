# Semana 3: integración y pruebas funcionales

Fecha de verificación: 5 de diciembre de 2026. Entrega prevista: 7 de diciembre de 2026.

## Resultado y alcance

La interfaz utiliza la API HTTP y PostgreSQL. El navegador mantiene una copia temporal de lectura; las escrituras y los permisos se resuelven en el servidor. El almacenamiento local del prototipo no se importa ni se usa como alternativa cuando la API falla.

Se integraron acceso, usuarios, sedes, productos, disponibilidad, precios, clientes, inventario, mínimos, caja, recibos y reportes. Se conserva el diseño general del prototipo y sus tres roles.

**Publicada en Render con PostgreSQL en Neon:** https://superpos-5oxh.onrender.com. El 14 de diciembre de 2026 `/health` confirmó la conexión con la base, y se cargaron las sedes Sur y Este con el stock inicial (ver [instalación](INSTALACION.md#sedes-adicionales-y-stock-inicial)). Pendiente: rol de aplicación separado del propietario y el recorrido completo de comprobación en el alojamiento.

## Cambios implementados

| Área | Cambio |
|---|---|
| Acceso | Login/logout HTTP, token en memoria, errores de credenciales y regreso al acceso al vencer/revocarse la sesión. |
| Datos | Carga por rol, actualización después de guardar, cada 30 segundos con la pestaña visible, al recuperar foco/conexión y mediante botón manual. |
| Formularios | Esperan confirmación, bloquean el envío repetido, muestran errores y conservan valores cuando una validación falla. |
| Productos | Alta/edición y sedes seleccionadas en una transacción. La unidad queda bloqueada después del alta. |
| Inventario | Entradas y mínimos persistidos, historial paginado y stock validado nuevamente al vender. |
| Caja | Cliente persistido, totales calculados por PostgreSQL, control de cambios de precio/tasa e identificador de cobro para reintentos seguros. |
| Historial de ventas | Disponible para el administrador y para el cajero en su propia sede, con consulta de recibos. |
| Reportes | Totales, ranking, sedes y productos consultados en SQL para el periodo elegido; no se calculan desde una lista recortada de ventas. |
| Fechas | Día comercial America/Caracas; modo semanal abarca la fecha elegida y los seis días anteriores. |
| Ejecución | Un origen HTTP para pantallas y API, tanto en desarrollo como en producción. |
| Publicación | Plantilla `render.yaml`, archivos estáticos servidos por Node y guía para PostgreSQL externo. |

## Mejoras de rendimiento

- Producción sirve el frontend precompilado; no necesita ejecutar el renderizador de Next.js por cada visita.
- Recursos con hash de `/_next/static/` tienen caché larga; HTML se revalida y la API no se almacena en caché.
- El stock se une al catálogo con un índice en memoria, evitando buscar toda la lista por cada existencia.
- Los directorios de clientes muestran 50 filas por tanda y buscan en todos los clientes cargados, sin renderizar cientos de filas simultáneamente.
- Historiales usan páginas de 50 registros y cursor estable `(fecha,id)`, con índices nuevos y conservación de microsegundos.
- Los detalles de una página de ventas se consultan de una vez, sin una consulta adicional por cada venta.
- Las lecturas compuestas utilizan una transacción consistente; las escrituras conservan el bloqueo transaccional de la semana 2.
- Se agrupan las actualizaciones concurrentes del estado y se descartan respuestas de una sesión anterior.
- Tailwind busca clases solo en la interfaz; evita recorrer archivos de PostgreSQL y dependencias del backend.

La optimización está orientada a la demostración académica. El catálogo, clientes, usuarios y existencias accesibles se cargan completos en el estado inicial; no se ha medido un catálogo masivo ni carga sostenida. Historiales sí tienen paginación, y reportes no dependen de esos límites.

## Documentación

- [Instalación y publicación](INSTALACION.md)
- [Reglas y contrato de integración](REGLAS.md)
- [Pruebas y correcciones](PRUEBAS.md)

Los archivos `lib/prototype-store.ts` y `lib/prototype-auth.ts` conservan la implementación anterior exclusivamente para sus pruebas de regresión; la aplicación integrada no los importa. Los documentos anteriores describen sus respectivas entregas y no reemplazan estas instrucciones.
