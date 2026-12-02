import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, Alert, Image, KeyboardAvoidingView, Platform } from 'react-native';
import { Header, Card, Btn, Field, ImageField } from '../shared/ui';
import { api, toForm } from '../shared/api';

export default function SettingsScreen() {
  const [s, setS] = useState(null);
  const [qr, setQr] = useState(null);
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const load = () => api('GET', '/admin/settings').then((d) => { const o = {}; Object.keys(d).forEach((k) => { o[k] = d[k] == null ? '' : String(d[k]); }); setS(o); }).catch((e) => Alert.alert('Oops', e.message));
  useEffect(() => { load(); }, []);
  const set = (k) => (v) => setS((p) => ({ ...p, [k]: v }));
  const save = async () => {
    try {
      setBusy(true);
      const keys = ['upiId', 'bankName', 'accountNo', 'ifsc', 'commissionPercent', 'gstOnCommissionPercent', 'tdsPercent', 'convenienceFee', 'customerTaxPercent'];
      const fields = {}; keys.forEach((k) => { fields[k] = s[k]; }); if (pin) fields.newPin = pin;
      await api('PUT', '/admin/settings', toForm(fields, { qr }), true);
      setQr(null); setPin(''); await load(); Alert.alert('Saved ✅', 'Settings save ho gayi.');
    } catch (e) { Alert.alert('Oops', e.message); } finally { setBusy(false); }
  };
  if (!s) return <View style={{ flex: 1 }}><Header title="Settings" subtitle="Super Admin" /><Text style={{ textAlign: 'center', color: '#9ca3af', marginTop: 40 }}>Loading...</Text></View>;
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Header title="Settings" subtitle="Super Admin" />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <Card>
          <Text style={{ fontWeight: '800', marginBottom: 8 }}>Fastaa Payment Details (customers ko dikhta hai)</Text>
          {s.qrUrl ? <Image source={{ uri: s.qrUrl }} style={{ width: 150, height: 150, alignSelf: 'center', marginBottom: 8 }} resizeMode="contain" /> : null}
          <ImageField label="Company QR Code" value={qr} onPick={setQr} />
          <Field label="Company UPI ID" value={s.upiId} onChangeText={set('upiId')} autoCapitalize="none" placeholder="fastaa@bank" />
          <Field label="Bank Name" value={s.bankName} onChangeText={set('bankName')} />
          <Field label="Account Number" value={s.accountNo} onChangeText={set('accountNo')} keyboardType="number-pad" />
          <Field label="IFSC" value={s.ifsc} onChangeText={set('ifsc')} autoCapitalize="characters" />
        </Card>
        <Card>
          <Text style={{ fontWeight: '800', marginBottom: 8 }}>Commission & Taxes</Text>
          <Field label="Platform Commission %" value={s.commissionPercent} onChangeText={set('commissionPercent')} keyboardType="decimal-pad" />
          <Field label="GST on Commission %" value={s.gstOnCommissionPercent} onChangeText={set('gstOnCommissionPercent')} keyboardType="decimal-pad" />
          <Field label="TDS % (gross sale par)" value={s.tdsPercent} onChangeText={set('tdsPercent')} keyboardType="decimal-pad" />
          <Field label="Customer Tax % (item total par, 0 = koi nahi)" value={s.customerTaxPercent} onChangeText={set('customerTaxPercent')} keyboardType="decimal-pad" />
          <Field label="Convenience Fee ₹ per order (0 = free)" value={s.convenienceFee} onChangeText={set('convenienceFee')} keyboardType="decimal-pad" />
        </Card>
        <Card>
          <Text style={{ fontWeight: '800', marginBottom: 8 }}>Admin PIN badlein</Text>
          <Field value={pin} onChangeText={setPin} keyboardType="number-pad" secureTextEntry maxLength={8} placeholder="Khaali chhodein = PIN same rahega" />
        </Card>
        <Btn title="Save Settings" onPress={save} loading={busy} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
