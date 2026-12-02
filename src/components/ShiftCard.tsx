import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { bookingBlock, durationLabel, timeLabel } from '../domain/shifts';
import type { Shift } from '../domain/shifts';
import { colors as c } from '../theme';

type Props = {
  shift: Shift;
  shifts: readonly Shift[];
  now: number;
  pending: boolean;
  locked: boolean;
  onPress: () => void;
};

export function ShiftCard({ shift, shifts, now, pending, locked, onPress }: Props) {
  const reason = bookingBlock(shift, shifts, now);
  const disabled = !!reason || locked;
  const label = shift.booked ? 'Cancel' : 'Book shift';
  return (
    <View style={s.card} testID={`shift-${shift.id}`}>
      <View style={[s.accent, shift.booked && s.bookedAccent]} />
      <View style={s.details}>
        <Text style={s.time}>{timeLabel(shift.startTime)} <Text style={s.dash}>–</Text> {timeLabel(shift.endTime)}</Text>
        <Text style={s.meta}>{shift.area}  ·  {durationLabel(shift.endTime - shift.startTime)}</Text>
        {shift.booked && <Text style={s.booked}>✓ Booked</Text>}
        {reason && <Text style={s.reason}>{reason}</Text>}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${shift.area}, ${timeLabel(shift.startTime)} to ${timeLabel(shift.endTime)}`}
        accessibilityHint={reason ?? (shift.booked ? 'Remove this shift from your schedule' : 'Add this shift to your schedule')}
        accessibilityState={{ disabled, busy: pending }}
        disabled={disabled}
        onPress={onPress}
        style={({ pressed }) => [s.button, shift.booked && s.cancel, disabled && !pending && s.disabled, pressed && s.pressed]}
        testID={`action-${shift.id}`}
      >
        {pending ? <ActivityIndicator color={shift.booked ? c.red : c.green} accessibilityLabel={shift.booked ? 'Cancelling shift' : 'Booking shift'} /> :
          <Text style={[s.buttonText, shift.booked && s.cancelText, disabled && s.disabledText]}>{label}</Text>}
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: c.surface, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: c.line, borderRadius: 16, padding: 16, gap: 12, marginBottom: 10, minHeight: 112 },
  accent: { width: 3, height: 42, backgroundColor: c.line, borderRadius: 4 },
  bookedAccent: { backgroundColor: c.green },
  details: { flex: 1, gap: 7 },
  time: { color: c.ink, fontSize: 17, fontWeight: '700', fontVariant: ['tabular-nums'] },
  dash: { color: c.muted, fontWeight: '400' },
  meta: { color: c.muted, fontSize: 13 },
  booked: { color: c.green, fontSize: 12, fontWeight: '600' },
  reason: { color: c.red, fontSize: 12, maxWidth: 170 },
  button: { minHeight: 44, minWidth: 92, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 13, paddingVertical: 10, backgroundColor: c.greenLight, borderWidth: 1, borderColor: '#AED3BC', borderRadius: 24 },
  cancel: { backgroundColor: c.surface, borderColor: '#E1B0B7' },
  buttonText: { color: c.green, fontSize: 13, fontWeight: '700', textAlign: 'center' },
  cancelText: { color: c.red },
  disabled: { backgroundColor: c.background, borderColor: c.line },
  disabledText: { color: c.disabled },
  pressed: { opacity: 0.7 },
});
