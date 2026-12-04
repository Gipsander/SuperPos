# Punto de partida para semana 3

La API de semana 2 tiene autenticación, permisos, ventas transaccionales e inventario en PostgreSQL. La conexión del equipo a su base superpos fue verificada. Las pruebas de venta/concurrencia se ejecutan en una base aislada, sin alterar el inventario de desarrollo.

## Integración pendiente

1. Instalar backend siguiendo INSTALACION_SEMANA_2.md. Cada compañero usa su propia base o un entorno compartido autorizado; GitHub no contiene las credenciales.
2. Conectar las pantallas por un proxy del mismo origen a la API en 3001. Mantener credenciales de PostgreSQL únicamente en backend.
3. Sustituir acceso demo por login/logout HTTP; manejar sesión expirada y permisos. Mantener el token en memoria.
4. Sustituir consultas y mutaciones del store módulo por módulo: usuarios/sedes, catálogo/precios, clientes, inventario, caja y reportes.
5. Respetar NUMERIC como cadenas al recibir montos; precios y totales finales se calculan en servidor. No reintentar ventas automáticamente ante pérdida de respuesta (aún no hay clave de idempotencia).
6. Adaptar formularios a los límites documentados y unidad de producto inmutable después del alta. Resolver paginación para listas de más de 200 registros.
7. Ejecutar pruebas funcionales de los tres roles y registrar correcciones, además de los tests HTTP existentes.

No se ha conectado todavía la interfaz ni se ha publicado un servicio en nube. La rama de esta entrega conserva los Markdown de semana 1.
