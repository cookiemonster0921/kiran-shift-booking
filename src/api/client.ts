import { parseShift, parseShifts } from '../domain/shifts.ts';
import type { Shift } from '../domain/shifts.ts';

export interface ShiftApi {
  list(): Promise<Shift[]>;
  update(id: string, action: 'book' | 'cancel'): Promise<Shift>;
}

export class ApiError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
    this.name = 'ApiError';
  }
}

export function createShiftApi(baseUrl: string, fetcher: typeof fetch = fetch, timeoutMs = 12_000): ShiftApi {
  const root = baseUrl.trim().replace(/\/+$/, '');
  async function request(path: string, method: 'GET' | 'POST'): Promise<unknown> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetcher(`${root}${path}`, { method, signal: controller.signal, headers: { Accept: 'application/json' } });
      let body: unknown;
      try { body = await response.json(); } catch { throw new ApiError('The server returned an unreadable response. Please refresh.', response.status); }
      if (!response.ok) {
        const message = body && typeof body === 'object' && 'message' in body && typeof body.message === 'string' ? body.message : 'The request could not be completed.';
        throw new ApiError(message, response.status);
      }
      return body;
    } catch (error) {
      if (error instanceof ApiError) throw error;
      if (controller.signal.aborted) throw new Error('The server took too long to respond. Please try again.');
      throw new Error('Could not reach the shift server. Check your connection and API address.');
    } finally { clearTimeout(timer); }
  }
  return {
    list: async () => parseShifts(await request('/shifts', 'GET')),
    update: async (id, action) => parseShift(await request(`/shifts/${encodeURIComponent(id)}/${action}`, 'POST')),
  };
}
