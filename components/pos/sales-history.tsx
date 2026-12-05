'use client';
import { useState } from 'react';
import type { Venta } from '@/lib/types';
import { useHistory } from '@/lib/use-history';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { HistoryMore } from '@/components/ui/history-more';
import { fechaHora, money } from '@/lib/format';
import { ReceiptModal } from './receipt-modal';
function History({ onClose }: { onClose: () => void }) {
  const page = useHistory<Venta>('ventas');
  const [selected, setSelected] = useState<Venta | null>(null);
  if (selected)
    return <ReceiptModal venta={selected} onClose={() => setSelected(null)} />;
  return (
    <Modal wide title="Ventas registradas de mi sede" onClose={onClose}>
      <p>
        Consulta aquí el resultado de un cobro antes de iniciar otra venta si
        perdiste la conexión o recargaste la página.
      </p>
      <ul className="max-h-[55vh] overflow-auto">
        {page.items.map((v) => (
          <li
            key={v.id}
            className="flex flex-wrap items-center justify-between gap-2 border-b border-line py-3"
          >
            <span>
              <strong>
                {v.id} · {money(v.total)}
              </strong>
              <br />
              {fechaHora(v.fecha)} · {v.cliente?.nombres} {v.cliente?.apellidos}
            </span>
            <Button small onClick={() => setSelected(v)}>
              Ver recibo
            </Button>
          </li>
        ))}
      </ul>
      <HistoryMore page={page} />
    </Modal>
  );
}
export function SalesHistoryButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Ventas de mi sede</Button>
      {open && <History onClose={() => setOpen(false)} />}
    </>
  );
}
