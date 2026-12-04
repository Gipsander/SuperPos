-- Semana 2. PostgreSQL. Migracion inicial; no modifica el SQL del prototipo.

CREATE TABLE sede (
  id         VARCHAR(16)  PRIMARY KEY,                     
  codigo     VARCHAR(16)  NOT NULL UNIQUE,                 
  nombre     VARCHAR(80)  NOT NULL CHECK (length(trim(nombre)) >= 2),
  estado     VARCHAR(60)  NOT NULL CHECK (length(trim(estado)) > 0),
  ciudad     VARCHAR(60)  NOT NULL CHECK (length(trim(ciudad)) > 0),
  direccion  VARCHAR(200) NOT NULL CHECK (length(trim(direccion)) > 0),
  activa     BOOLEAN      NOT NULL DEFAULT TRUE,
  CHECK (codigo = upper(codigo) AND length(codigo) BETWEEN 2 AND 16)
);

CREATE TABLE categoria (                                  
  nombre   VARCHAR(40) PRIMARY KEY,
  prefijo  CHAR(1)     NOT NULL CHECK (prefijo = upper(prefijo))  
);

CREATE TABLE unidad_medida (                              
  nombre            VARCHAR(20) PRIMARY KEY,              
  admite_decimales  BOOLEAN     NOT NULL DEFAULT FALSE  
);

CREATE TABLE usuario (
  username  VARCHAR(30)  PRIMARY KEY CHECK (username = lower(username) AND length(username) BETWEEN 3 AND 30),
  name      VARCHAR(80)  NOT NULL CHECK (length(trim(name)) >= 2),
  role      VARCHAR(10)  NOT NULL CHECK (role IN ('admin', 'inventario', 'cajero')),
  sede_id   VARCHAR(16)  NOT NULL REFERENCES sede (id) ON UPDATE CASCADE ON DELETE RESTRICT,
  activo    BOOLEAN      NOT NULL DEFAULT TRUE,
  password_hash TEXT NOT NULL     
);

CREATE TABLE producto (
  codigo         VARCHAR(16)   PRIMARY KEY CHECK (codigo = upper(codigo) AND length(codigo) BETWEEN 2 AND 16),
  codigo_barras  CHAR(8)       UNIQUE CHECK (codigo_barras IS NULL OR (length(codigo_barras) = 8 AND codigo_barras ~ '^[0-9]{8}$')),
  nombre         VARCHAR(120)  NOT NULL CHECK (length(trim(nombre)) >= 2),
  categoria      VARCHAR(40)   NOT NULL REFERENCES categoria (nombre) ON UPDATE CASCADE ON DELETE RESTRICT,
  unidad_medida  VARCHAR(20)   NOT NULL REFERENCES unidad_medida (nombre) ON UPDATE CASCADE ON DELETE RESTRICT,
  precio_global  NUMERIC(12,2) NOT NULL CHECK (precio_global >= 0),     
  activo         BOOLEAN       NOT NULL DEFAULT TRUE  
);

CREATE TABLE cliente (
  cedula             TEXT  PRIMARY KEY CHECK (substr(cedula, 1, 2) IN ('V-', 'E-', 'J-', 'G-')),  
  nombres            VARCHAR(120) NOT NULL CHECK (length(trim(nombres)) >= 2),       
  apellidos          VARCHAR(80)  NOT NULL DEFAULT '',                               
  telefono           VARCHAR(16)  NOT NULL CHECK (length(telefono) BETWEEN 10 AND 16),
  direccion          VARCHAR(300) NOT NULL CHECK (length(trim(direccion)) > 0),
  telefono_conocido  VARCHAR(16)  CHECK (telefono_conocido IS NULL OR length(telefono_conocido) BETWEEN 7 AND 16),
  CHECK (substr(cedula, 1, 1) IN ('J', 'G') OR length(trim(apellidos)) >= 2)
);

