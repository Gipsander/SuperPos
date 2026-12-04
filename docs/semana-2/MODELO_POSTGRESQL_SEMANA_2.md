# Semana 2 — modelo PostgreSQL ejecutado

Diccionario extraído de la base de pruebas PostgreSQL 19 el 4 de diciembre de 2026. La migración 001_initial.sql es la fuente ejecutable. No sustituye ni edita el documento de la semana 1.

12 tablas de dominio + sesion + intento_login + schema_migration (infraestructura). Los timestamps tienen zona horaria; las ventas conservan cliente_copia. Los booleanos usan true/false.

## cambio_precio

| Campo | Tipo | Nullable | Predeterminado |
|---|---|---|---|
| id | character varying(16) | NO | — |
| producto_codigo | character varying(16) | NO | — |
| nombre | character varying(120) | NO | — |
| anterior | numeric(12,2) | NO | — |
| nuevo | numeric(12,2) | NO | — |
| fecha | timestamp with time zone | NO | — |
| usuario | character varying(30) | YES | — |

## categoria

| Campo | Tipo | Nullable | Predeterminado |
|---|---|---|---|
| nombre | character varying(40) | NO | — |
| prefijo | character(1) | NO | — |

## cliente

| Campo | Tipo | Nullable | Predeterminado |
|---|---|---|---|
| cedula | text | NO | — |
| nombres | character varying(120) | NO | — |
| apellidos | character varying(80) | NO | ''::character varying |
| telefono | character varying(16) | NO | — |
| direccion | character varying(300) | NO | — |
| telefono_conocido | character varying(16) | YES | — |

## existencia

| Campo | Tipo | Nullable | Predeterminado |
|---|---|---|---|
| sede_id | character varying(16) | NO | — |
| producto_codigo | character varying(16) | NO | — |
| cantidad | numeric(12,3) | NO | 0 |
| stock_minimo | integer | NO | 5 |
| habilitado | boolean | NO | false |

## intento_login

| Campo | Tipo | Nullable | Predeterminado |
|---|---|---|---|
| username | text | NO | — |
| intentos | integer | NO | 0 |
| desde | timestamp with time zone | NO | now() |

## movimiento_inventario

| Campo | Tipo | Nullable | Predeterminado |
|---|---|---|---|
| id | character varying(16) | NO | — |
| sede_id | character varying(16) | NO | — |
| producto_codigo | character varying(16) | NO | — |
| fecha | timestamp with time zone | NO | — |
| tipo | character varying(7) | NO | — |
| cantidad | numeric(12,3) | NO | — |
| motivo | character varying(120) | NO | — |
| venta_id | character varying(16) | YES | — |

## producto

| Campo | Tipo | Nullable | Predeterminado |
|---|---|---|---|
| codigo | character varying(16) | NO | — |
| codigo_barras | character(8) | YES | — |
| nombre | character varying(120) | NO | — |
| categoria | character varying(40) | NO | — |
| unidad_medida | character varying(20) | NO | — |
| precio_global | numeric(12,2) | NO | — |
| activo | boolean | NO | true |

## schema_migration

| Campo | Tipo | Nullable | Predeterminado |
|---|---|---|---|
| name | text | NO | — |
| checksum | text | NO | — |
| applied_at | timestamp with time zone | NO | now() |

## sede

| Campo | Tipo | Nullable | Predeterminado |
|---|---|---|---|
| id | character varying(16) | NO | — |
| codigo | character varying(16) | NO | — |
| nombre | character varying(80) | NO | — |
| estado | character varying(60) | NO | — |
| ciudad | character varying(60) | NO | — |
| direccion | character varying(200) | NO | — |
| activa | boolean | NO | true |

## sesion

| Campo | Tipo | Nullable | Predeterminado |
|---|---|---|---|
| token_hash | text | NO | — |
| username | character varying(30) | NO | — |
| vence | timestamp with time zone | NO | — |

## tasa_dia

| Campo | Tipo | Nullable | Predeterminado |
|---|---|---|---|
| fecha | date | NO | — |
| tasa | numeric(12,2) | NO | — |

## unidad_medida

| Campo | Tipo | Nullable | Predeterminado |
|---|---|---|---|
| nombre | character varying(20) | NO | — |
| admite_decimales | boolean | NO | false |

