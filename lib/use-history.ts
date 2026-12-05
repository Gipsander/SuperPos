'use client';
import { useEffect, useRef, useState } from 'react';
import { loadHistory, useStore, type HistoryKind } from './store';
export function useHistory<T>(kind: HistoryKind, sedeId?: string) {
  const snapshot = useStore();
  const version = useRef(0);
  const lock = useRef(false);
  const [items, setItems] = useState<T[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  async function read(cursor: string | null, replace = false) {
    if (lock.current && !replace) return;
    const seq = replace ? ++version.current : version.current;
    lock.current = true;
    setLoading(true);
    setError('');
    try {
      const data = await loadHistory<T>(kind, cursor, sedeId);
      if (seq === version.current) {
        setItems((old) => (replace ? data.items : [...old, ...data.items]));
        setNext(data.next);
      }
    } catch (e) {
      if (seq === version.current)
        setError(
          e instanceof Error ? e.message : 'No se pudo cargar el historial.',
        );
    } finally {
      if (seq === version.current) {
        lock.current = false;
        setLoading(false);
      }
    }
  }
  useEffect(() => {
    setItems([]);
    setNext(null);
    void read(null, true);
    return () => {
      version.current++;
      lock.current = false;
    };
  }, [kind, sedeId, snapshot]); // eslint-disable-line react-hooks/exhaustive-deps
  return {
    items,
    next,
    loading,
    error,
    more: () => read(next),
    retry: () => read(null, true),
  };
}
