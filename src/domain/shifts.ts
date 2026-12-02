export type Shift = Readonly<{
  id: string;
  area: string;
  booked: boolean;
  startTime: number;
  endTime: number;
}>;

export type ShiftSection = { key: string; title: string; data: Shift[] };

export function overlaps(a: Shift, b: Shift): boolean {
  return a.startTime < b.endTime && b.startTime < a.endTime;
}

export function bookingBlock(shift: Shift, shifts: readonly Shift[], now: number): string | null {
  if (now >= shift.endTime) return 'Finished';
  if (now >= shift.startTime) return 'Already started';
  if (shift.booked) return null;
  if (shifts.some(other => other.id !== shift.id && other.booked && overlaps(shift, other))) {
    return 'Overlaps a booked shift';
  }
  return null;
}

export function availableShifts(shifts: readonly Shift[], now: number): Shift[] {
  // Keep ongoing rows visible (and disabled), as illustrated in the design.
  // Finished rows belong only in the booked-shift history.
  return shifts.filter(shift => shift.endTime > now);
}

// Group by the device's local calendar date, not the UTC ISO date.
export function dayKey(timestamp: number): string {
  const date = new Date(timestamp);
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

export function dayTitle(timestamp: number, now: number): string {
  const date = new Date(timestamp);
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const prefix = dayKey(timestamp) === dayKey(now) ? 'Today' : dayKey(timestamp) === dayKey(tomorrow.getTime()) ? 'Tomorrow' : date.toLocaleDateString('en-GB', { weekday: 'long' });
  return `${prefix}, ${date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(date.getFullYear() !== new Date(now).getFullYear() ? { year: 'numeric' as const } : {}) })}`;
}

export function groupShifts(shifts: readonly Shift[], now: number): ShiftSection[] {
  const groups = new Map<string, ShiftSection>();
  for (const shift of [...shifts].sort((a, b) => a.startTime - b.startTime || a.endTime - b.endTime || a.id.localeCompare(b.id))) {
    const key = dayKey(shift.startTime);
    if (!groups.has(key)) groups.set(key, { key, title: dayTitle(shift.startTime, now), data: [] });
    groups.get(key)!.data.push(shift);
  }
  return [...groups.values()];
}

export function durationLabel(milliseconds: number): string {
  const minutes = Math.round(milliseconds / 60_000);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [hours ? `${hours}h` : '', rest ? `${rest}m` : ''].filter(Boolean).join(' ') || '0h';
}

export function timeLabel(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });
}

export function parseShift(value: unknown): Shift {
  if (!value || typeof value !== 'object') throw new Error('The server returned an invalid shift.');
  const v = value as Record<string, unknown>;
  if (typeof v.id !== 'string' || !v.id || typeof v.area !== 'string' || !v.area || typeof v.booked !== 'boolean' ||
      typeof v.startTime !== 'number' || typeof v.endTime !== 'number' || !Number.isFinite(v.startTime) || !Number.isFinite(v.endTime) ||
      Math.abs(v.startTime) > 8.64e15 || Math.abs(v.endTime) > 8.64e15 || v.endTime <= v.startTime) {
    throw new Error('The server returned an invalid shift.');
  }
  return { id: v.id, area: v.area, booked: v.booked, startTime: v.startTime, endTime: v.endTime };
}

export function parseShifts(value: unknown): Shift[] {
  if (!Array.isArray(value)) throw new Error('The server returned an invalid shift list.');
  const shifts = value.map(parseShift);
  if (new Set(shifts.map(s => s.id)).size !== shifts.length) throw new Error('The server returned duplicate shifts.');
  return shifts;
}
