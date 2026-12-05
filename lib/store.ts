'use client';
import { useSyncExternalStore } from 'react';
import type {
  StoreState,
  User,
  Rol,
  Result,
  Sede,
  Cliente,
  MetodoPago,
  Venta,
} from './types';
import { request, ApiError, sessionVersion, hasSession } from './http';
import { siguienteCodigo, claveDia, tasaHoy, getExistencia } from './selectors';
export * from './selectors';
export interface DatosUsuario {
  username: string;
  name: string;
  role: Rol;
  sedeId: string;
  activo: boolean;
  password: string;
}
export type DatosSede = Omit<Sede, 'id'>;
export interface NuevoProducto {
  codigo?: string;
  nombre: string;
  categoria: string;
  unidadMedida: string;
  precioGlobal: number | string;
  activo?: boolean;
  codigoBarras?: string;
  sedes?: string[];
}
export interface LineaVenta {
  codigo: string;
  cantidad: number;
}
export type HistoryKind = 'movimientos' | 'precios' | 'ventas';
export interface RemoteState extends StoreState {
  cursors: Record<HistoryKind, string | null>;
}
const empty: RemoteState = {
  tasas: {},
  clientes: [],
  usuarios: [],
  sedes: [],
  productos: [],
  existencias: [],
  movimientos: [],
  historialPrecios: [],
  ventas: [],
  seq: 0,
  cursors: { movimientos: null, precios: null, ventas: null },
};
let state = empty;
let status = { busy: false, refreshing: false, error: '' };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((f) => f());
export const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};
export const getState = () => state;
export const useStore = () =>
  useSyncExternalStore(subscribe, getState, () => empty);
const initialStatus = status;
export const useConnection = () =>
  useSyncExternalStore(
    subscribe,
    () => status,
    () => initialStatus,
  );
let refreshTask: Promise<void> | null = null;
let revision = 0;
export function clearStore() {
  revision++;
  state = empty;
  status = { busy: false, refreshing: false, error: '' };
  refreshTask = null;
  pendingSale = null;
  emit();
}
export async function refreshStore(): Promise<void> {
  if (refreshTask) return refreshTask;
  const session = sessionVersion();
  const version = ++revision;
  status = { ...status, refreshing: true };
  emit();
  const task = (async () => {
    try {
      const data = await request<RemoteState>('/estado');
      if (session === sessionVersion() && version === revision) {
        state = data;
        status = { ...status, error: '' };
        emit();
      }
    } catch (e) {
      if (session === sessionVersion()) {
        status = {
          ...status,
          error:
            e instanceof Error ? e.message : 'No se pudieron cargar los datos.',
        };
        emit();
      }
      throw e;
    } finally {
      if (session === sessionVersion() && version === revision) {
        status = { ...status, refreshing: false };
        refreshTask = null;
        emit();
      }
    }
  })();
  refreshTask = task;
  return task;
}
async function write<T extends object, D = never>(
  path: string,
  method: string,
  body: unknown,
  map: (data: D) => T,
): Promise<Result<T>> {
  if (status.busy)
    return { ok: false, error: 'Espera a que termine la operación en curso.' };
  if (!hasSession())
    return { ok: false, error: 'Inicia sesión para continuar.' };
  const session = sessionVersion();
  status = { ...status, busy: true, error: '' };
  emit();
  try {
    const data = await request<D>(path, method, body);
    const mapped = map(data);
    // Un fallo al refrescar no convierte una escritura ya confirmada en un fallo.
    try {
      if (refreshTask) await refreshTask.catch(() => {});
      if (session === sessionVersion()) await refreshStore();
    } catch {}
    return { ok: true, ...mapped };
  } catch (e) {
    if (
      path === '/ventas' &&
      e instanceof ApiError &&
      e.status >= 400 &&
      e.status < 500
    )
      pendingSale = null;
    if (e instanceof ApiError && e.status === 409)
      await refreshStore().catch(() => {});
    return {
      ok: false,
      error: e instanceof Error ? e.message : 'No se pudo guardar.',
    };
  } finally {
    if (session === sessionVersion()) {
      status = { ...status, busy: false };
      emit();
    }
  }
}
const simple = (path: string, method: string, body?: unknown) =>
  write(path, method, body, () => ({}));
