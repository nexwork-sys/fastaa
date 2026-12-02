import React, { useState } from 'react';
import { View, Text, Alert } from 'react-native';
import { Header, Btn, Field, Card } from '../shared/ui';
import { api, setToken } from '../shared/api';

export default function LoginScreen({ onAuthed }) {
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    try { setBusy(true); const d = await api('POST', '/admin/login', { pin }); await setToken(d.token); onAuthed(); }
    catch (e) { Alert.alert('Oops', e.message); } finally { setBusy(false); }
  };
  return (
    <View style={{ flex: 1 }}>
      <Header title="Admin Login" subtitle="Super Admin" />
      <View style={{ padding: 16, marginTop: 20 }}>
        <Text style={{ fontSize: 48, textAlign: 'center' }}>🛡️</Text>
        <Text style={{ textAlign: 'center', fontWeight: '800', fontSize: 18, marginBottom: 14 }}>Super Admin</Text>
        <Card>
          <Field label="Admin PIN" value={pin} onChangeText={setPin} keyboardType="number-pad" secureTextEntry maxLength={8} style={{ textAlign: 'center', fontSize: 20, letterSpacing: 6 }} />
          <Btn title="Login" onPress={submit} loading={busy} />
        </Card>
        <Text style={{ textAlign: 'center', color: '#9ca3af', fontSize: 12 }}>Default PIN 1234 (Settings me badal lein)</Text>
      </View>
    </View>
  );
}
