import type {
  StoreState,
  User,
  Producto,
  Existencia,
  EstadoStock,
  FilaStock,
  MovimientoInventario,
  Venta,
  Cliente,
  Sede,
} from './types';
import { normalizarCedula } from './pos';
export const CATEGORIAS = [
  'Lácteos',
  'Panadería',
  'Bebidas',
  'Despensa',
  'Frutas y verduras',
  'Carnes',
  'Limpieza',
  'Cuidado personal',
];
/** Prefijo del código de producto según la categoría; las categorías sin entrada usan «O» (Otros). */
export const PREFIJOS_CATEGORIA: Record<string, string> = {
  Lácteos: 'L',
  Panadería: 'P',
  Bebidas: 'B',
  Despensa: 'A',
  'Frutas y verduras': 'F',
  Carnes: 'R',
  Limpieza: 'M',
  'Cuidado personal': 'C',
};
export const prefijoCategoria = (categoria: string) =>
  PREFIJOS_CATEGORIA[categoria] ?? 'O';

/** Siguiente código correlativo de la categoría: busca el número más alto con ese prefijo (L-001 → L-002). */
export function siguienteCodigo(
  productos: Pick<Producto, 'codigo'>[],
  categoria: string,
): string {
  const prefijo = prefijoCategoria(categoria);
  const re = new RegExp(`^${prefijo}-(\\d+)$`);
  const max = productos.reduce(
    (m, p) => Math.max(m, Number(re.exec(p.codigo)?.[1] ?? 0)),
    0,
  );
  return `${prefijo}-${String(max + 1).padStart(3, '0')}`;
}

export const UNIDADES = ['unidad', 'kg', 'litro', 'paquete', 'caja', 'botella'];

export const claveDia = (d: Date = new Date()) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Caracas',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
const findEx = (s: StoreState, sedeId: string, codigo: string) =>
  s.existencias.find((e) => e.sedeId === sedeId && e.productoCodigo === codigo);
export const getSede = (s: StoreState, id: string) =>
  s.sedes.find((x) => x.id === id);
export const getProducto = (s: StoreState, codigo: string) =>
  s.productos.find((p) => p.codigo === codigo);
export const getExistencia = (s: StoreState, sedeId: string, codigo: string) =>
  findEx(s, sedeId, codigo);

/** Sedes activas: el administrador supervisa todas; los demás operan en una. */
export function sedesDeUsuario(s: StoreState, user: User | null): Sede[] {
  if (!user?.activo) return [];
  return s.sedes.filter(
    (x) => x.activa && (user.role === 'admin' || x.id === user.sedeId),
  );
}
export const sedesHabilitadas = (s: StoreState, codigo: string) =>
  s.existencias
    .filter((e) => e.productoCodigo === codigo && e.habilitado)
    .map((e) => e.sedeId);

export function motivoNoEliminable(
  d: StoreState,
  sedeId: string,
): string | null {
  const sede = d.sedes.find((s) => s.id === sedeId);
  if (sede?.ventasRegistradas) return 'Tiene ventas registradas.';
  if (sede?.movimientosRegistrados) return 'Tiene movimientos de inventario.';
  if (d.ventas.some((v) => v.sedeId === sedeId))
    return 'Tiene ventas registradas.';
  if (d.movimientos.some((m) => m.sedeId === sedeId))
    return 'Tiene movimientos de inventario.';
  if (d.existencias.some((e) => e.sedeId === sedeId && e.cantidad > 0))
    return 'Tiene existencias en stock.';
  if (d.usuarios.some((u) => u.sedeId === sedeId))
    return 'Tiene usuarios asignados.';
  return null;
}

export function tasaDelDia(
  s: Pick<StoreState, 'tasas'>,
  clave: string = claveDia(),
): number {
  const exacta = s.tasas[clave];
  if (exacta) return exacta;
  const claves = Object.keys(s.tasas).sort();
  const previa = [...claves].reverse().find((k) => k < clave);
  return s.tasas[previa ?? ''] ?? 0;
}
export const tasaHoy = (s: Pick<StoreState, 'tasas'>) =>
  tasaDelDia(s, claveDia());
/** Tasa con la que se cobró la venta (o la de su día, en datos antiguos). */
export const tasaDeVenta = (
  s: Pick<StoreState, 'tasas'>,
  v: Pick<Venta, 'tasa' | 'fecha'>,
) => v.tasa ?? tasaDelDia(s, claveDia(new Date(v.fecha)));

/** Solo se puede fijar la tasa de HOY; la de los días anteriores queda cerrada. */
export function estadoStock(
  e: Pick<Existencia, 'cantidad' | 'stockMinimo'>,
): EstadoStock {
  if (e.cantidad <= 0) return 'agotado';
  return e.cantidad < e.stockMinimo ? 'bajo' : 'ok';
}
export const faltan = (e: Pick<Existencia, 'cantidad' | 'stockMinimo'>) =>
  Math.max(0, e.stockMinimo - e.cantidad);

/** Existencias de una sede unidas a su producto (solo productos activos y habilitados). */
export function getStock(s: StoreState, sedeId: string): FilaStock[] {
  const out: FilaStock[] = [];
  const productos = new Map(s.productos.map((p) => [p.codigo, p]));
  for (const e of s.existencias) {
    if (e.sedeId !== sedeId || !e.habilitado) continue;
    const producto = productos.get(e.productoCodigo);
    if (!producto?.activo) continue;
    out.push({ ...e, producto, estado: estadoStock(e), faltan: faltan(e) });
  }
  return out;
}
export function getMovimientos(
  s: StoreState,
  opts: { sedeId?: string; limit?: number } = {},
): MovimientoInventario[] {
  return s.movimientos
    .filter((m) => !opts.sedeId || m.sedeId === opts.sedeId)
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id.localeCompare(a.id))
    .slice(0, opts.limit ?? 50);
}
export const getHistorialPrecios = (s: StoreState, limit = 20) =>
  [...s.historialPrecios]
    .sort((a, b) => b.fecha.localeCompare(a.fecha))
    .slice(0, limit);

/* ---------- Clientes de caja ---------- */
export function buscarCliente(
  s: StoreState,
  cedula: string,
): Cliente | undefined {
  const key = normalizarCedula(cedula);
  return s.clientes.find((c) => c.cedula === key);
}
