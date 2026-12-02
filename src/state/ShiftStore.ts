import { bookingBlock } from '../domain/shifts.ts';
import type { Shift } from '../domain/shifts.ts';
import type { ShiftApi } from '../api/client.ts';

type Snapshot = Readonly<{
  shifts: readonly Shift[];
  loaded: boolean;
  refreshing: boolean;
  pendingId: string | null;
  error: string | null;
  notice: string | null;
}>;

const message = (error: unknown) => error instanceof Error ? error.message : 'Something went wrong. Please try again.';

export class ShiftStore {
  private state: Snapshot = { shifts: [], loaded: false, refreshing: false, pendingId: null, error: null, notice: null };
  private listeners = new Set<() => void>();
  private revision = 0;
  private readonly api: ShiftApi;
  private readonly clock: () => number;
  constructor(api: ShiftApi, clock = Date.now) { this.api = api; this.clock = clock; }

  getSnapshot = (): Snapshot => this.state;
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };
  private set(patch: Partial<Snapshot>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach(listener => listener());
  }
  dismiss = () => this.set({ error: null, notice: null });

  refresh = async (): Promise<void> => {
    if (this.state.pendingId || this.state.refreshing) return;
    const revision = ++this.revision;
    this.set({ refreshing: true, error: null });
    try {
      const shifts = await this.api.list();
      if (revision === this.revision) this.set({ shifts, loaded: true });
    } catch (error) {
      if (revision === this.revision) this.set({ error: message(error) });
    } finally {
      if (revision === this.revision) this.set({ refreshing: false });
    }
  };

  update = async (id: string): Promise<void> => {
    // A synchronous global lock prevents rapid taps and overlapping bookings on
    // different rows while a previous POST is in flight.
    if (this.state.pendingId || this.state.refreshing || !this.state.loaded) return;
    const shift = this.state.shifts.find(s => s.id === id);
    if (!shift) return;
    const reason = bookingBlock(shift, this.state.shifts, this.clock());
    if (reason) { this.set({ error: reason, notice: null }); return; }
    const action = shift.booked ? 'cancel' : 'book';
    this.revision++;
    this.set({ pendingId: id, error: null, notice: null });
    try {
      const updated = await this.api.update(id, action);
      if (updated.id !== id || updated.booked !== (action === 'book')) throw new Error('The server did not confirm this change. Please refresh.');
      this.set({ shifts: this.state.shifts.map(s => s.id === id ? updated : s), notice: action === 'book' ? 'Shift booked. Your schedule is up to date.' : 'Shift cancelled. Your schedule is up to date.' });
    } catch (error) {
      // A timeout can happen after the server commits. Reconcile rather than
      // retrying a POST or displaying a booking that was never confirmed.
      const failure = message(error);
      try {
        const shifts = await this.api.list();
        this.set({ shifts, loaded: true, error: `${failure} Your schedule has been refreshed.` });
      } catch {
        this.set({ loaded: false, error: `${failure} Refresh before making another change.` });
      }
    } finally { this.set({ pendingId: null }); }
  };
}
