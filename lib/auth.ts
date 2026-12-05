'use client';
import { useSyncExternalStore } from 'react';
import type { User } from './types';
import { request, setToken, onExpired } from './http';
import { clearStore, refreshStore, getState } from './store';
let current: User | null = null;
let message = '';
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((f) => f());
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};
function reset() {
  current = null;
  clearStore();
  if (typeof window !== 'undefined' && window.location?.hash)
    window.history.replaceState(
      null,
      '',
      window.location.pathname + window.location.search,
    );
  emit();
}
onExpired(() => {
  message = 'Tu sesión venció o fue revocada. Inicia sesión nuevamente.';
  reset();
});
export async function login(username: string, password: string): Promise<void> {
  setToken(null);
  reset();
  message = '';
  const data = await request<{ token: string; user: { username: string } }>(
    '/auth/login',
    'POST',
    { username, password },
  );
  setToken(data.token);
  try {
    await refreshStore();
    current =
      getState().usuarios.find((u) => u.username === data.user.username) ??
      null;
    if (!current) throw Error('No se pudo cargar el usuario.');
    emit();
  } catch (e) {
    setToken(null);
    reset();
    throw e;
  }
}
export async function logout(): Promise<void> {
  try {
    await request('/auth/logout', 'POST');
    message = '';
  } catch {
    message =
      'Sesión cerrada en este navegador. No se pudo confirmar la revocación en el servidor.';
  } finally {
    setToken(null);
    reset();
  }
}
export const useUser = () =>
  useSyncExternalStore(
    subscribe,
    () => current,
    () => null,
  );
export const useSessionMessage = () =>
  useSyncExternalStore(
    subscribe,
    () => message,
    () => '',
  );
