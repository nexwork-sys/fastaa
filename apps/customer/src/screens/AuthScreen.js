import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { Header, Btn, Field, Card, theme, getLocation } from '../shared/ui';
import { api, setToken } from '../shared/api';

export default function AuthScreen({ onAuthed }) {
  const [mode, setMode] = useState('login');
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState({ name: '', mobile: '', email: '', password: '', address: '' });
  const [loc, setLoc] = useState(null);
  const set = (k) => (v) => setF((p) => ({ ...p, [k]: v }));

  const fetchGps = async () => {
    try { setBusy(true); const l = await getLocation(); setLoc(l); if (!f.address.trim()) set('address')(l.address || ''); }
    catch (e) { Alert.alert('Location', e.message); } finally { setBusy(false); }
  };
  const submit = async () => {
    try {
      setBusy(true);
      let d;
      if (mode === 'login') d = await api('POST', '/customer/login', { mobile: f.mobile.trim(), password: f.password });
      else {
        if (!loc) throw new Error('Pehle "Fetch Live GPS Location" dabayein, taaki nearby shops dikha sakein');
        d = await api('POST', '/customer/register', { ...f, lat: loc.lat, lng: loc.lng });
      }
      await setToken(d.token); onAuthed();
    } catch (e) { Alert.alert('Oops', e.message); } finally { setBusy(false); }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Header title={mode === 'login' ? 'Login' : 'Register'} subtitle="Customer" />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <View style={{ alignItems: 'center', marginBottom: 12 }}>
          <Text style={{ fontSize: 40 }}>🛍️</Text>
          <Text style={{ color: '#6b7280', textAlign: 'center', marginTop: 4 }}>Ghar baithe order karo, dukan par ready saaman uthao. Line me wait nahi, khaali haath wapas nahi.</Text>
        </View>
        <View style={{ flexDirection: 'row', marginBottom: 14, backgroundColor: '#fff', borderRadius: 12, overflow: 'hidden' }}>
          {['login', 'register'].map((m) => (
            <TouchableOpacity key={m} onPress={() => setMode(m)} style={{ flex: 1, padding: 12, alignItems: 'center', backgroundColor: mode === m ? theme.primary : '#fff' }}>
              <Text style={{ fontWeight: '700', color: mode === m ? '#fff' : '#4b5563' }}>{m === 'login' ? 'Login' : 'Register'}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <Card>
          {mode === 'register' && <Field label="Full Name" value={f.name} onChangeText={set('name')} />}
          <Field label="Mobile Number" value={f.mobile} onChangeText={set('mobile')} keyboardType="number-pad" maxLength={10} />
          {mode === 'register' && <Field label="Gmail / Email" value={f.email} onChangeText={set('email')} keyboardType="email-address" autoCapitalize="none" />}
          <Field label={mode === 'login' ? 'Password / PIN' : 'Password / PIN (min 4)'} value={f.password} onChangeText={set('password')} secureTextEntry />
          {mode === 'register' && (
            <>
              <Btn kind="light" title={loc ? `✓ Location saved (${loc.lat.toFixed(4)}, ${loc.lng.toFixed(4)})` : '📍 Fetch Live GPS Location'} onPress={fetchGps} loading={busy} style={{ marginBottom: 12 }} />
              <Field label="Address" value={f.address} onChangeText={set('address')} multiline placeholder="Ghar / mohalla / landmark" />
            </>
          )}
          <Btn title={mode === 'login' ? 'Login' : 'Create Account'} onPress={submit} loading={busy} />
        </Card>
        <Text style={{ textAlign: 'center', color: '#9ca3af', fontSize: 12 }}>Pehli baar server khulne me 30-50 second lag sakte hain.</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
