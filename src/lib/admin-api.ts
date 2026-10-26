import { API_URL, ApiError } from './api';
import type { AdminIssue } from './admin-model';

export class AdminApiError extends ApiError {
  constructor(code: string, status = 0, public issues: AdminIssue[] = []) { super(code, status); }
}

// This deliberately does not use api(): admin 401 responses must never expire a provider session.
export async function adminApi<T>(path: string, options: { method?: string; body?: unknown; signal?: AbortSignal } = {}): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);
  const abort = () => controller.abort();
  options.signal?.addEventListener('abort', abort);
  if (options.signal?.aborted) controller.abort();
  try {
    const response = await fetch(`${API_URL}/api/admin${path}`, {
      method: options.method ?? 'GET', credentials: 'include',
      headers: { 'Content-Type': 'application/json', 'X-Elakar-Client': 'web' },
      body: options.body === undefined ? undefined : JSON.stringify(options.body), signal: controller.signal,
    });
    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      throw new AdminApiError(payload.code ?? (response.status === 429 ? 'rate_limited' : 'service_unavailable'), response.status,
        Array.isArray(payload.issues) ? payload.issues : []);
    }
    return response.status === 204 ? undefined as T : await response.json();
  } catch (error) {
    if (error instanceof AdminApiError) throw error;
    throw new AdminApiError(options.signal?.aborted ? 'request_cancelled' : 'network_error');
  } finally {
    clearTimeout(timeout);
    options.signal?.removeEventListener('abort', abort);
  }
}
