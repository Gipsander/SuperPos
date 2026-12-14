# Semana 3: instalación, ejecución y publicación

## Este equipo, con la semana 2 ya instalada

Desde la raíz `SuperPost`:

```powershell
npm.cmd ci
npm.cmd ci --prefix backend
npm.cmd run db:migrate
npm.cmd run dev
```

Las instalaciones solo son necesarias al preparar un equipo o actualizar dependencias. Para uso diario basta `npm.cmd run dev`. Abrir `http://127.0.0.1:3000`. Este comando ahora ejecuta la interfaz y la API juntas: no iniciar otro servidor en ese puerto. Requiere PostgreSQL funcionando y `backend/.env` con DATABASE_URL. No basta con abrir pgAdmin.

La migración 002 ya fue aplicada en la base de desarrollo de este equipo durante esta entrega, sin sembrar ni borrar datos. El migrador comprueba lo aplicado, por lo que repetirlo no duplica tablas.

Las cuentas sembradas siguen siendo rafael, gipsander y luis. Usar su contraseña configurada en semana 2; **ya no es el acceso ficticio `admin` del navegador**. Si se utilizó el asistente local, la contraseña inicial está en `backend/.env.demo`, que no se comparte ni se versiona. Si fue cambiada posteriormente, usar la nueva.

Otros equipos: seguir [la instalación de semana 2](../semana-2/INSTALACION_SEMANA_2.md), aplicar todas las migraciones actuales y usar estos comandos. Solo ejecutar seed en una base nueva vacía.

## Probar exactamente la versión de producción

Detener desarrollo antes de compilar:

```powershell
npm.cmd run build
npm.cmd start
```

Abrir `http://127.0.0.1:3001`, o el puerto configurado en `backend/.env`. El mismo servidor sirve pantallas y API. `/health` comprueba acceso a PostgreSQL. `npm start` ya no usa `npx serve`: ese servidor estático no podía ejecutar las operaciones de la aplicación.

No configurar `NEXT_PUBLIC_BASE_PATH` para esta entrega: se sirve desde la raíz del dominio. Una exportación sola en GitHub Pages no representa el sistema integrado.

## Configuración

| Variable | Uso |
|---|---|
| DATABASE_URL | Solo servidor; conexión PostgreSQL. Localmente en `backend/.env`; en nube en variables secretas del proveedor. |
| HOST | `127.0.0.1` local; `0.0.0.0` en alojamiento. |
| PORT | Puerto de producción, 3001 por defecto. Render proporciona su propio PORT. Desarrollo usa 3000. |
| SEED_PASSWORD | Solo creación inicial de datos de demostración; 10–128 caracteres. No es necesaria para ejecutar el servidor. |

No incluir secretos en variables `NEXT_PUBLIC_*`, archivos versionados, capturas ni mensajes de chat. El frontend siempre utiliza rutas relativas `/api/...`.

## Publicación preparada: Render + Neon

Estado (14 de diciembre de 2026): **publicada** en https://superpos-5oxh.onrender.com con base PostgreSQL en Neon. `/health` responde `{"ok":true,"database":true}`. Pendiente: el servicio usa todavía la conexión del propietario (`neondb_owner`); falta crear el rol de aplicación del paso 3 y completar las comprobaciones del paso 6. La plantilla `render.yaml` configura un único servicio gratuito y no crea ninguna base de pago.

1. Crear un proyecto PostgreSQL en Neon Free y obtener la conexión desde su panel privado. Conservar los parámetros TLS suministrados por el proveedor; no desactivar la verificación de certificados.
2. Preparar un archivo privado de entorno para esa base, separado de `backend/.env`. Ejecutar migraciones contra la conexión del propietario y cargar ejemplos solo una vez en esa base vacía. Se puede usar `node --env-file=RUTA_PRIVADA backend/scripts/migrate.mjs` y el equivalente para `seed.mjs`, con SEED_PASSWORD en el mismo archivo privado.
3. Para ejecutar públicamente, crear un rol SQL de aplicación distinto del propietario. Otorgarle conexión, uso del esquema, SELECT/INSERT/UPDATE/DELETE sobre las tablas de aplicación y USAGE/SELECT sobre `entidad_seq`; no darle propiedad ni permisos DDL. No usar ese rol para migrar. Las credenciales del propietario permanecen fuera de Render. Ajustar permisos al añadir futuras tablas.
4. En Render conectar el repositorio y la rama que contenga esta entrega. Usar un servicio Node Free, compilación `npm ci --include=dev && npm ci --prefix backend --omit=dev && npm run build`, inicio `npm start`, comprobación `/health`, HOST `0.0.0.0` y DATABASE_URL del rol de aplicación como secreto. Se incluyen explícitamente las herramientas de compilación del frontend aunque NODE_ENV sea production. `render.yaml` contiene esos valores excepto el secreto.
5. No ejecutar seed en cada despliegue. La plantilla tampoco ejecuta migraciones con el rol de aplicación: aplicarlas antes de publicar cada versión que cambie esquema.
6. Comprobar HTTPS, salud, inicio de sesión de los tres roles, una venta y su recibo, persistencia después de un reinicio y acceso desde otro equipo. Compartir con el profesor el enlace y las cuentas de demostración por un canal del grupo.

### Sedes adicionales y stock inicial

`backend/scripts/stock-inicial.mjs` agrega las sedes Sur (`s3`) y Este (`s4`), el catálogo base de 24 productos y una entrada «Stock inicial» en cada existencia vacía y sin movimientos. Solo añade: no modifica sedes, productos ni existencias con historial, y repetirlo no duplica datos. Se ejecuta con la conexión del propietario:

```powershell
node --env-file=RUTA_PRIVADA backend/scripts/stock-inicial.mjs
```

Ya se aplicó en la base de Neon el 14 de diciembre de 2026: 4 sedes, 24 productos y 96 existencias con stock. Los usuarios sembrados siguen asignados a Sede Centro.

El primer acceso al servicio gratuito puede requerir esperar su arranque. La base de desarrollo local no se comparte automáticamente con la nube. No copiar los datos falsos de localStorage.

Referencias consultadas para la plantilla: [Blueprint de Render](https://render.com/docs/blueprint-spec), [límites gratuitos](https://render.com/docs/free), [conexiones PostgreSQL en Neon](https://neon.com/docs/connect/connect-from-any-app). Revisar los planes al crear las cuentas; no activar servicios de pago.

## Problemas comunes

- **No se puede conectar:** comprobar PostgreSQL, DATABASE_URL y el servidor integrado. La interfaz no cambia a datos ficticios si falla la API.
- **Vuelve al acceso:** recarga, expiración o revocación de sesión. No es pérdida de datos de la base.
- **Cambió el precio o la tasa:** revisar el nuevo total y confirmar de nuevo.
- **No se confirmó un cobro:** mantener el diálogo abierto y usar Reintentar el mismo cobro. Si se recargó, consultar Ventas de mi sede antes de repetir.
- **Datos desactualizados:** pulsar Actualizar datos; otras sesiones se refrescan periódicamente.
- **No aparece un producto en caja:** debe estar activo, habilitado en la sede y tener stock. El cliente debe estar identificado.
- **Tabla solicitud_venta inexistente:** aplicar migración 002 a esa base.

La validación en el alojamiento definitivo, restauración de respaldo y pruebas de carga se reservan como pendientes explícitos de publicación/semana 4.