## usuario

| Campo | Tipo | Nullable | Predeterminado |
|---|---|---|---|
| username | character varying(30) | NO | — |
| name | character varying(80) | NO | — |
| role | character varying(10) | NO | — |
| sede_id | character varying(16) | NO | — |
| activo | boolean | NO | true |
| password_hash | text | NO | — |

## venta

| Campo | Tipo | Nullable | Predeterminado |
|---|---|---|---|
| id | character varying(16) | NO | — |
| sede_id | character varying(16) | NO | — |
| cliente_cedula | text | NO | — |
| fecha | timestamp with time zone | NO | — |
| total | numeric(14,2) | NO | — |
| metodo | character varying(13) | NO | — |
| cliente_copia | jsonb | NO | — |
| cajero_nombre | character varying(80) | NO | — |
| cajero_username | character varying(30) | YES | — |
| recibido | numeric(14,2) | YES | — |
| tasa | numeric(12,2) | NO | — |

## venta_item

| Campo | Tipo | Nullable | Predeterminado |
|---|---|---|---|
| venta_id | character varying(16) | NO | — |
| linea | smallint | NO | — |
| producto_codigo | character varying(16) | NO | — |
| nombre | character varying(120) | NO | — |
| unidad_medida | character varying(20) | NO | — |
| cantidad | numeric(12,3) | NO | — |
| precio | numeric(12,2) | NO | — |

## Restricciones verificadas en catálogo

