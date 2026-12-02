import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { Header, Btn, Field, Card, Pill, ImageField, theme, getLocation } from '../shared/ui';
import { api, setToken, toForm } from '../shared/api';
import { CATEGORIES } from '../shared/config';

export default function AuthScreen({ onAuthed }) {
  const [mode, setMode] = useState('login');
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState({ mobile: '', pin: '', shopName: '', category: '', area: '', bankAccountName: '', bankAccountNo: '', ifsc: '', upiId: '' });
  const [loc, setLoc] = useState(null);
  const [logo, setLogo] = useState(null);
  const [photo, setPhoto] = useState(null);
  const set = (k) => (v) => setF((p) => ({ ...p, [k]: v }));

  const fetchGps = async () => {
    try { setBusy(true); setLoc(await getLocation()); } catch (e) { Alert.alert('Location', e.message); } finally { setBusy(false); }
  };
  const submit = async () => {
    try {
      setBusy(true);
      let d;
      if (mode === 'login') d = await api('POST', '/merchant/login', { mobile: f.mobile.trim(), pin: f.pin });
      else {
        if (!loc) throw new Error('Pehle "Fetch Live GPS Location" dabayein');
        const form = toForm({ ...f, lat: loc.lat, lng: loc.lng }, { logo, shopPhoto: photo });
        d = await api('POST', '/merchant/register', form, true);
      }
      await setToken(d.token); onAuthed();
    } catch (e) { Alert.alert('Oops', e.message); } finally { setBusy(false); }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Header title={mode === 'login' ? 'Login' : 'Register'} subtitle="Merchant" />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: 'row', marginBottom: 14, backgroundColor: '#fff', borderRadius: 12, overflow: 'hidden' }}>
          {['login', 'register'].map((m) => (
            <TouchableOpacity key={m} onPress={() => setMode(m)} style={{ flex: 1, padding: 12, alignItems: 'center', backgroundColor: mode === m ? theme.primary : '#fff' }}>
              <Text style={{ fontWeight: '700', color: mode === m ? '#fff' : '#4b5563' }}>{m === 'login' ? 'Login' : 'Register'}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <Card>
          {mode === 'register' && (
            <>
              <Field label="Shop Name" value={f.shopName} onChangeText={set('shopName')} />
              <Text style={{ fontSize: 13, fontWeight: '600', marginBottom: 6 }}>Category</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 8 }}>
                {CATEGORIES.map((c) => <Pill key={c} text={c} on={f.category === c} onPress={() => set('category')(c)} />)}
              </View>
              <Field label="Area / Locality" value={f.area} onChangeText={set('area')} placeholder="e.g. Lanka, Varanasi" />
              <Btn kind="light" title={loc ? `✓ Location saved (${loc.lat.toFixed(4)}, ${loc.lng.toFixed(4)})` : '📍 Fetch Live GPS Location'} onPress={fetchGps} loading={busy} style={{ marginBottom: 12 }} />
              <ImageField label="Shop Logo" value={logo} onPick={setLogo} />
              <ImageField label="Shop Photo" value={photo} onPick={setPhoto} />
            </>
          )}
          <Field label="Mobile Number" value={f.mobile} onChangeText={set('mobile')} keyboardType="number-pad" maxLength={10} />
          <Field label={mode === 'login' ? '4-Digit PIN' : 'Create 4-Digit Login PIN'} value={f.pin} onChangeText={set('pin')} keyboardType="number-pad" maxLength={4} secureTextEntry />
          {mode === 'register' && (
            <>
              <Text style={{ fontWeight: '800', marginVertical: 6 }}>Bank Details (payout ke liye)</Text>
              <Field label="Account Holder Name" value={f.bankAccountName} onChangeText={set('bankAccountName')} />
              <Field label="Account Number" value={f.bankAccountNo} onChangeText={set('bankAccountNo')} keyboardType="number-pad" />
              <Field label="IFSC Code" value={f.ifsc} onChangeText={set('ifsc')} autoCapitalize="characters" maxLength={11} />
              <Field label="UPI ID" value={f.upiId} onChangeText={set('upiId')} autoCapitalize="none" placeholder="name@bank" />
            </>
          )}
          <Btn title={mode === 'login' ? 'Login' : 'Register My Shop'} onPress={submit} loading={busy} />
        </Card>
        <Text style={{ textAlign: 'center', color: '#9ca3af', fontSize: 12 }}>Pehli baar server khulne me 30-50 second lag sakte hain.</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
