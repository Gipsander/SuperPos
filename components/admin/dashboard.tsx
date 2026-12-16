'use client';
import { useEffect, useState } from 'react';
import { CircleDollarSign, PackageX, Receipt, Trophy } from 'lucide-react';
import { request } from '@/lib/http';
import {
  claveDia,
  getStock,
  setExchangeRate,
  tasaHoy,
  useStore,
} from '@/lib/store';
import type { User, Venta } from '@/lib/types';
import { money, bs, num, fechaHora } from '@/lib/format';
import { Input, Select, ErrorBox } from '@/components/ui/form';
import { Button } from '@/components/ui/button';
import { AsyncForm } from '@/components/ui/async-form';
import {
  Box,
  PageHeading,
  StatCard,
  TableWrap,
  thCls,
  tdCls,
  EmptyState,
} from '@/components/ui/layout';
import { BarChart, LineChart } from './charts';
import { ReceiptModal } from '@/components/pos/receipt-modal';
import { useHistory } from '@/lib/use-history';
import { HistoryMore } from '@/components/ui/history-more';

interface Report {
  resumen: { ventas: string; usd: string; bs: string };
  serie: { etiqueta: string; usd: string; bs: string; unidades: string }[];
  cajeros: {
    id: string;
    nombre: string;
    ventas: string;
    usd: string;
    bs: string;
  }[];
  sedes: { sede_id: string; usd: string; bs: string }[];
  productos: {
    codigo: string;
    nombre: string;
    cantidad: string;
    usd: string;
  }[];
  productosPorUnidades: Report['productos'];
  ultimas: Venta[];
}
export function Dashboard({ user }: { user: User }) {
  const state = useStore();
  const [sede, setSede] = useState('');
  const [modo, setModo] = useState('semana');
  const [porUnidades, setPorUnidades] = useState(true);
  const [fecha, setFecha] = useState(claveDia());
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [loading, setLoading] = useState(false);
  const [tasa, setTasa] = useState(String(tasaHoy(state) || ''));
  const currentRate = tasaHoy(state);
  const [tasaError, setTasaError] = useState('');
  const [receipt, setReceipt] = useState<Venta | null>(null);
  const sales = useHistory<Venta>('ventas', sede || undefined);
  useEffect(() => {
    setTasa(String(currentRate || ''));
  }, [currentRate]);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setReport(null);
    const q = new URLSearchParams({ fecha, modo });
    if (sede) q.set('sede_id', sede);
    request<Report>('/panel?' + q)
      .then((r) => {
        if (active) setReport(r);
      })
      .catch((e) => {
        if (active) setError(e.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fecha, modo, sede, state, retry]);
  const faltantes = state.sedes
    .filter((s) => (!sede || s.id === sede) && s.activa)
    .flatMap((s) =>
      getStock(state, s.id)
        .filter((r) => r.estado !== 'ok')
        .map((r) => ({ ...r, sede: s.nombre })),
    );
  const series = report?.serie ?? [];
  const labels =
    modo === 'dia'
      ? Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'))
      : Array.from({ length: 7 }, (_, i) =>
          new Date(Date.parse(fecha + 'T12:00:00Z') - (6 - i) * 86400000)
            .toISOString()
            .slice(0, 10),
        );
  const points = (key: 'usd' | 'unidades') =>
    labels.map((label) => ({
      label: modo === 'dia' ? label + 'h' : label.slice(5),
      value: Number(series.find((s) => s.etiqueta === label)?.[key] ?? 0),
    }));
  return (
    <section className="mx-auto w-full max-w-[1180px]">
      <PageHeading
        eyebrow="Administración"
        title="Panel y reportes"
        description="Totales calculados en el servidor. Día comercial: Venezuela (America/Caracas)."
      />
      <AsyncForm
        className="mb-4 flex flex-wrap items-end gap-3"
        onSubmit={async () => {
          const r = await setExchangeRate(user, Number(tasa));
          setTasaError(r.ok ? '' : r.error);
        }}
      >
        <label className="flex flex-col gap-1">
          Tasa de hoy (Bs. / USD)
          <Input
            aria-label="Tasa de hoy"
            type="number"
            min="0.01"
            max="10000000"
            step="0.01"
            value={tasa}
            onChange={(e) => setTasa(e.target.value)}
            required
          />
        </label>
        <Button type="submit" variant="primary">
          Guardar tasa
        </Button>
        <ErrorBox message={tasaError} />
      </AsyncForm>
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <label>
          Periodo
          <Select value={modo} onChange={(e) => setModo(e.target.value)}>
            <option value="dia">Por día</option>
            <option value="semana">7 días hasta la fecha elegida</option>
          </Select>
        </label>
        <label>
          Fecha
          <Input
            type="date"
            value={fecha}
            max={claveDia()}
            onChange={(e) => setFecha(e.target.value || claveDia())}
          />
        </label>
        <label>
          Sede
          <Select value={sede} onChange={(e) => setSede(e.target.value)}>
            <option value="">Todas las sedes</option>
            {state.sedes.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nombre}
              </option>
            ))}
          </Select>
        </label>
      </div>
      {loading && <p role="status">Calculando reportes…</p>}
      {error && (
        <>
          <ErrorBox message={error} />
          <Button onClick={() => setRetry((n) => n + 1)}>
            Reintentar reporte
          </Button>
        </>
      )}
      {report && (
        <>
          <div className="mb-5 grid gap-3 sm:grid-cols-3">
            <StatCard
              icon={CircleDollarSign}
              label="Ingresos del periodo"
              value={money(Number(report.resumen.usd))}
              note={bs(Number(report.resumen.bs), 1)}
              tone="brand"
            />
            <StatCard
              icon={Receipt}
              label="Ventas del periodo"
              value={num(Number(report.resumen.ventas))}
              note={`Ticket promedio: ${money(Number(report.resumen.ventas) ? Number(report.resumen.usd) / Number(report.resumen.ventas) : 0)}`}
            />
            <StatCard
              icon={PackageX}
              label="Productos por reponer"
              value={faltantes.length}
              note="Existencias actuales de sedes activas"
            />
          </div>
          <div className="mb-5 grid gap-4 lg:grid-cols-2">
            <Box title="Ingresos del periodo">
              <BarChart
                data={points('usd')}
                format={money}
                ariaLabel="Ingresos por hora o día"
              />
            </Box>
            <Box title="Cantidad vendida">
              <LineChart
                data={points('unidades')}
                format={num}
                ariaLabel="Cantidades por hora o día"
              />
            </Box>
            <Box title="Ingresos por sede">
              <BarChart
                horizontal
                data={report.sedes.map((s) => ({
                  label:
                    state.sedes.find((x) => x.id === s.sede_id)?.nombre ??
                    s.sede_id,
                  value: Number(s.usd),
                }))}
                format={money}
                ariaLabel="Ingresos por sede del periodo"
              />
            </Box>
            <Box title="Productos más vendidos">
              <label className="mb-4 flex items-center gap-3 text-sm">
                <span className="shrink-0">Ordenar por</span>
                <Select
                  value={porUnidades ? 'unidades' : 'ingresos'}
                  onChange={(e) => setPorUnidades(e.target.value === 'unidades')}
                >
                  <option value="unidades">Unidades vendidas</option>
                  <option value="ingresos">Ingresos (USD)</option>
                </Select>
              </label>
              <BarChart
                horizontal
                data={(porUnidades ? report.productosPorUnidades : report.productos.slice(0, 8))
                  .map((p) => ({ label: p.nombre, value: Number(porUnidades ? p.cantidad : p.usd) }))}
                format={porUnidades ? num : money}
                ariaLabel={porUnidades ? 'Productos por unidades vendidas' : 'Productos por ingresos'}
              />
            </Box>
          </div>
          <Box
            title="Rendimiento de cajeros del periodo"
            icon={Trophy}
            className="mb-5"
          >
            {report.cajeros.length ? (
              <>
                <p className="rounded-xl bg-brand-soft p-3 font-semibold">
                  {modo === 'semana'
                    ? 'Cajero destacado de estos 7 días'
                    : 'Cajero destacado del día'}
                  : {report.cajeros[0].nombre}
                </p>
                <TableWrap caption="Ranking de cajeros">
                  <thead>
                    <tr>
                      {['Cajero', 'Ventas', 'USD', 'Bolívares'].map((h) => (
                        <th key={h} className={thCls}>
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {report.cajeros.map((c) => (
                      <tr key={c.id}>
                        <td className={tdCls}>{c.nombre}</td>
                        <td className={tdCls}>{c.ventas}</td>
                        <td className={tdCls}>{money(Number(c.usd))}</td>
                        <td className={tdCls}>{bs(Number(c.bs), 1)}</td>
                      </tr>
                    ))}
                  </tbody>
                </TableWrap>
              </>
            ) : (
              <EmptyState title="Sin ventas en el periodo">
                Las ventas confirmadas aparecerán aquí.
              </EmptyState>
            )}
          </Box>
        </>
      )}
      <Box title="Productos por reponer" className="mb-5">
        <TableWrap caption="Faltantes actuales">
          <thead>
            <tr>
              {['Sede', 'Producto', 'Existencias', 'Faltan'].map((h) => (
                <th key={h} className={thCls}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {faltantes.map((r) => (
              <tr key={r.sedeId + r.productoCodigo}>
                <td className={tdCls}>{r.sede}</td>
                <td className={tdCls}>{r.producto.nombre}</td>
                <td className={tdCls}>{num(r.cantidad)}</td>
                <td className={tdCls}>{num(r.faltan)}</td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
        {!faltantes.length && <p>Sin faltantes.</p>}
      </Box>
      <Box title="Historial de ventas · todas las fechas">
        <p className="text-sm text-muted">
          Filtrado por sede. Usa el periodo superior para los totales y las
          gráficas.
        </p>
        <TableWrap caption="Historial de ventas">
          <thead>
            <tr>
              {['Venta', 'Fecha', 'Sede', 'Total', 'Recibo'].map((h) => (
                <th key={h} className={thCls}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sales.items.map((v) => (
              <tr key={v.id}>
                <td className={tdCls}>{v.id}</td>
                <td className={tdCls}>{fechaHora(v.fecha)}</td>
                <td className={tdCls}>
                  {state.sedes.find((s) => s.id === v.sedeId)?.nombre}
                </td>
                <td className={tdCls}>
                  {money(v.total)} · {bs(v.total, v.tasa ?? 0)}
                </td>
                <td className={tdCls}>
                  <Button small onClick={() => setReceipt(v)}>
                    Ver recibo
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
        <HistoryMore page={sales} />
      </Box>
      {receipt && (
        <ReceiptModal venta={receipt} onClose={() => setReceipt(null)} />
      )}
    </section>
  );
}