- **cambio_precio / cambio_precio_anterior_check**: `CHECK ((anterior >= (0)::numeric))`
- **cambio_precio / cambio_precio_anterior_not_null**: `NOT NULL anterior`
- **cambio_precio / cambio_precio_check**: `CHECK ((nuevo <> anterior))`
- **cambio_precio / cambio_precio_fecha_not_null**: `NOT NULL fecha`
- **cambio_precio / cambio_precio_id_not_null**: `NOT NULL id`
- **cambio_precio / cambio_precio_nombre_not_null**: `NOT NULL nombre`
- **cambio_precio / cambio_precio_nuevo_check**: `CHECK ((nuevo >= (0)::numeric))`
- **cambio_precio / cambio_precio_nuevo_not_null**: `NOT NULL nuevo`
- **cambio_precio / cambio_precio_pkey**: `PRIMARY KEY (id)`
- **cambio_precio / cambio_precio_producto_codigo_fkey**: `FOREIGN KEY (producto_codigo) REFERENCES producto(codigo) ON UPDATE CASCADE ON DELETE RESTRICT`
- **cambio_precio / cambio_precio_producto_codigo_not_null**: `NOT NULL producto_codigo`
- **cambio_precio / cambio_precio_usuario_fkey**: `FOREIGN KEY (usuario) REFERENCES usuario(username) ON UPDATE CASCADE ON DELETE SET NULL`
- **categoria / categoria_nombre_not_null**: `NOT NULL nombre`
- **categoria / categoria_pkey**: `PRIMARY KEY (nombre)`
- **categoria / categoria_prefijo_check**: `CHECK (((prefijo)::text = upper((prefijo)::text)))`
- **categoria / categoria_prefijo_not_null**: `NOT NULL prefijo`
- **cliente / cliente_apellidos_not_null**: `NOT NULL apellidos`
- **cliente / cliente_cedula_check**: `CHECK ((substr(cedula, 1, 2) = ANY (ARRAY['V-'::text, 'E-'::text, 'J-'::text, 'G-'::text])))`
- **cliente / cliente_cedula_check1**: `CHECK (((length(cedula) <= 128) AND (cedula ~ '^[VEJG]-[0-9]+$'::text)))`
- **cliente / cliente_cedula_not_null**: `NOT NULL cedula`
- **cliente / cliente_check**: `CHECK (((substr(cedula, 1, 1) = ANY (ARRAY['J'::text, 'G'::text])) OR (length(TRIM(BOTH FROM apellidos)) >= 2)))`
- **cliente / cliente_direccion_check**: `CHECK ((length(TRIM(BOTH FROM direccion)) > 0))`
- **cliente / cliente_direccion_not_null**: `NOT NULL direccion`
- **cliente / cliente_nombres_check**: `CHECK ((length(TRIM(BOTH FROM nombres)) >= 2))`
- **cliente / cliente_nombres_not_null**: `NOT NULL nombres`
- **cliente / cliente_pkey**: `PRIMARY KEY (cedula)`
- **cliente / cliente_telefono_check**: `CHECK (((length((telefono)::text) >= 10) AND (length((telefono)::text) <= 16)))`
- **cliente / cliente_telefono_conocido_check**: `CHECK (((telefono_conocido IS NULL) OR ((length((telefono_conocido)::text) >= 7) AND (length((telefono_conocido)::text) <= 16))))`
- **cliente / cliente_telefono_not_null**: `NOT NULL telefono`
- **existencia / existencia_cantidad_check**: `CHECK (((cantidad >= (0)::numeric) AND (cantidad <= (100000)::numeric)))`
- **existencia / existencia_cantidad_not_null**: `NOT NULL cantidad`
- **existencia / existencia_habilitado_not_null**: `NOT NULL habilitado`
- **existencia / existencia_pkey**: `PRIMARY KEY (sede_id, producto_codigo)`
- **existencia / existencia_producto_codigo_fkey**: `FOREIGN KEY (producto_codigo) REFERENCES producto(codigo) ON UPDATE CASCADE ON DELETE RESTRICT`
- **existencia / existencia_producto_codigo_not_null**: `NOT NULL producto_codigo`
- **existencia / existencia_sede_id_fkey**: `FOREIGN KEY (sede_id) REFERENCES sede(id) ON UPDATE CASCADE ON DELETE RESTRICT`
- **existencia / existencia_sede_id_not_null**: `NOT NULL sede_id`
- **existencia / existencia_stock_minimo_check**: `CHECK (((stock_minimo >= 0) AND (stock_minimo <= 100000)))`
- **existencia / existencia_stock_minimo_not_null**: `NOT NULL stock_minimo`
- **intento_login / intento_login_desde_not_null**: `NOT NULL desde`
- **intento_login / intento_login_intentos_not_null**: `NOT NULL intentos`
- **intento_login / intento_login_pkey**: `PRIMARY KEY (username)`
- **intento_login / intento_login_username_not_null**: `NOT NULL username`
- **movimiento_inventario / movimiento_inventario_cantidad_check**: `CHECK (((cantidad > (0)::numeric) AND (cantidad <= (100000)::numeric)))`
- **movimiento_inventario / movimiento_inventario_cantidad_not_null**: `NOT NULL cantidad`
- **movimiento_inventario / movimiento_inventario_fecha_not_null**: `NOT NULL fecha`
- **movimiento_inventario / movimiento_inventario_id_not_null**: `NOT NULL id`
- **movimiento_inventario / movimiento_inventario_motivo_not_null**: `NOT NULL motivo`
- **movimiento_inventario / movimiento_inventario_pkey**: `PRIMARY KEY (id)`
- **movimiento_inventario / movimiento_inventario_producto_codigo_not_null**: `NOT NULL producto_codigo`
- **movimiento_inventario / movimiento_inventario_sede_id_not_null**: `NOT NULL sede_id`
- **movimiento_inventario / movimiento_inventario_sede_id_producto_codigo_fkey**: `FOREIGN KEY (sede_id, producto_codigo) REFERENCES existencia(sede_id, producto_codigo) ON UPDATE CASCADE ON DELETE RESTRICT`
- **movimiento_inventario / movimiento_inventario_tipo_check**: `CHECK (((tipo)::text = ANY ((ARRAY['ENTRADA'::character varying, 'SALIDA'::character varying])::text[])))`
- **movimiento_inventario / movimiento_inventario_tipo_not_null**: `NOT NULL tipo`
- **movimiento_inventario / movimiento_inventario_venta_id_fkey**: `FOREIGN KEY (venta_id) REFERENCES venta(id) ON UPDATE CASCADE ON DELETE RESTRICT`
- **producto / producto_activo_not_null**: `NOT NULL activo`
- **producto / producto_categoria_fkey**: `FOREIGN KEY (categoria) REFERENCES categoria(nombre) ON UPDATE CASCADE ON DELETE RESTRICT`
- **producto / producto_categoria_not_null**: `NOT NULL categoria`
- **producto / producto_codigo_barras_check**: `CHECK (((codigo_barras IS NULL) OR ((length(codigo_barras) = 8) AND (codigo_barras ~ '^[0-9]{8}$'::text))))`
- **producto / producto_codigo_barras_key**: `UNIQUE (codigo_barras)`
- **producto / producto_codigo_check**: `CHECK ((((codigo)::text = upper((codigo)::text)) AND ((length((codigo)::text) >= 2) AND (length((codigo)::text) <= 16))))`
- **producto / producto_codigo_check1**: `CHECK (((codigo)::text ~ '^[A-Z0-9-]{2,16}$'::text))`
- **producto / producto_codigo_not_null**: `NOT NULL codigo`
- **producto / producto_nombre_check**: `CHECK ((length(TRIM(BOTH FROM nombre)) >= 2))`
- **producto / producto_nombre_not_null**: `NOT NULL nombre`
- **producto / producto_pkey**: `PRIMARY KEY (codigo)`
- **producto / producto_precio_global_check**: `CHECK ((precio_global >= (0)::numeric))`
- **producto / producto_precio_global_not_null**: `NOT NULL precio_global`
- **producto / producto_unidad_medida_fkey**: `FOREIGN KEY (unidad_medida) REFERENCES unidad_medida(nombre) ON UPDATE CASCADE ON DELETE RESTRICT`
- **producto / producto_unidad_medida_not_null**: `NOT NULL unidad_medida`
- **schema_migration / schema_migration_applied_at_not_null**: `NOT NULL applied_at`
- **schema_migration / schema_migration_checksum_not_null**: `NOT NULL checksum`
- **schema_migration / schema_migration_name_not_null**: `NOT NULL name`
- **schema_migration / schema_migration_pkey**: `PRIMARY KEY (name)`
- **sede / sede_activa_not_null**: `NOT NULL activa`
- **sede / sede_ciudad_check**: `CHECK ((length(TRIM(BOTH FROM ciudad)) > 0))`
- **sede / sede_ciudad_not_null**: `NOT NULL ciudad`
- **sede / sede_codigo_check**: `CHECK ((((codigo)::text = upper((codigo)::text)) AND ((length((codigo)::text) >= 2) AND (length((codigo)::text) <= 16))))`
- **sede / sede_codigo_check1**: `CHECK (((codigo)::text ~ '^[A-Z0-9-]{2,16}$'::text))`
- **sede / sede_codigo_key**: `UNIQUE (codigo)`
- **sede / sede_codigo_not_null**: `NOT NULL codigo`
- **sede / sede_direccion_check**: `CHECK ((length(TRIM(BOTH FROM direccion)) > 0))`
- **sede / sede_direccion_not_null**: `NOT NULL direccion`
- **sede / sede_estado_check**: `CHECK ((length(TRIM(BOTH FROM estado)) > 0))`
- **sede / sede_estado_not_null**: `NOT NULL estado`
- **sede / sede_id_not_null**: `NOT NULL id`
- **sede / sede_nombre_check**: `CHECK ((length(TRIM(BOTH FROM nombre)) >= 2))`
- **sede / sede_nombre_not_null**: `NOT NULL nombre`
- **sede / sede_pkey**: `PRIMARY KEY (id)`
- **sesion / sesion_pkey**: `PRIMARY KEY (token_hash)`
- **sesion / sesion_token_hash_not_null**: `NOT NULL token_hash`
- **sesion / sesion_username_fkey**: `FOREIGN KEY (username) REFERENCES usuario(username) ON DELETE CASCADE`
- **sesion / sesion_username_not_null**: `NOT NULL username`
- **sesion / sesion_vence_not_null**: `NOT NULL vence`
- **tasa_dia / tasa_dia_fecha_not_null**: `NOT NULL fecha`
- **tasa_dia / tasa_dia_pkey**: `PRIMARY KEY (fecha)`
- **tasa_dia / tasa_dia_tasa_check**: `CHECK (((tasa > (0)::numeric) AND (tasa <= (10000000)::numeric)))`
- **tasa_dia / tasa_dia_tasa_not_null**: `NOT NULL tasa`
- **unidad_medida / unidad_medida_admite_decimales_not_null**: `NOT NULL admite_decimales`
- **unidad_medida / unidad_medida_nombre_not_null**: `NOT NULL nombre`
- **unidad_medida / unidad_medida_pkey**: `PRIMARY KEY (nombre)`
- **usuario / usuario_activo_not_null**: `NOT NULL activo`
- **usuario / usuario_name_check**: `CHECK ((length(TRIM(BOTH FROM name)) >= 2))`
- **usuario / usuario_name_not_null**: `NOT NULL name`
- **usuario / usuario_password_hash_not_null**: `NOT NULL password_hash`
- **usuario / usuario_pkey**: `PRIMARY KEY (username)`
- **usuario / usuario_role_check**: `CHECK (((role)::text = ANY ((ARRAY['admin'::character varying, 'inventario'::character varying, 'cajero'::character varying])::text[])))`
- **usuario / usuario_role_not_null**: `NOT NULL role`
- **usuario / usuario_sede_id_fkey**: `FOREIGN KEY (sede_id) REFERENCES sede(id) ON UPDATE CASCADE ON DELETE RESTRICT`
- **usuario / usuario_sede_id_not_null**: `NOT NULL sede_id`
- **usuario / usuario_username_check**: `CHECK ((((username)::text = lower((username)::text)) AND ((length((username)::text) >= 3) AND (length((username)::text) <= 30))))`
- **usuario / usuario_username_check1**: `CHECK (((username)::text ~ '^[a-z0-9._-]{3,30}$'::text))`
- **usuario / usuario_username_not_null**: `NOT NULL username`
- **venta / venta_cajero_nombre_not_null**: `NOT NULL cajero_nombre`
- **venta / venta_cajero_username_fkey**: `FOREIGN KEY (cajero_username) REFERENCES usuario(username) ON UPDATE CASCADE ON DELETE SET NULL`
- **venta / venta_check**: `CHECK (((((metodo)::text = 'efectivo'::text) AND (recibido IS NOT NULL) AND (recibido >= total)) OR (((metodo)::text <> 'efectivo'::text) AND (recibido IS NULL))))`
- **venta / venta_cliente_cedula_fkey**: `FOREIGN KEY (cliente_cedula) REFERENCES cliente(cedula) ON UPDATE CASCADE ON DELETE RESTRICT`
- **venta / venta_cliente_cedula_not_null**: `NOT NULL cliente_cedula`
- **venta / venta_cliente_copia_check**: `CHECK ((jsonb_typeof(cliente_copia) = 'object'::text))`
- **venta / venta_cliente_copia_not_null**: `NOT NULL cliente_copia`
- **venta / venta_fecha_not_null**: `NOT NULL fecha`
- **venta / venta_id_not_null**: `NOT NULL id`
- **venta / venta_metodo_check**: `CHECK (((metodo)::text = ANY ((ARRAY['efectivo'::character varying, 'tarjeta'::character varying, 'transferencia'::character varying])::text[])))`
- **venta / venta_metodo_not_null**: `NOT NULL metodo`
- **venta / venta_pkey**: `PRIMARY KEY (id)`
- **venta / venta_sede_id_fkey**: `FOREIGN KEY (sede_id) REFERENCES sede(id) ON UPDATE CASCADE ON DELETE RESTRICT`
- **venta / venta_sede_id_not_null**: `NOT NULL sede_id`
- **venta / venta_tasa_check**: `CHECK ((tasa > (0)::numeric))`
- **venta / venta_tasa_not_null**: `NOT NULL tasa`
- **venta / venta_total_check**: `CHECK ((total >= (0)::numeric))`
- **venta / venta_total_not_null**: `NOT NULL total`
- **venta_item / venta_item_cantidad_check**: `CHECK (((cantidad > (0)::numeric) AND (cantidad <= (100000)::numeric)))`
- **venta_item / venta_item_cantidad_not_null**: `NOT NULL cantidad`
- **venta_item / venta_item_linea_check**: `CHECK ((linea >= 1))`
- **venta_item / venta_item_linea_not_null**: `NOT NULL linea`
- **venta_item / venta_item_nombre_not_null**: `NOT NULL nombre`
- **venta_item / venta_item_pkey**: `PRIMARY KEY (venta_id, linea)`
- **venta_item / venta_item_precio_check**: `CHECK ((precio >= (0)::numeric))`
- **venta_item / venta_item_precio_not_null**: `NOT NULL precio`
- **venta_item / venta_item_producto_codigo_fkey**: `FOREIGN KEY (producto_codigo) REFERENCES producto(codigo) ON UPDATE CASCADE ON DELETE RESTRICT`
- **venta_item / venta_item_producto_codigo_not_null**: `NOT NULL producto_codigo`
- **venta_item / venta_item_unidad_medida_not_null**: `NOT NULL unidad_medida`
- **venta_item / venta_item_venta_id_fkey**: `FOREIGN KEY (venta_id) REFERENCES venta(id) ON UPDATE CASCADE ON DELETE CASCADE`
- **venta_item / venta_item_venta_id_not_null**: `NOT NULL venta_id`
- **venta_item / venta_item_venta_id_producto_codigo_key**: `UNIQUE (venta_id, producto_codigo)`

