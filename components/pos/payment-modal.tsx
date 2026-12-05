'use client';
import {AsyncForm} from '@/components/ui/async-form';
import {hasUnconfirmedSale} from '@/lib/store';
import { useState } from 'react';
import type { Cliente, MetodoPago } from '@/lib/types';
import { bs, money } from '@/lib/format';
import { useTasa } from '@/components/ui/money';
import { Button } from '@/components/ui/button';
import { ErrorBox, Field, Input } from '@/components/ui/form';
import { Modal } from '@/components/ui/modal';
import { PaymentMethodSelector } from './payment-method-selector';

/** Cobro: elige el método y, en efectivo, calcula el cambio. `onConfirm` devuelve un mensaje si algo falla. */
export function PaymentModal({ total, cliente, onClose, onConfirm }: {
  total: number; cliente: Cliente; onClose: () => void; onConfirm: (metodo: MetodoPago, recibido?: number) => Promise<string | null>;
}) {
  const tasa = useTasa();
  const [metodo, setMetodo] = useState<MetodoPago>('efectivo');
  const [recibido, setRecibido] = useState('');
  const [error, setError] = useState('');
  const [uncertain,setUncertain]=useState(false);
  const monto = Number(recibido);
  const cambio = recibido !== '' && monto >= total ? monto - total : 0;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (metodo === 'efectivo' && (recibido === '' || !Number.isFinite(monto) || monto < total)) {
      setError(`El efectivo recibido debe cubrir ${money(total)} (${bs(total, tasa)}).`);
      return;
    }
    const fallo = await onConfirm(metodo, metodo === 'efectivo' ? monto : undefined);
    setUncertain(hasUnconfirmedSale());
    if (fallo) setError(fallo);
  }

  return (
    <Modal title="Cobrar venta" onClose={()=>{if(!uncertain)onClose();}}>
      <AsyncForm onSubmit={submit} noValidate className="flex flex-col gap-3.5">
        <div className="flex items-baseline justify-between rounded-xl bg-soft px-4 py-3">
          <span className="text-muted">Total a cobrar</span>
          <span className="text-right"><strong className="block text-[28px] leading-tight tracking-tight text-strong tabular-nums">{money(total)}</strong><strong className="block text-lg text-brand-dark tabular-nums">{bs(total, tasa)}</strong></span>
        </div>
        <p className="m-0 text-sm text-muted">Cliente: <strong>{cliente.nombres} {cliente.apellidos}</strong> · {cliente.cedula}</p>
        <fieldset disabled={uncertain}><PaymentMethodSelector value={metodo} onChange={(m) => { setMetodo(m); setError(''); }} /></fieldset>
        {metodo === 'efectivo' && (
          <Field label="Efectivo recibido (USD)" hint={recibido !== '' && monto >= total ? `Vuelto a entregar: ${money(cambio)} · ${bs(cambio, tasa)}` : 'Ingresa el monto entregado por el cliente.'}>
            {(id, desc) => (
              <div className="flex flex-wrap gap-2">
                <Input disabled={uncertain} id={id} aria-describedby={desc} type="number" min={0} step={0.01} inputMode="decimal" className="min-w-0 flex-1 basis-[140px]" value={recibido}
                  aria-invalid={!!error} onChange={(e) => { setRecibido(e.target.value); setError(''); }} />
                <Button disabled={uncertain} onClick={() => { setRecibido(total.toFixed(2)); setError(''); }}>Monto exacto</Button>
              </div>
            )}
          </Field>
        )}
        <ErrorBox message={error} />
        {uncertain&&<p role="alert">No cierres ni recargues esta página. Reintenta el mismo cobro: el servidor recuperará la venta si ya se guardó, sin duplicarla.</p>}
        <div className="mt-1.5 flex flex-wrap justify-end gap-2.5">
          <Button disabled={uncertain} onClick={onClose}>Cancelar</Button>
          <Button type="submit" variant="primary">{uncertain?'Reintentar el mismo cobro':'Confirmar cobro'}</Button>
        </div>
      </AsyncForm>
    </Modal>
  );
}
