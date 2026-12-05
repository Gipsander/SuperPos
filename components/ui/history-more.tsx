'use client';
import { Button } from './button';
export function HistoryMore({
  page,
}: {
  page: {
    next: string | null;
    loading: boolean;
    error: string;
    more: () => unknown;
    retry: () => unknown;
  };
}) {
  return (
    <div className="mt-3 flex flex-wrap items-center gap-3">
      <span
        role={page.error ? 'alert' : 'status'}
        className={page.error ? 'text-danger' : 'text-muted'}
      >
        {page.error || (page.loading ? 'Cargando historial…' : '')}
      </span>
      {page.error ? (
        <Button onClick={() => void page.retry()} disabled={page.loading}>
          Reintentar
        </Button>
      ) : (
        page.next && (
          <Button onClick={() => void page.more()} disabled={page.loading}>
            Cargar más
          </Button>
        )
      )}
    </div>
  );
}