## Índices efectivos

- `CREATE UNIQUE INDEX cambio_precio_pkey ON public.cambio_precio USING btree (id)`
- `CREATE INDEX ix_cambio_precio_producto ON public.cambio_precio USING btree (producto_codigo, fecha DESC)`
- `CREATE UNIQUE INDEX categoria_pkey ON public.categoria USING btree (nombre)`
- `CREATE UNIQUE INDEX cliente_pkey ON public.cliente USING btree (cedula)`
- `CREATE INDEX ix_cliente_nombre ON public.cliente USING btree (nombres, apellidos)`
- `CREATE UNIQUE INDEX existencia_pkey ON public.existencia USING btree (sede_id, producto_codigo)`
- `CREATE INDEX ix_existencia_producto ON public.existencia USING btree (producto_codigo)`
- `CREATE INDEX ix_existencia_sede_hab ON public.existencia USING btree (sede_id) WHERE habilitado`
- `CREATE UNIQUE INDEX intento_login_pkey ON public.intento_login USING btree (username)`
- `CREATE INDEX ix_mov_producto ON public.movimiento_inventario USING btree (producto_codigo, sede_id)`
- `CREATE INDEX ix_mov_sede_fecha ON public.movimiento_inventario USING btree (sede_id, fecha DESC)`
- `CREATE INDEX ix_mov_venta ON public.movimiento_inventario USING btree (venta_id)`
- `CREATE UNIQUE INDEX movimiento_inventario_pkey ON public.movimiento_inventario USING btree (id)`
- `CREATE INDEX ix_producto_activo ON public.producto USING btree (codigo) WHERE activo`
- `CREATE INDEX ix_producto_categoria ON public.producto USING btree (categoria)`
- `CREATE INDEX ix_producto_nombre ON public.producto USING btree (nombre)`
- `CREATE UNIQUE INDEX producto_codigo_barras_key ON public.producto USING btree (codigo_barras)`
- `CREATE UNIQUE INDEX producto_pkey ON public.producto USING btree (codigo)`
- `CREATE UNIQUE INDEX schema_migration_pkey ON public.schema_migration USING btree (name)`
- `CREATE UNIQUE INDEX sede_codigo_key ON public.sede USING btree (codigo)`
- `CREATE UNIQUE INDEX sede_pkey ON public.sede USING btree (id)`
- `CREATE INDEX ix_sesion_vence ON public.sesion USING btree (vence)`
- `CREATE UNIQUE INDEX sesion_pkey ON public.sesion USING btree (token_hash)`
- `CREATE UNIQUE INDEX tasa_dia_pkey ON public.tasa_dia USING btree (fecha)`
- `CREATE UNIQUE INDEX unidad_medida_pkey ON public.unidad_medida USING btree (nombre)`
- `CREATE INDEX ix_usuario_sede ON public.usuario USING btree (sede_id)`
- `CREATE UNIQUE INDEX usuario_pkey ON public.usuario USING btree (username)`
- `CREATE INDEX ix_venta_cajero ON public.venta USING btree (cajero_username)`
- `CREATE INDEX ix_venta_cliente ON public.venta USING btree (cliente_cedula)`
- `CREATE INDEX ix_venta_fecha ON public.venta USING btree (fecha)`
- `CREATE INDEX ix_venta_sede_fecha ON public.venta USING btree (sede_id, fecha)`
- `CREATE UNIQUE INDEX venta_pkey ON public.venta USING btree (id)`
- `CREATE INDEX ix_item_producto ON public.venta_item USING btree (producto_codigo)`
- `CREATE UNIQUE INDEX venta_item_pkey ON public.venta_item USING btree (venta_id, linea)`
- `CREATE UNIQUE INDEX venta_item_venta_id_producto_codigo_key ON public.venta_item USING btree (venta_id, producto_codigo)`

