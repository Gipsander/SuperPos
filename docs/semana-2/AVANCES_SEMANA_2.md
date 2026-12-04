# Semana 2 — avance y decisiones

Fecha de revisión: 4 de diciembre de 2026.

## Resultado

Se agregó `backend/`: API HTTP independiente con PostgreSQL, migraciones versionadas, datos de demostración, autenticación y pruebas de integración. Los Markdown previos, el SQL anterior y las pantallas del prototipo se conservan sin cambios. Esta documentación describe exclusivamente la nueva implementación.

La API fue ejecutada y probada con PostgreSQL 19 en una instancia aislada en 127.0.0.1:55432. La instalación en la instancia habitual (5432) está confirmada: base superpos, rol superpos_owner y 15 tablas. Se verificaron salud HTTP, login, lectura y permisos de los tres roles usando esa conexión, sin crear ventas ni modificar stock.

## Entregables

| Entregable | Ubicación | Estado |
|---|---|---|
| Esquema PostgreSQL | backend/migrations/001_initial.sql | Ejecutado en PostgreSQL real |
| Migrador con checksum y transacción | backend/scripts/migrate.mjs | Verificado; segunda ejecución no duplica |
| Semillas | backend/scripts/seed.mjs | 2 sedes, 3 usuarios, 2 productos, 1 cliente, tasa, existencias y movimientos |
| Autenticación | backend/src/auth.mjs | Hash scrypt, token aleatorio, expiración y revocación |
| Operaciones de negocio | backend/src/api.mjs | Usuarios, sedes, catálogo, precios, clientes, inventario, ventas, tasas y reportes |
| Servidor | backend/src/server.mjs | JSON, errores, límite de cuerpo y consultas parametrizadas |
| Instalación local | backend/scripts/setup-local.ps1 | Ejecutada por el usuario; conexión verificada |
| Pruebas | backend/tests/integration.test.mjs | Ver registro de pruebas |
| CI | .github/workflows/verify-api.yml | Preparado; ejecución remota aún no comprobada |

## Decisiones de esta etapa

- D22: backend Node.js 22 independiente en puerto 3001. Permite conservar la exportación estática del frontend. La semana 3 conectará las pantallas a esta API mediante un proxy del mismo origen.
- D23: PostgreSQL es la fuente persistente del backend. No se migra automáticamente el localStorage de los navegadores.
- D24: contraseña de usuario con scrypt, sal aleatoria y comparación constante. Tokens Bearer aleatorios de 256 bits; en la base solo queda su SHA-256. Expiran en 8 horas; cambios de usuario revocan sus sesiones.
- D25: diez intentos fallidos por nombre de usuario en 15 minutos bloquean temporalmente el login. Es un control local básico, no reemplaza controles de red en un despliegue público.
- D26: documentos normalizados como texto, máximo 128 caracteres (nuevo límite explícito). Se conserva copia JSONB del cliente por venta. Corregir el documento actual actualiza la referencia por FK, no la copia histórica.
- D27: instantes TIMESTAMPTZ; día comercial America/Caracas. Tasa actual heredada de la última fecha anterior disponible; si no existe ninguna se rechaza la venta hasta registrar una.
- D28: importes calculados con NUMERIC en PostgreSQL, redondeando cada línea. El cliente no decide precios ni total. Las cantidades aceptan hasta tres decimales exclusivamente en kg.
- D29: contador de PostgreSQL para IDs S-, V-, M-, H-. Puede haber huecos tras un rollback; los IDs no son numeración fiscal.
- D30: mutaciones de la API serializadas mediante advisory lock transaccional; lecturas no toman ese bloqueo. Las ventas también bloquean sus existencias en orden estable. Es una decisión conservadora para este proyecto académico, con límite de rendimiento bajo alta concurrencia. No se ha realizado benchmark de carga.
- D31: la unidad de un producto queda inmutable tras el alta en esta API, evitando reinterpretar existencias e historial. Es una diferencia explícita respecto al formulario del prototipo que deberá reflejarse al integrar.
- D32: los productos se desactivan; sedes vacías se eliminan retirando asociaciones vacías dentro de una transacción. Sedes con stock, usuarios o historial se conservan.

## Límites y próximos pasos

No hay conexión de las pantallas a la API todavía (semana 3), ni publicación en nube, impuestos, devoluciones o facturación fiscal. Las listas de clientes, ventas, movimientos y precios devuelven como máximo 200 registros; la integración necesitará paginación antes de manejar volúmenes mayores. Los reportes de día/semana incluyen totales USD/Bs, serie horaria y ranking de cajeros/productos. El stock/faltantes se consulta con inventario. No hay endpoint de borrar ventas.

Antes de exponer a Internet: HTTPS, proxy del mismo origen, rol SQL de ejecución con privilegios DML separados del propietario de migraciones, copias de seguridad y restauración probada, controles de tráfico y pruebas de carga. Los secretos .env no se versionan. El rol creado por el asistente no es superusuario, pero es propietario de esta base de desarrollo.

No se garantiza ausencia absoluta de errores: el alcance verificado está descrito en PRUEBAS_SEMANA_2.md.
