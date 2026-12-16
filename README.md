# SuperPOS · Sistema integrado

Semana 3: interfaz Next.js/React conectada a una API Node.js y PostgreSQL. Los datos se comparten entre las sesiones conectadas a la misma base. La aplicación ya no utiliza el almacenamiento local del prototipo.

## Estado de la entrega

[Abrir SuperPOS](https://superpos-5oxh.onrender.com). La aplicación web y la API están alojadas en Render y utilizan PostgreSQL en Neon. El [estado del servicio](https://superpos-5oxh.onrender.com/health) permite comprobar la conexión con la base de datos.

## Arrancar en este equipo

Desde esta carpeta, con PostgreSQL activo y backend/.env configurado:

```powershell
npm.cmd run db:migrate
npm.cmd run dev
```

Abrir http://127.0.0.1:3000. Un solo comando inicia interfaz y API. Para detener, Ctrl+C. Las cuentas usan las contraseñas configuradas en la base, no la contraseña ficticia del prototipo.

En un equipo nuevo instalar primero dependencias con npm.cmd ci y npm.cmd ci --prefix backend, y seguir la guía de instalación. Las credenciales quedan fuera de Git.

## Documentación actual

| Documento | Contenido |
|---|---|
| [Avances de semana 3](docs/semana-3/AVANCES.md) | Qué se desarrolló, optimizaciones y pendientes. |
| [Instalación y publicación](docs/semana-3/INSTALACION.md) | Ejecución local y configuración de Render y Neon. |
| [Reglas de integración](docs/semana-3/REGLAS.md) | Sesiones, permisos, reintentos de venta, fechas, API y decisiones D33–D43. |
| [Pruebas y correcciones](docs/semana-3/PRUEBAS.md) | Resultados observados, matriz por funcionalidad, reproducción y límites. |

## Comandos

| Comando | Función |
|---|---|
| npm.cmd run dev | Desarrollo integrado en 3000. |
| npm.cmd run db:migrate | Aplica migraciones pendientes; no siembra ni borra datos. |
| npm.cmd run typecheck | Revisión de tipos. |
| npm.cmd test | Regresión del prototipo preservado. |
| npm.cmd test --prefix backend | API contra una base aislada vacía superpos_test. |
| npm.cmd run build | Compila la interfaz estática en out/. |
| npm.cmd start | Sirve la interfaz compilada y API en 3001 o PORT. |
| npm.cmd run stock-inicial --prefix backend | Agrega sedes Sur y Este, catálogo base y stock inicial; no modifica datos existentes. |

No ejecutar las pruebas de backend sobre la base del equipo. No ejecutar seed sobre una base ya utilizada. Para navegador integrado consultar la guía de pruebas.

## Uso y reglas principales

- Administrador: usuarios, sedes, productos, precios, clientes, inventario y reportes; no caja.
- En **Reportes → Productos más vendidos**, el administrador puede ver los ocho primeros productos por unidades vendidas o por ingresos en USD. Ambos rankings respetan la sede y el período seleccionados.
- Inventario: existencias, entradas y mínimos de su sede; catálogo de consulta.
- Cajero: identifica cliente, agrega productos, cobra y consulta recibos de su sede.
- La sesión permanece en memoria: recargar vuelve al acceso. PostgreSQL conserva las operaciones.
- Actualizar datos refresca la pantalla; también hay actualización periódica cada 30 segundos con la pestaña visible.
- Si un cobro queda sin confirmación, conservar la pantalla y usar Reintentar el mismo cobro. Si se recargó, revisar Ventas de mi sede antes de repetir.

## Estructura

- lib/http.ts, lib/auth.ts y lib/store.ts: transporte, sesión y estado temporal conectado a API.
- lib/selectors.ts: consultas locales sobre el estado de lectura.
- components/: pantallas de los tres roles y formularios asíncronos.
- backend/src/: autenticación, API, integración, reportes y servidor estático.
- backend/migrations/: esquema versionado; 002 agrega idempotencia y cursores.
- tools/: pruebas aisladas y recorridos de navegador.
- render.yaml: plantilla de publicación en Render sin credenciales.

## Antecedentes

[README del prototipo](docs/semana-1/README_PROTOTIPO.md), [análisis](ANALISIS.md), [modelo de datos original](MODELO_DATOS.md) y [semana 2](docs/semana-2/AVANCES_SEMANA_2.md) se conservan como historial. Sus instrucciones sobre localStorage y acceso ficticio describen versiones anteriores.