## Reglas de servicio

La API valida roles/sede, cantidades según unidad, clientes, última sede/admin activo, tasa actual y colisiones código/barras. Estas reglas no son todas CHECK SQL: un acceso SQL directo puede eludirlas. No entregar credenciales de base a cajeros. Las ventas coordinan sus escrituras en transacciones con bloqueo; la cuenta de ejecución es exclusivamente del servidor. La precisión NUMERIC redondea a su escala en SQL: la API rechaza cantidades con exceso de decimales antes de insertarlas.

## Diagrama de dominio

```mermaid
erDiagram
    SEDE ||--o{ USUARIO : "tiene asignados"
    SEDE ||--o{ EXISTENCIA : "mantiene"
    SEDE ||--o{ VENTA : "recibe"
    PRODUCTO ||--o{ EXISTENCIA : "se habilita en"
    CATEGORIA ||--o{ PRODUCTO : "clasifica"
    UNIDAD_MEDIDA ||--o{ PRODUCTO : "mide"
    EXISTENCIA ||--o{ MOVIMIENTO_INVENTARIO : "registra"
    PRODUCTO ||--o{ CAMBIO_PRECIO : "historial de"
    USUARIO |o--o{ CAMBIO_PRECIO : "realiza"
    USUARIO |o--o{ VENTA : "cobra"
    CLIENTE |o--o{ VENTA : "compra"
    VENTA ||--|{ VENTA_ITEM : "contiene"
    PRODUCTO ||--o{ VENTA_ITEM : "se vende en"
    VENTA |o--o{ MOVIMIENTO_INVENTARIO : "genera salida"
    TASA_DIA ||..o{ VENTA : "tasa vigente por fecha"

    SEDE {
        varchar id PK
        varchar codigo UK
        varchar nombre
        varchar estado
        varchar ciudad
        varchar direccion
        boolean activa
    }
    USUARIO {
        varchar username PK
        varchar name
        varchar role
        varchar sede_id FK
        boolean activo
        text password_hash
    }
    CATEGORIA {
        varchar nombre PK
        char prefijo
    }
    UNIDAD_MEDIDA {
        varchar nombre PK
        boolean admite_decimales
    }
    PRODUCTO {
        varchar codigo PK
        char codigo_barras UK
        varchar nombre
        varchar categoria FK
        varchar unidad_medida FK
        numeric precio_global
        boolean activo
    }
    EXISTENCIA {
        varchar sede_id PK, FK
        varchar producto_codigo PK, FK
        numeric cantidad
        integer stock_minimo
        boolean habilitado
    }
    MOVIMIENTO_INVENTARIO {
        varchar id PK
        varchar sede_id FK
        varchar producto_codigo FK
        timestamptz fecha
        varchar tipo
        numeric cantidad
        varchar motivo
        varchar venta_id FK
    }
    CAMBIO_PRECIO {
        varchar id PK
        varchar producto_codigo FK
        varchar nombre
        numeric anterior
        numeric nuevo
        timestamptz fecha
        varchar usuario FK
    }
    CLIENTE {
        text cedula PK
        varchar nombres
        varchar apellidos
        varchar telefono
        varchar direccion
        varchar telefono_conocido
    }
    TASA_DIA {
        date fecha PK
        numeric tasa
    }
    VENTA {
        varchar id PK
        varchar sede_id FK
        text cliente_cedula FK
        timestamptz fecha
        numeric total
        varchar metodo
        jsonb cliente_copia
        varchar cajero_nombre
        varchar cajero_username FK
        numeric recibido
        numeric tasa
    }
    VENTA_ITEM {
        varchar venta_id PK, FK
        smallint linea PK
        varchar producto_codigo FK
        varchar nombre
        varchar unidad_medida
        numeric cantidad
        numeric precio
    }
```

Infraestructura adicional: USUARIO 1:N SESION (token_hash, username, vence); INTENTO_LOGIN (username, intentos, desde), sin FK para registrar intentos de usuarios inexistentes; SCHEMA_MIGRATION (name, checksum, applied_at).