CREATE TABLE tasa_dia (                                   
  fecha  DATE         PRIMARY KEY,                        
  tasa   NUMERIC(12,2) NOT NULL CHECK (tasa > 0 AND tasa <= 10000000)
);


CREATE TABLE existencia (
  sede_id          VARCHAR(16)   NOT NULL REFERENCES sede (id)      ON UPDATE CASCADE ON DELETE RESTRICT,
  producto_codigo  VARCHAR(16)   NOT NULL REFERENCES producto (codigo) ON UPDATE CASCADE ON DELETE RESTRICT,
  cantidad         NUMERIC(12,3) NOT NULL DEFAULT 0 CHECK (cantidad >= 0 AND cantidad <= 100000),
  stock_minimo     INTEGER       NOT NULL DEFAULT 5 CHECK (stock_minimo BETWEEN 0 AND 100000),
  habilitado       BOOLEAN       NOT NULL DEFAULT FALSE,   
  PRIMARY KEY (sede_id, producto_codigo)
);


CREATE TABLE venta (
  id               VARCHAR(16)   PRIMARY KEY,             
  sede_id          VARCHAR(16)   NOT NULL REFERENCES sede (id) ON UPDATE CASCADE ON DELETE RESTRICT,
  cliente_cedula   TEXT NOT NULL REFERENCES cliente (cedula) ON UPDATE CASCADE ON DELETE RESTRICT,  
  fecha            TIMESTAMPTZ     NOT NULL,
  total            NUMERIC(14,2) NOT NULL CHECK (total >= 0),                         
  metodo           VARCHAR(13)   NOT NULL CHECK (metodo IN ('efectivo', 'tarjeta', 'transferencia')),
  cliente_copia    JSONB NOT NULL CHECK (jsonb_typeof(cliente_copia) = 'object'),
  cajero_nombre    VARCHAR(80)   NOT NULL,                
  cajero_username  VARCHAR(30)   REFERENCES usuario (username) ON UPDATE CASCADE ON DELETE SET NULL,  
  recibido         NUMERIC(14,2),                         
  tasa             NUMERIC(12,2) NOT NULL CHECK (tasa > 0),  
  CHECK ((metodo = 'efectivo' AND recibido IS NOT NULL AND recibido >= total)
      OR (metodo <> 'efectivo' AND recibido IS NULL))                                
);

CREATE TABLE venta_item (                                 
  venta_id         VARCHAR(16)   NOT NULL REFERENCES venta (id) ON UPDATE CASCADE ON DELETE CASCADE,
  linea            SMALLINT      NOT NULL CHECK (linea >= 1),                          
  producto_codigo  VARCHAR(16)   NOT NULL REFERENCES producto (codigo) ON UPDATE CASCADE ON DELETE RESTRICT,
  nombre           VARCHAR(120)  NOT NULL,                
  unidad_medida    VARCHAR(20)   NOT NULL,                
  cantidad         NUMERIC(12,3) NOT NULL CHECK (cantidad > 0 AND cantidad <= 100000),
  precio           NUMERIC(12,2) NOT NULL CHECK (precio >= 0),                         
  PRIMARY KEY (venta_id, linea),
  UNIQUE (venta_id, producto_codigo)                      
);

CREATE TABLE movimiento_inventario (
  id               VARCHAR(16)   PRIMARY KEY,             
  sede_id          VARCHAR(16)   NOT NULL,
  producto_codigo  VARCHAR(16)   NOT NULL,
  fecha            TIMESTAMPTZ     NOT NULL,
  tipo             VARCHAR(7)    NOT NULL CHECK (tipo IN ('ENTRADA', 'SALIDA')),       
  cantidad         NUMERIC(12,3) NOT NULL CHECK (cantidad > 0 AND cantidad <= 100000),
  motivo           VARCHAR(120)  NOT NULL,
  venta_id         VARCHAR(16)   REFERENCES venta (id) ON UPDATE CASCADE ON DELETE RESTRICT,  
  FOREIGN KEY (sede_id, producto_codigo) REFERENCES existencia (sede_id, producto_codigo)
    ON UPDATE CASCADE ON DELETE RESTRICT
);

