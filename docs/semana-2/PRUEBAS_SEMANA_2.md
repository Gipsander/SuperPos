# Semana 2 — registro de pruebas

Fecha: 4 de diciembre de 2026. Entorno: Windows, Node.js 22.19.0, PostgreSQL 19.0, instancia aislada en puerto 55432. Base exclusiva superpos_test. No se usó la base habitual de pgAdmin ni su contraseña.

## Resultado observado

19 escenarios de integración HTTP/PostgreSQL aprobados (el runner cuenta 20 incluyendo el contenedor). 26 pruebas existentes del prototipo aprobadas. npm audit de backend al instalar: 0 vulnerabilidades reportadas. Estos resultados no prueban ausencia absoluta de errores.

| Escenario | Resultado |
|---|---|
| Salud, protección de acceso y contraseña incorrecta | Aprobado |
| Login por los tres roles, hashes y tokens almacenados sin texto claro | Aprobado |
| Rechazo por rol y por sede ajena | Aprobado |
| Venta 0.333 kg, total 2.26, stock y movimiento relacionado | Aprobado |
| Cliente y tasa históricos tras editar maestros | Aprobado |
| Carrito inválido sin venta ni descuentos parciales | Aprobado |
| Producto duplicado, fracción por unidad, cliente inexistente, efectivo insuficiente | Aprobado |
| Dos ventas simultáneas de las últimas existencias: 200 y 409, stock cero | Aprobado |
| Entrada, mínimo, habilitación y conservación de stock | Aprobado |
| Alta y eliminación de sede vacía; protección de historial/última activa | Aprobado |
| Último administrador e invalidación de sesiones por desactivación | Aprobado |
| Catálogo, duplicados, cambio de precio e historial | Aprobado |
| Reportes, formato de fecha y búsqueda parametrizada | Aprobado |
| CHECK de stock negativo y FK inexistente, ejecutados directamente en PostgreSQL | Aprobado |
| Segunda ejecución de migraciones y logout | Aprobado |

## Verificaciones adicionales

Selección masiva atómica con confirmación, expiración de sesión, revocación por contraseña, catálogo de caja, entradas malformadas, tasa de días cerrados y límite de intentos: aprobados. TypeScript del frontend (`tsc --noEmit --incremental false`): aprobado.

## Qué falta verificar

- Instalación local confirmada en superpos: 15 tablas, acceso por superpos_owner, salud y autenticación/permisos HTTP de los tres roles aprobados. Esta comprobación no insertó ventas ni modificó stock.
- CI remoto: el workflow está creado; no se realizó push ni se comprobó una ejecución en GitHub.
- Pruebas de interfaz integrada, navegadores y experiencia visual: semana 3.
- Carga sostenida, despliegue público y restauración de backups.

Las pruebas usan una base vacía llamada superpos_test y no borran datos automáticamente. No ejecutar apuntando a una base del equipo. El conjunto del prototipo se ejecutó con `node --test tests/admin-flow.test.cjs`; el nuevo conjunto con `node --test backend/tests/integration.test.mjs` y DATABASE_URL de prueba.
