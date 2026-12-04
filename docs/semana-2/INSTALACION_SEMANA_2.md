# Semana 2 — instalación y operación

## Requisitos

Node.js 22 o posterior, PostgreSQL (verificado con 19), npm y PowerShell en Windows. pgAdmin es opcional para operar: sirve para inspeccionar la base. La API usa su propia conexión, no la sesión abierta en pgAdmin.

## Instalación inicial en este equipo

Desde la raíz del proyecto SuperPost:

```powershell
npm.cmd ci --prefix backend
powershell -ExecutionPolicy Bypass -File .\backend\scripts\setup-local.ps1
```

El asistente pide la contraseña de `postgres` sin mostrarla. Crea el rol no superusuario `superpos_owner`, la base `superpos`, aplica migraciones y carga ejemplos. No reutiliza ni borra una base existente. Crea backend/.env y backend/.env.demo (ambos excluidos por el .gitignore existente). Este último contiene la contraseña aleatoria compartida por las tres cuentas de demostración: rafael, gipsander y luis. Son cuentas de prueba; cambiar credenciales antes de uso real.

Si falla después de crear el rol/base, no ejecutar borrados a ciegas: .env conserva la conexión si ya se creó. Revisar el error y continuar con `npm run migrate` o `npm run seed` desde backend. El seed se niega a correr si ya existen sedes. Si existe el rol pero no la base, completar la creación con pgAdmin, configurar .env y continuar manualmente.

## Configuración manual / otros equipos

Crear una base vacía y un propietario no superusuario mediante pgAdmin. Copiar backend/.env.example a backend/.env y ajustar DATABASE_URL. Codificar caracteres especiales de la contraseña en la URL. No enviar el archivo al repositorio ni al chat.

Desde backend:

```powershell
npm.cmd ci
npm.cmd run migrate
$env:SEED_PASSWORD = 'una-contrasena-local-de-prueba'
npm.cmd run seed
Remove-Item Env:SEED_PASSWORD
npm.cmd start
```

El ejemplo de contraseña debe reemplazarse; el mínimo es 10 caracteres. No dejar contraseñas reales en historial de comandos. Es preferible el asistente interactivo.

Abrir http://127.0.0.1:3001/health: devuelve `{ "ok": true, "database": true }` si puede consultar PostgreSQL. Para detener: Ctrl+C. El frontend mantiene su inicio habitual en 3000 y todavía usa localStorage.

Variables: DATABASE_URL (obligatoria), HOST (127.0.0.1 predeterminado), PORT (3001), SEED_PASSWORD (solo al sembrar). La API no necesita SEED_PASSWORD para arrancar. En nube se configura DATABASE_URL mediante secretos del proveedor y TLS según su documentación; no desactivar la validación de certificados.

## Pruebas reproducibles

Crear una base VACÍA llamada `superpos_test` en una instancia de desarrollo. Las pruebas requieren ese nombre y no borran bases/tablas por sí mismas. Configurar DATABASE_URL hacia ella y ejecutar `npm test` desde backend. La prueba aplica migraciones y semillas; para repetir usar otra instalación vacía de esa base de prueba. Nunca apuntar a datos del equipo. CI proporciona una instancia nueva por ejecución.

## Migraciones

Los archivos de backend/migrations se aplican en orden y quedan registrados con checksum. No editar migraciones ya aplicadas: crear la siguiente numerada. La migración inicial y su registro se aplican en una transacción, con bloqueo para evitar dos migradores simultáneos. Los cambios no modifican modelo_datos.sql ni MODELO_DATOS.md de la semana 1.

## Copias de seguridad

Usar pg_dump en formato personalizado contra la base de desarrollo y guardar la copia fuera de Git. Restaurar con pg_restore en una base nueva y comprobar tablas, usuarios y ventas antes de considerarla recuperable. El código entregado no configura una tarea automática de backups; la restauración aún no se ha ensayado.
