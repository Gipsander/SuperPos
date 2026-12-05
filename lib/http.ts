'use client';
let token: string | null = null;
let generation = 0;
let expired = () => {};
export const sessionVersion = () => generation;
export const hasSession = () => !!token;
export function setToken(value: string | null) {
  token = value;
  generation++;
}
export function onExpired(fn: () => void) {
  expired = fn;
}
export class ApiError extends Error {
  constructor(
    message: string,
    public status = 0,
  ) {
    super(message);
  }
}
export async function request<T>(
  path: string,
  method = 'GET',
  body?: unknown,
): Promise<T> {
  const sentToken = token;
  let response: Response;
  try {
    response = await fetch('/api' + path, {
      method,
      cache: 'no-store',
      headers: {
        ...(sentToken ? { Authorization: 'Bearer ' + sentToken } : {}),
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(60000),
    });
  } catch {
    throw new ApiError(
      method === 'GET'
        ? 'No se pudo conectar. Revisa tu conexión y vuelve a actualizar.'
        : 'No se recibió confirmación del servidor. Comprueba el resultado antes de repetir la operación.',
    );
  }
  let data;
  try {
    data = await response.json();
  } catch {
    throw new ApiError(
      'El servidor no devolvió una respuesta válida. Inténtalo cuando esté disponible.',
    );
  }
  if (!response.ok) {
    if (response.status === 401 && sentToken && token === sentToken) {
      setToken(null);
      expired();
    }
    throw new ApiError(
      response.status === 401 && sentToken
        ? 'La sesión venció o fue revocada. Inicia sesión nuevamente.'
        : data.error || 'No se pudo completar la operación.',
      response.status,
    );
  }
  if (sentToken && token !== sentToken)
    throw new ApiError('La sesión cambió durante la operación.', 401);
  return data as T;
}
