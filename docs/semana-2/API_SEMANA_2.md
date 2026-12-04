# Semana 2 — contrato de API

Base local: http://127.0.0.1:3001. Prefijo /api. JSON UTF-8. Enviar Content-Type: application/json en cuerpos y Authorization: Bearer TOKEN en rutas protegidas. No se admiten cookies de sesión ni acceso CORS desde otro origen: la semana 3 debe usar proxy del mismo origen. Montos NUMERIC se devuelven como cadenas decimales para preservar precisión; enviar valores numéricos JSON en entradas monetarias/cantidades. POST exitoso devuelve 200.

## Sesión y errores

POST /api/auth/login: `{ "username":"rafael", "password":"contraseña-local" }`. Respuesta: token, expiresIn (28800 segundos), user sin hash. POST /api/auth/logout revoca el token. GET /api/me devuelve el usuario actual. GET /health es público y consulta la base.

Errores: `{ "error":"mensaje" }`. 400 validación, 401 sesión/credenciales, 403 permiso, 404 ruta/registro, 409 conflicto/stock/duplicados, 413 cuerpo superior a 64 KiB, 415 Content-Type, 429 límite de intentos, 500 error interno sin SQL ni credenciales.

## Rutas y cuerpos

| Método y ruta | Permiso | Entrada / resultado |
|---|---|---|
| GET /usuarios | Admin | Lista sin password_hash |
| POST /usuarios | Admin | username, name, role, sede_id, password, activo opcional |
| PATCH /usuarios/:username | Admin | name, role, sede_id, activo, password opcionales; username inmutable |
| DELETE /usuarios/:username | Admin | Protege último admin; revoca sesiones |
| GET /sedes | Todos | Admin todas; otros solo asignada |
| POST /sedes | Admin | codigo, nombre, estado, ciudad, direccion; activa opcional |
| PATCH /sedes/:id | Admin | Campos editables parciales |
| DELETE /sedes/:id | Admin | Solo sin actividad, usuarios y stock; protege última activa |
| GET /categorias y /unidades | Todos | Catálogos de referencia |
| GET /caja/productos | Cajero | Productos habilitados/activos y stock de su sede; agotados al final |
| GET /tasa-actual | Todos | Última tasa vigente, o tasa:null si aún no existe |
| GET /productos | Todos | Catálogo global; estado activo y precio; no revela inventario de otras sedes |
| POST /productos | Admin | codigo, nombre, categoria, unidad_medida, precio_global; codigo_barras y activo opcionales |
| PATCH /productos/:codigo | Admin | nombre, categoria, codigo_barras, activo; unidad inmutable; precio por endpoint separado |
| POST /productos/:codigo/precio | Admin | precio; escribe historial |
| GET /precios | Admin/inventario | Historial global, últimos 200 |
| GET /clientes?q=texto | Admin/cajero | Busca documento o nombre, hasta 200 |
| POST /clientes | Admin/cajero | cedula, nombres, apellidos, telefono, direccion; telefono_conocido opcional |
| PATCH /clientes/:cedula | Admin | Mismos campos, parciales; mantiene copia histórica de ventas |
| GET /tasas | Admin | Hasta 366 tasas, más recientes primero |
| PUT /tasas/:YYYY-MM-DD | Admin | tasa; solo día actual America/Caracas |
| GET /inventario?sede_id=... | Admin/inventario | Stock activo/habilitado, mínimo y faltante |
| POST /inventario/entrada | Admin/inventario | sede_id, producto_codigo, cantidad, motivo opcional |
| POST /inventario/minimo | Admin/inventario | sede_id, producto_codigo, stock_minimo entero |
| POST /inventario/habilitar | Admin | sede_id, producto_codigo, habilitado booleano; conserva stock |
| POST /inventario/habilitar-lote | Admin | sede_id, productos (códigos, 1–200), habilitado; confirmar_stock:true si oculta productos con stock |
| GET /movimientos?sede_id=... | Admin/inventario | Últimos 200 movimientos |
| POST /ventas | Cajero | Ver ejemplo; solo sede asignada y activa |
| GET /ventas | Admin/cajero | Últimas 200; cajero solo su sede |
| GET /ventas/:id | Admin/cajero | Cabecera, copia cliente y detalle; cajero solo su sede |
| GET /reportes?fecha=YYYY-MM-DD&modo=semana&sede_id=... | Admin | Totales USD/Bs, serie horaria, cajeros y productos; omitir sede para global; modo omitido equivale a día |

En inventario, omitir sede_id en GET selecciona la sede asignada. El inventarista no puede consultar/modificar otra sede. El admin no puede vender. Direcciones y nombres obligatorios no admiten solo espacios; teléfonos son dígitos con + opcional. Personas V/E requieren apellidos; empresas J/G guardan apellidos vacíos. Documentos se normalizan y preservan ceros en J/G.

## Venta

```json
{
  "sede_id": "s1",
  "cliente_cedula": "V-91000001",
  "metodo": "efectivo",
  "recibido": 10,
  "items": [{"codigo":"R-001","cantidad":0.333}]
}
```

Métodos: efectivo, tarjeta, transferencia. recibido se utiliza solo en efectivo y debe cubrir el total. De 1 a 200 líneas, códigos sin duplicar; la interfaz deberá fusionarlos. El servidor obtiene precios, cliente, tasa y cajero. Respuesta: venta persistida con items, total, tasa, cliente_copia, fecha e identificadores. Nunca reintentar automáticamente una venta tras perder la respuesta: no existe todavía clave de idempotencia; consultar ventas antes de repetir. No hay endpoint para anular ni borrar ventas.

## Integración posterior

Reemplazar llamadas al store por cliente HTTP, guardar token solo en memoria y presentar errores. Las pantallas del prototipo no cambian en esta entrega. Ajustar selector de unidades y límite de documentos a las decisiones nuevas. Añadir paginación antes de exceder 200 registros en vistas de listas. Separar pruebas visuales de pruebas HTTP.
