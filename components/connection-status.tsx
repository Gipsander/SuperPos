'use client';
import { useEffect } from 'react';
import { refreshStore, useConnection } from '@/lib/store';
export function ConnectionStatus() {
  const status = useConnection();
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible')
        void refreshStore().catch(() => {});
    };
    const interval = setInterval(refresh, 30000);
    window.addEventListener('focus', refresh);
    window.addEventListener('online', refresh);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', refresh);
      window.removeEventListener('online', refresh);
    };
  }, []);
  return (
    <div className="flex flex-wrap items-center justify-end gap-3 border-b border-line bg-white px-5 py-2 text-sm print:hidden">
      <span
        role={status.error ? 'alert' : 'status'}
        className={status.error ? 'text-danger' : 'text-muted'}
      >
        {status.error ||
          (status.busy
            ? 'Guardando en el servidor…'
            : status.refreshing
              ? 'Actualizando datos…'
              : 'Datos compartidos · actualización cada 30 s')}
      </span>
      <button
        type="button"
        disabled={status.busy || status.refreshing}
        className="font-semibold text-brand disabled:opacity-50"
        onClick={() => void refreshStore().catch(() => {})}
      >
        Actualizar datos
      </button>
    </div>
  );
}
