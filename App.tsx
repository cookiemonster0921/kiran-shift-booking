import React, { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { ActivityIndicator, AppState, Platform, Pressable, RefreshControl, ScrollView, SectionList, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { createShiftApi } from './src/api/client';
import { ShiftStore } from './src/state/ShiftStore';
import { availableShifts, durationLabel, groupShifts } from './src/domain/shifts';
import { ShiftCard } from './src/components/ShiftCard';
import { colors as c } from './src/theme';

const apiUrl = process.env.EXPO_PUBLIC_API_URL || (Platform.OS === 'android' ? 'http://10.0.2.2:8080' : 'http://localhost:8080');
const store = new ShiftStore(createShiftApi(apiUrl));
type Screen = 'mine' | 'available';

export default function App() {
  return <SafeAreaProvider><StatusBar style="dark" /><SafeAreaView style={s.safe}><ShiftApp /></SafeAreaView></SafeAreaProvider>;
}

export function ShiftApp({ shiftStore = store }: { shiftStore?: ShiftStore }) {
  const { height, fontScale } = useWindowDimensions();
  const compact = height < 620 || fontScale > 1.3;
  const state = useSyncExternalStore(shiftStore.subscribe, shiftStore.getSnapshot, shiftStore.getSnapshot);
  const [screen, setScreen] = useState<Screen>('mine');
  const [city, setCity] = useState('Helsinki');
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    void shiftStore.refresh();
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    const subscription = AppState.addEventListener('change', next => {
      if (next === 'active') { setNow(Date.now()); void shiftStore.refresh(); }
    });
    return () => { clearInterval(timer); subscription.remove(); };
  }, [shiftStore]);

  const cities = useMemo(() => [...new Set(['Helsinki', 'Tampere', 'Turku', ...state.shifts.map(shift => shift.area)])], [state.shifts]);
  const booked = useMemo(() => state.shifts.filter(shift => shift.booked), [state.shifts]);
  const available = availableShifts(state.shifts, now);
  const visible = screen === 'mine' ? booked : available.filter(shift => shift.area === city);
  const sections = groupShifts(visible, now);
  const totalDuration = booked.reduce((total, shift) => total + shift.endTime - shift.startTime, 0);
  const locked = !!state.pendingId || state.refreshing || !state.loaded;
  const summary = <View style={s.summary}>
    <View style={s.summaryPart}><Text style={s.summaryNumber}>{state.loaded ? booked.length : '—'}</Text><Text style={s.summaryLabel}>booked shifts</Text></View>
    <View style={s.summaryDivider} />
    <View style={s.summaryPart}><Text style={s.summaryNumber}>{state.loaded ? durationLabel(totalDuration) : '—'}</Text><Text style={s.summaryLabel}>on your schedule</Text></View>
    <View style={s.summaryIcon}><Text style={s.summaryIconText}>✓</Text></View>
  </View>;

  return (
    <View style={s.shell}>
      <View style={s.brandRow}>
        <View style={s.logo}><Text style={s.logoText}>s.</Text></View>
        <View style={s.brandCopy}><Text style={s.brand}>shiftbook</Text><Text style={s.brandCaption}>Your shift planner.</Text></View>
        {!compact && <View style={s.region}><View style={s.dot} /><Text style={s.regionText}>FINLAND</Text></View>}
      </View>

      {!compact && <View style={s.heading}>
        <Text accessibilityRole="header" style={s.title}>{screen === 'mine' ? 'My shifts' : 'Available shifts'}</Text>
        <Text style={s.subtitle}>{screen === 'mine' ? 'Your bookings, all in one place.' : 'Choose a city. Find a time that works for you.'}</Text>
      </View>}

      {!compact && summary}

      <View style={s.tabs} accessibilityRole="tablist">
        {([{ id: 'mine', label: 'My shifts' }, { id: 'available', label: 'Available shifts' }] as const).map(tab => (
          <Pressable key={tab.id} accessibilityRole="tab" accessibilityState={{ selected: screen === tab.id }} onPress={() => setScreen(tab.id)} style={[s.tab, screen === tab.id && s.activeTab]}>
            <Text style={[s.tabText, screen === tab.id && s.activeTabText]}>{tab.label}</Text>
          </Pressable>
        ))}
      </View>

      {screen === 'available' && <View style={s.cityContainer}><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.cities}>
        {cities.map(area => <Pressable key={area} accessibilityRole="button" accessibilityLabel={`Filter ${area}`} accessibilityState={{ selected: city === area }} onPress={() => setCity(area)} style={[s.city, city === area && s.activeCity]}>
          <Text style={[s.cityText, city === area && s.activeCityText]}>{area} <Text style={s.cityCount}>({available.filter(shift => shift.area === area).length})</Text></Text>
        </Pressable>)}
      </ScrollView></View>}

      {(state.error || state.notice) && <View accessibilityRole={state.error ? 'alert' : undefined} accessibilityLiveRegion="polite" style={[s.message, state.error ? s.error : s.success]}>
        <Text style={[s.messageText, state.error ? s.errorText : s.successText]}>{state.error || state.notice}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Dismiss message" onPress={shiftStore.dismiss} style={s.dismiss}><Text style={s.dismissText}>×</Text></Pressable>
      </View>}

      <View style={s.listToolbar}><Text style={s.listLabel}>{screen === 'mine' ? 'YOUR SCHEDULE' : `${city.toUpperCase()} SHIFTS`}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Refresh shifts" accessibilityState={{ disabled: locked }} disabled={locked} onPress={() => void shiftStore.refresh()} style={s.refresh}>
          {state.refreshing && state.loaded ? <ActivityIndicator color={c.blue} size="small" /> : <Text style={[s.refreshText, locked && s.muted]}>↻ Refresh</Text>}
        </Pressable>
      </View>

      {!state.loaded ? <View style={s.empty}>
        {state.refreshing ? <><ActivityIndicator color={c.blue} size="large" /><Text style={s.emptyTitle}>Finding your shifts…</Text></> : <>
          <Text style={s.emptyIcon}>↻</Text><Text accessibilityRole="header" style={s.emptyTitle}>Let’s reconnect</Text><Text style={s.emptyText}>Your schedule needs a refresh before you can make changes.</Text>
          <Pressable accessibilityRole="button" onPress={() => void shiftStore.refresh()} style={s.primary}><Text style={s.primaryText}>Try again</Text></Pressable>
        </>}
      </View> : <SectionList
        style={s.list}
        sections={sections}
        keyExtractor={item => item.id}
        stickySectionHeadersEnabled={false}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[s.listContent, !sections.length && s.emptyList]}
        refreshControl={<RefreshControl refreshing={state.refreshing} onRefresh={() => void shiftStore.refresh()} enabled={!state.pendingId} tintColor={c.blue} colors={[c.blue]} />}
        renderSectionHeader={({ section }) => <View style={s.sectionHeading}><Text accessibilityRole="header" style={s.date}>{section.title}</Text><Text style={s.sectionMeta}>{section.data.length} {section.data.length === 1 ? 'shift' : 'shifts'} · {durationLabel(section.data.reduce((total, shift) => total + shift.endTime - shift.startTime, 0))}</Text></View>}
        renderItem={({ item }) => <ShiftCard shift={item} shifts={state.shifts} now={now} pending={state.pendingId === item.id} locked={locked} onPress={() => void shiftStore.update(item.id)} />}
        ListHeaderComponent={compact ? summary : null}
        ListEmptyComponent={<View style={s.empty}><Text style={s.emptyIcon}>▦</Text><Text accessibilityRole="header" style={s.emptyTitle}>{screen === 'mine' ? 'No booked shifts yet' : 'No shifts here just yet'}</Text><Text style={s.emptyText}>{screen === 'mine' ? 'Your booked shifts will appear here. Find one that fits your day.' : 'Try another city, or refresh to check for new shifts.'}</Text>{screen === 'mine' && <Pressable accessibilityRole="button" style={s.primary} onPress={() => setScreen('available')}><Text style={s.primaryText}>Explore available shifts →</Text></Pressable>}</View>}
        ListFooterComponent={sections.length ? <Text style={s.footer}>All times shown in your device’s local timezone.</Text> : null}
      />}
    </View>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: c.background },
  shell: { flex: 1, width: '100%', maxWidth: 680, alignSelf: 'center', paddingHorizontal: 22 },
  brandRow: { flexDirection: 'row', alignItems: 'center', paddingTop: 14, paddingBottom: 22, gap: 10 },
  logo: { width: 37, height: 37, borderRadius: 12, backgroundColor: c.blue, alignItems: 'center', justifyContent: 'center' },
  logoText: { color: 'white', fontSize: 28, fontWeight: '800', marginTop: -4 },
  brandCopy: { flex: 1 },
  brand: { fontSize: 19, fontWeight: '800', color: c.ink, letterSpacing: -0.6 },
  brandCaption: { fontSize: 10, color: c.muted, marginTop: 2 },
  region: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dot: { width: 5, height: 5, backgroundColor: c.green, borderRadius: 5 },
  regionText: { fontSize: 9, color: c.muted, fontWeight: '700', letterSpacing: 1 },
  heading: { paddingBottom: 20 },
  title: { fontSize: 31, lineHeight: 37, letterSpacing: -1, color: c.ink, fontWeight: '700' },
  subtitle: { color: c.muted, fontSize: 13, marginTop: 9, lineHeight: 20 },
  summary: { padding: 18, borderRadius: 17, backgroundColor: c.ink, flexDirection: 'row', alignItems: 'center', gap: 20, marginBottom: 22 },
  summaryPart: { gap: 5, flexShrink: 1 },
  summaryNumber: { fontSize: 23, color: 'white', fontWeight: '700', letterSpacing: -0.4 },
  summaryLabel: { color: '#C7D3E5', fontSize: 10 },
  summaryDivider: { width: 1, height: 32, backgroundColor: '#43546D' },
  summaryIcon: { marginLeft: 'auto', backgroundColor: '#314564', width: 30, height: 30, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  summaryIconText: { color: '#B9E4CC', fontSize: 17 },
  tabs: { flexDirection: 'row', borderBottomColor: c.line, borderBottomWidth: 1, gap: 25 },
  tab: { minHeight: 48, paddingVertical: 12, borderBottomWidth: 3, borderBottomColor: 'transparent', justifyContent: 'center' },
  activeTab: { borderBottomColor: c.blue },
  tabText: { fontSize: 15, fontWeight: '600', color: c.muted },
  activeTabText: { color: c.blue },
  cityContainer: { paddingTop: 17, paddingBottom: 3 },
  cities: { gap: 8 },
  city: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 15, borderRadius: 24, borderWidth: 1, borderColor: c.line, backgroundColor: c.surface },
  activeCity: { backgroundColor: c.blue, borderColor: c.blue },
  cityText: { color: c.muted, fontSize: 12, fontWeight: '600' },
  activeCityText: { color: 'white' },
  cityCount: { fontWeight: '400' },
  message: { flexDirection: 'row', alignItems: 'center', paddingLeft: 13, borderRadius: 10, marginTop: 12 },
  error: { backgroundColor: c.redLight },
  success: { backgroundColor: c.greenLight },
  messageText: { flex: 1, fontSize: 12, lineHeight: 18, paddingVertical: 12 },
  errorText: { color: c.red },
  successText: { color: c.green },
  dismiss: { minWidth: 44, minHeight: 44, justifyContent: 'center', alignItems: 'center' },
  dismissText: { fontSize: 24, color: c.muted },
  listToolbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 6 },
  listLabel: { color: c.muted, fontSize: 10, fontWeight: '700', letterSpacing: 1 },
  refresh: { minHeight: 44, minWidth: 70, alignItems: 'center', justifyContent: 'center' },
  refreshText: { fontSize: 12, color: c.blue, fontWeight: '600' },
  muted: { color: c.disabled },
  list: { flex: 1 },
  listContent: { paddingBottom: 24 },
  emptyList: { flexGrow: 1 },
  sectionHeading: { paddingTop: 6, paddingBottom: 13, gap: 5 },
  date: { fontSize: 14, color: c.ink, fontWeight: '700' },
  sectionMeta: { fontSize: 11, color: c.muted },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 24, paddingHorizontal: 10, gap: 12 },
  emptyIcon: { fontSize: 31, color: c.blue },
  emptyTitle: { fontSize: 18, fontWeight: '700', textAlign: 'center', color: c.ink },
  emptyText: { fontSize: 13, color: c.muted, lineHeight: 21, textAlign: 'center', maxWidth: 280 },
  primary: { minHeight: 46, backgroundColor: c.blue, borderRadius: 24, paddingHorizontal: 22, paddingVertical: 13, justifyContent: 'center', marginTop: 5 },
  primaryText: { fontSize: 13, color: 'white', fontWeight: '600', textAlign: 'center' },
  footer: { textAlign: 'center', color: c.muted, fontSize: 11, paddingTop: 12, paddingBottom: 12 },
});