const enc = encodeURIComponent;
export const guardarUsuario = (
  _actor: User,
  input: DatosUsuario,
  current?: string,
) =>
  simple(
    '/usuarios' + (current ? '/' + enc(current) : ''),
    current ? 'PATCH' : 'POST',
    {
      username: input.username,
      name: input.name,
      role: input.role,
      sede_id: input.sedeId,
      activo: input.activo,
      ...(input.password ? { password: input.password } : {}),
    },
  );
export const eliminarUsuario = (_actor: User, name: string) =>
  simple('/usuarios/' + enc(name), 'DELETE');
export const guardarSede = (_actor: User, input: DatosSede, id?: string) =>
  write(
    '/sedes' + (id ? '/' + enc(id) : ''),
    id ? 'PATCH' : 'POST',
    input,
    (v: { id: string }) => ({ id: v.id }),
  );
export const setSedeActiva = (_actor: User, id: string, activa: boolean) =>
  simple('/sedes/' + enc(id), 'PATCH', { activa });
export const eliminarSede = (_actor: User, id: string) =>
  simple('/sedes/' + enc(id), 'DELETE');
export const setExchangeRate = (_actor: User, tasa: number) =>
  simple('/tasas/' + claveDia(), 'PUT', { tasa });
const customerBody = (c: Cliente) => ({
  cedula: c.cedula,
  nombres: c.nombres,
  apellidos: c.apellidos,
  telefono: c.telefono.replace(/[\s()-]/g, ''),
  direccion: c.direccion,
  telefono_conocido: c.telefonoConocido?.replace(/[\s()-]/g, ''),
});
const customerView = (c: Cliente & { telefono_conocido?: string }) => ({
  ...c,
  telefonoConocido: c.telefono_conocido ?? '',
});
export const registrarCliente = (_actor: User, input: Cliente) =>
  write('/clientes', 'POST', customerBody(input), (v: Cliente) => ({
    cliente: customerView(v),
  }));
export const actualizarCliente = (
  _actor: User,
  cedula: string,
  input: Cliente,
) =>
  write(
    '/clientes/' + enc(cedula),
    'PATCH',
    customerBody(input),
    (v: Cliente) => ({ cliente: customerView(v) }),
  );
export const crearProducto = (p: NuevoProducto) =>
  write(
    '/productos',
    'POST',
    {
      codigo: p.codigo || siguienteCodigo(state.productos, p.categoria),
      codigo_barras: p.codigoBarras,
      nombre: p.nombre,
      categoria: p.categoria,
      unidad_medida: p.unidadMedida,
      precio_global: p.precioGlobal === '' ? null : Number(p.precioGlobal),
      activo: p.activo ?? true,
      sedes: p.sedes,
    },
    (v: { codigo: string }) => ({ codigo: v.codigo }),
  );
export const actualizarProducto = (
  codigo: string,
  p: Omit<NuevoProducto, 'precioGlobal'>,
) =>
  simple('/productos/' + enc(codigo), 'PATCH', {
    codigo_barras: p.codigoBarras,
    nombre: p.nombre,
    categoria: p.categoria,
    unidad_medida: p.unidadMedida,
    activo: p.activo,
    sedes: p.sedes,
  });
export const setActivo = (codigo: string, activo: boolean) =>
  simple('/productos/' + enc(codigo), 'PATCH', { activo });
export const habilitarEnSede = (
  sedeId: string,
  codigo: string,
  habilitado: boolean,
) =>
  simple('/inventario/habilitar', 'POST', {
    sede_id: sedeId,
    producto_codigo: codigo,
    habilitado,
  });
export const habilitarProductosEnSede = (
  _actor: User,
  sedeId: string,
  codigos: string[],
  habilitado: boolean,
) =>
  simple('/inventario/habilitar-lote', 'POST', {
    sede_id: sedeId,
    productos: codigos,
    habilitado,
    confirmar_stock: true,
  });