CREATE TABLE cambio_precio (
  id               VARCHAR(16)   PRIMARY KEY,             
  producto_codigo  VARCHAR(16)   NOT NULL REFERENCES producto (codigo) ON UPDATE CASCADE ON DELETE RESTRICT,
  nombre           VARCHAR(120)  NOT NULL,                
  anterior         NUMERIC(12,2) NOT NULL CHECK (anterior >= 0),
  nuevo            NUMERIC(12,2) NOT NULL CHECK (nuevo >= 0),
  fecha            TIMESTAMPTZ     NOT NULL,
  usuario          VARCHAR(30)   REFERENCES usuario (username) ON UPDATE CASCADE ON DELETE SET NULL,  
  CHECK (nuevo <> anterior)                               
);



CREATE INDEX ix_usuario_sede            ON usuario (sede_id);
CREATE INDEX ix_producto_nombre         ON producto (nombre);                              
CREATE INDEX ix_producto_categoria      ON producto (categoria);
CREATE INDEX ix_producto_activo         ON producto (codigo) WHERE activo;             
CREATE INDEX ix_cliente_nombre          ON cliente (nombres, apellidos);                   
CREATE INDEX ix_existencia_producto     ON existencia (producto_codigo);                   
CREATE INDEX ix_existencia_sede_hab     ON existencia (sede_id) WHERE habilitado;      
CREATE INDEX ix_venta_sede_fecha        ON venta (sede_id, fecha);                         
CREATE INDEX ix_venta_fecha             ON venta (fecha);                                  
CREATE INDEX ix_venta_cliente           ON venta (cliente_cedula);
CREATE INDEX ix_venta_cajero            ON venta (cajero_username);                        
CREATE INDEX ix_item_producto           ON venta_item (producto_codigo);                   
CREATE INDEX ix_mov_sede_fecha          ON movimiento_inventario (sede_id, fecha DESC);    
CREATE INDEX ix_mov_producto            ON movimiento_inventario (producto_codigo, sede_id);
CREATE INDEX ix_mov_venta               ON movimiento_inventario (venta_id);
CREATE INDEX ix_cambio_precio_producto  ON cambio_precio (producto_codigo, fecha DESC);    


INSERT INTO unidad_medida (nombre, admite_decimales) VALUES
  ('unidad', false), ('kg', true), ('litro', false), ('paquete', false), ('caja', false), ('botella', false);

INSERT INTO categoria (nombre, prefijo) VALUES
  ('Lácteos', 'L'), ('Panadería', 'P'), ('Bebidas', 'B'), ('Despensa', 'A'),
  ('Frutas y verduras', 'F'), ('Carnes', 'R'), ('Limpieza', 'M'), ('Cuidado personal', 'C');

CREATE SEQUENCE entidad_seq;
CREATE TABLE sesion (token_hash TEXT PRIMARY KEY, username VARCHAR(30) NOT NULL REFERENCES usuario ON DELETE CASCADE, vence TIMESTAMPTZ NOT NULL);
CREATE INDEX ix_sesion_vence ON sesion(vence);
CREATE TABLE intento_login (username TEXT PRIMARY KEY, intentos INTEGER NOT NULL DEFAULT 0, desde TIMESTAMPTZ NOT NULL DEFAULT now());
ALTER TABLE cliente ADD CHECK (length(cedula) <= 128 AND cedula ~ '^[VEJG]-[0-9]+$');
ALTER TABLE producto ADD CHECK (codigo ~ '^[A-Z0-9-]{2,16}$');
ALTER TABLE sede ADD CHECK (codigo ~ '^[A-Z0-9-]{2,16}$');
ALTER TABLE usuario ADD CHECK (username ~ '^[a-z0-9._-]{3,30}$');
