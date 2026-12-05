-- Semana 3: reintentos de cobro y navegación estable de historiales.
CREATE TABLE solicitud_venta (
  username TEXT NOT NULL,
  clave UUID NOT NULL,
  huella TEXT NOT NULL,
  venta_id VARCHAR(16) NOT NULL REFERENCES venta(id),
  PRIMARY KEY(username, clave)
);
CREATE INDEX ix_mov_cursor ON movimiento_inventario(fecha DESC, id DESC);
CREATE INDEX ix_precio_cursor ON cambio_precio(fecha DESC, id DESC);
CREATE INDEX ix_venta_cursor ON venta(fecha DESC, id DESC);