export const setPrecioGlobal = (
  codigo: string,
  precio: number | string,
  _usuario?: string,
) => {
  const anterior =
    state.productos.find((p) => p.codigo === codigo)?.precioGlobal ?? 0;
  return write(
    '/productos/' + enc(codigo) + '/precio',
    'POST',
    { precio: precio === '' ? null : Number(precio) },
    (v: { precio: number }) => ({ anterior, nuevo: Number(v.precio) }),
  );
};
export const registrarEntrada = (
  sedeId: string,
  codigo: string,
  cantidad: number | string,
  motivo: string,
) => {
  const anterior = getExistencia(state, sedeId, codigo)?.cantidad ?? 0;
  return write(
    '/inventario/entrada',
    'POST',
    {
      sede_id: sedeId,
      producto_codigo: codigo,
      cantidad: cantidad === '' ? null : Number(cantidad),
      motivo,
    },
    (v: { cantidad: string }) => ({ anterior, nueva: Number(v.cantidad) }),
  );
};
export const setStockMinimo = (
  sedeId: string,
  codigo: string,
  minimo: number | string,
) =>
  simple('/inventario/minimo', 'POST', {
    sede_id: sedeId,
    producto_codigo: codigo,
    stock_minimo: minimo === '' ? null : Number(minimo),
  });
type RawSale = {
  id: string;
  sede_id: string;
  fecha: string;
  total: string;
  metodo: MetodoPago;
  cajero_nombre: string;
  tasa: string;
  recibido: string | null;
  cliente_copia: Cliente;
  items: {
    producto_codigo: string;
    nombre: string;
    unidad_medida: string;
    cantidad: string;
    precio: string;
  }[];
};
export const saleView = (v: RawSale): Venta => ({
  id: v.id,
  sedeId: v.sede_id,
  fecha: v.fecha,
  total: Number(v.total),
  metodo: v.metodo,
  cajero: v.cajero_nombre,
  tasa: Number(v.tasa),
  recibido: v.recibido === null ? undefined : Number(v.recibido),
  cliente: customerView(v.cliente_copia),
  items: v.items.map((i) => ({
    codigo: i.producto_codigo,
    nombre: i.nombre,
    unidadMedida: i.unidad_medida,
    cantidad: Number(i.cantidad),
    precio: Number(i.precio),
  })),
});
let pendingSale: { signature: string; body: object } | null = null;
export const hasUnconfirmedSale = () => pendingSale !== null;
export async function registrarVenta(
  sedeId: string,
  lineas: LineaVenta[],
  metodo: MetodoPago,
  _cajero: string,
  recibido?: number,
  cedulaCliente?: string,
): Promise<Result<{ venta: Venta }>> {
  const signature = JSON.stringify({
    sedeId,
    lineas,
    metodo,
    recibido,
    cedulaCliente,
  });
  if (pendingSale && pendingSale.signature !== signature)
    return {
      ok: false,
      error:
        'Hay un cobro sin confirmar. Reintenta exactamente el cobro anterior antes de modificar la venta.',
    };
  if (!pendingSale) {
    const total =
      lineas.reduce(
        (sum, l) =>
          sum +
          Math.round(
            (state.productos.find((p) => p.codigo === l.codigo)?.precioGlobal ??
              0) *
              l.cantidad *
              100,
          ),
        0,
      ) / 100;
    pendingSale = {
      signature,
      body: {
        sede_id: sedeId,
        cliente_cedula: cedulaCliente,
        metodo,
        recibido,
        items: lineas,
        total_esperado: total,
        tasa_esperada: tasaHoy(state),
        solicitud_id: crypto.randomUUID(),
      },
    };
  }
  const result = await write(
    '/ventas',
    'POST',
    pendingSale.body,
    (v: RawSale) => ({ venta: saleView(v) }),
  );
  if (result.ok) pendingSale = null;
  return result;
}
export async function loadHistory<T>(
  kind: HistoryKind,
  cursor: string | null,
  sedeId?: string,
) {
  const q = new URLSearchParams();
  if (cursor) q.set('cursor', cursor);
  if (sedeId) q.set('sede_id', sedeId);
  return request<{ items: T[]; next: string | null }>(
    '/historial/' + kind + '?' + q,
  );
}
