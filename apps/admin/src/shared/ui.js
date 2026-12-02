import React, { useEffect, useRef, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, Modal, StyleSheet, Platform, StatusBar, Image } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';

export const theme = { primary: '#16a34a', light: '#dcfce7' };
export const inr = (n) => '₹' + (Number(n) || 0).toFixed(2);
export const fmtTime = (d) => {
  const x = new Date(d); const m = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  let h = x.getHours(); const ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12;
  return `${x.getDate()} ${m[x.getMonth()]}, ${h}:${String(x.getMinutes()).padStart(2, '0')} ${ap}`;
};

export function Header({ title, subtitle, onBack, right }) {
  return (
    <View style={[s.header, { backgroundColor: theme.primary }]}>
      {onBack ? <TouchableOpacity onPress={onBack} style={{ paddingRight: 12 }}><Text style={s.back}>←</Text></TouchableOpacity> : null}
      <Text style={s.brand}>Fastaa <Text style={s.brandSub}>{subtitle}</Text></Text>
      <Text style={s.headTitle}>{title}</Text>
      {right}
    </View>
  );
}

export function TabBar({ tabs, active, onChange }) {
  return (
    <View style={s.tabbar}>
      {tabs.map((t) => (
        <TouchableOpacity key={t.key} style={s.tab} onPress={() => onChange(t.key)}>
          <Text style={{ fontSize: 20 }}>{t.icon}</Text>
          <Text style={{ fontSize: 11, color: active === t.key ? theme.primary : '#6b7280', fontWeight: active === t.key ? '700' : '400' }}>{t.label}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

export function Btn({ title, onPress, kind = 'primary', loading, disabled, style, small }) {
  const bg = { primary: theme.primary, danger: '#fee2e2', outline: '#fff', dark: '#1f2937', light: theme.light }[kind];
  const fg = { primary: '#fff', danger: '#b91c1c', outline: theme.primary, dark: '#fff', light: theme.primary }[kind];
  return (
    <TouchableOpacity disabled={disabled || loading} onPress={onPress} activeOpacity={0.8}
      style={[{ backgroundColor: bg, borderRadius: 10, paddingVertical: small ? 9 : 13, paddingHorizontal: small ? 14 : 16, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.5 : 1 },
        kind === 'outline' && { borderWidth: 1.5, borderColor: theme.primary }, style]}>
      {loading ? <ActivityIndicator color={fg} /> : <Text style={{ color: fg, fontWeight: '700', fontSize: small ? 13 : 15 }}>{title}</Text>}
    </TouchableOpacity>
  );
}

export function Field({ label, style, ...p }) {
  return (
    <View style={{ marginBottom: 12 }}>
      {label ? <Text style={s.label}>{label}</Text> : null}
      <TextInput placeholderTextColor="#9ca3af" {...p} style={[s.input, style]} />
    </View>
  );
}

export const Card = ({ children, style }) => <View style={[s.card, style]}>{children}</View>;
export const Badge = ({ text, bg = '#e5e7eb', fg = '#374151' }) => (
  <View style={{ backgroundColor: bg, paddingHorizontal: 9, paddingVertical: 3, borderRadius: 20 }}><Text style={{ color: fg, fontSize: 11, fontWeight: '700' }}>{text}</Text></View>
);
export const Empty = ({ icon = '🕐', text }) => (
  <View style={{ alignItems: 'center', paddingVertical: 48 }}><Text style={{ fontSize: 46 }}>{icon}</Text><Text style={{ color: '#6b7280', marginTop: 8, textAlign: 'center', paddingHorizontal: 20 }}>{text}</Text></View>
);
export const Row = ({ label, value, color, bold }) => (
  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginVertical: 2 }}>
    <Text style={{ color: color || '#374151', fontWeight: bold ? '800' : '400', flexShrink: 1 }}>{label}</Text>
    <Text style={{ color: color || '#111827', fontWeight: bold ? '800' : '600' }}>{value}</Text>
  </View>
);
export const Pill = ({ text, on, onPress }) => (
  <TouchableOpacity onPress={onPress} style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, marginRight: 8, marginBottom: 6, borderWidth: 1, borderColor: on ? theme.primary : '#d1d5db', backgroundColor: on ? theme.primary : '#fff' }}>
    <Text style={{ color: on ? '#fff' : '#374151', fontSize: 13 }}>{text}</Text>
  </TouchableOpacity>
);

/** Image picker field with preview */
export function ImageField({ label, value, onPick }) {
  return (
    <View style={{ marginBottom: 12 }}>
      {label ? <Text style={s.label}>{label}</Text> : null}
      <TouchableOpacity onPress={async () => { const f = await pickImage(); if (f) onPick(f); }} style={s.imgBox}>
        {value ? <Image source={{ uri: value.uri }} style={{ width: '100%', height: '100%', borderRadius: 10 }} resizeMode="cover" /> : <Text style={{ color: '#6b7280' }}>📷 Tap to choose image</Text>}
      </TouchableOpacity>
    </View>
  );
}

/** Android-friendly replacement for Alert.prompt */
export function PromptModal({ visible, title, message, placeholder, keyboardType = 'number-pad', defaultValue = '', onSubmit, onCancel }) {
  const [val, setVal] = useState(defaultValue);
  useEffect(() => { if (visible) setVal(defaultValue); }, [visible]);
  return (
    <Modal visible={!!visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 24 }}>
        <View style={{ backgroundColor: '#fff', borderRadius: 14, padding: 18 }}>
          <Text style={{ fontSize: 17, fontWeight: '800', marginBottom: 4 }}>{title}</Text>
          {message ? <Text style={{ color: '#4b5563', marginBottom: 12 }}>{message}</Text> : null}
          <TextInput autoFocus value={val} onChangeText={setVal} keyboardType={keyboardType} placeholder={placeholder} placeholderTextColor="#9ca3af" style={[s.input, { fontSize: 18, textAlign: 'center' }]} />
          <View style={{ flexDirection: 'row', marginTop: 14 }}>
            <Btn title="Cancel" kind="outline" onPress={onCancel} style={{ flex: 1, marginRight: 8 }} />
            <Btn title="OK" onPress={() => onSubmit(val.trim())} style={{ flex: 1 }} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

/** Runs fn now and then every `ms` while the screen is mounted. */
export function usePolling(fn, ms = 5000) {
  const ref = useRef(fn); ref.current = fn;
  useEffect(() => {
    let on = true;
    const run = () => { if (on) Promise.resolve(ref.current()).catch(() => {}); };
    run(); const id = setInterval(run, ms);
    return () => { on = false; clearInterval(id); };
  }, [ms]);
}

export async function pickImage() {
  const r = await ImagePicker.launchImageLibraryAsync({ quality: 0.7 });
  if (r.canceled || !r.assets || !r.assets.length) return null;
  return { uri: r.assets[0].uri };
}

export async function getLocation() {
  const p = await Location.requestForegroundPermissionsAsync();
  if (p.status !== 'granted') throw new Error('Location permission chahiye. Phone Settings me allow karein.');
  let pos;
  try { pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }); }
  catch (e) { throw new Error('Location nahi mili. GPS on karke dobara try karein.'); }
  let address = '';
  try {
    const g = await Location.reverseGeocodeAsync(pos.coords);
    if (g && g[0]) address = [g[0].name, g[0].street, g[0].district, g[0].city, g[0].region, g[0].postalCode].filter(Boolean).join(', ');
  } catch (e) {}
  return { lat: pos.coords.latitude, lng: pos.coords.longitude, address };
}

const s = StyleSheet.create({
  header: { paddingTop: (Platform.OS === 'android' ? StatusBar.currentHeight || 24 : 48) + 10, paddingBottom: 12, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center' },
  back: { color: '#fff', fontSize: 24, fontWeight: '700' },
  brand: { color: '#fff', fontSize: 20, fontWeight: '900', flex: 1 },
  brandSub: { fontSize: 12, fontWeight: '500', opacity: 0.85 },
  headTitle: { color: '#fff', fontSize: 14, fontWeight: '600' },
  tabbar: { flexDirection: 'row', backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#e5e7eb', paddingBottom: Platform.OS === 'android' ? 6 : 18 },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 8 },
  label: { fontSize: 13, fontWeight: '600', color: '#374151', marginBottom: 4 },
  input: { borderWidth: 1, borderColor: '#d1d5db', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, backgroundColor: '#fff', color: '#111827' },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 14, marginBottom: 12, elevation: 2, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 6, shadowOffset: { width: 0, height: 2 } },
  imgBox: { height: 110, borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#d1d5db', borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f9fafb' },
});
