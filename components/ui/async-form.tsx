'use client';
import { useRef, useState } from 'react';
export function AsyncForm({
  onSubmit,
  children,
  ...props
}: Omit<React.ComponentProps<'form'>, 'onSubmit'> & {
  onSubmit?: (e: React.FormEvent<HTMLFormElement>) => void | Promise<void>;
}) {
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return (
    <form
      {...props}
      aria-busy={busy}
      onSubmit={async (e) => {
        e.preventDefault();
        if (lock.current) return;
        lock.current = true;
        setBusy(true);
        setError('');
        try {
          await onSubmit?.(e);
        } catch (err) {
          setError(
            err instanceof Error
              ? err.message
              : 'No se pudo completar la operación.',
          );
        } finally {
          lock.current = false;
          setBusy(false);
        }
      }}
    >
      <fieldset disabled={busy} className="contents">
        {children}
      </fieldset>
      {busy && (
        <p role="status" className="text-sm text-muted">
          Guardando… espera la confirmación.
        </p>
      )}
      {error && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}
    </form>
  );
}
