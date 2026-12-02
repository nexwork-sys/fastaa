import React, { useState } from 'react';
import { View, Text, ScrollView, Switch, Alert, Image, TouchableOpacity } from 'react-native';
import { Header, Card, Btn, theme, usePolling, inr } from '../shared/ui';
import { api } from '../shared/api';

export default function HomeScreen({ onLogout, goOrders, goProducts }) {
  const [d, setD] = useState(null);
  const [busy, setBusy] = useState(false);
  usePolling(() => api('GET', '/merchant/dashboard').then(setD), 15000);

  const toggle = async (v) => {
    setBusy(true);
    try { const r = await api('POST', '/merchant/toggle', { active: v }); setD((x) => ({ ...x, merchant: { ...x.merchant, isActive: r.isActive } })); }
    catch (e) { Alert.alert('Error', e.message); } finally { setBusy(false); }
  };
  const m = d && d.merchant;
  return (
    <View style={{ flex: 1 }}>
      <Header title="Dashboard" subtitle="Merchant" />
      <ScrollView contentContainerStyle={{ padding: 16 }}>
        {!m ? <Text style={{ textAlign: 'center', color: '#6b7280', marginTop: 40 }}>Loading...</Text> : (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 14 }}>
              {m.logoUrl ? <Image source={{ uri: m.logoUrl }} style={{ width: 54, height: 54, borderRadius: 27, marginRight: 12 }} /> : <Text style={{ fontSize: 36, marginRight: 12 }}>🏪</Text>}
              <View style={{ flex: 1 }}><Text style={{ fontSize: 18, fontWeight: '800' }}>{m.shopName}</Text><Text style={{ color: '#6b7280' }}>{m.category} · {m.area}</Text></View>
            </View>

            <Card style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 2, borderColor: m.isActive ? '#22c55e' : '#e5e7eb' }}>
              <View style={{ flex: 1, paddingRight: 10 }}>
                <Text style={{ fontSize: 22, fontWeight: '900' }}>{m.isActive ? '🟢 Active' : '🔴 Inactive'}</Text>
                <Text style={{ color: '#6b7280', marginTop: 2 }}>{m.isActive ? 'Shop live hai. Customer pre-order kar sakte hain.' : 'Shop offline hai. Orders lene ke liye Active karein.'}</Text>
              </View>
              <Switch value={m.isActive} onValueChange={toggle} disabled={busy} trackColor={{ true: '#22c55e', false: '#d1d5db' }} thumbColor="#fff" style={{ transform: [{ scaleX: 1.3 }, { scaleY: 1.3 }] }} />
            </Card>

            <View style={{ flexDirection: 'row', marginBottom: 12 }}>
              <TouchableOpacity onPress={goOrders} style={{ flex: 1, marginRight: 6 }}><Card style={{ marginBottom: 0 }}><Text style={{ fontSize: 30, fontWeight: '900', color: '#ea580c' }}>{d.pending}</Text><Text style={{ color: '#6b7280' }}>Naye orders</Text></Card></TouchableOpacity>
              <Card style={{ flex: 1, marginLeft: 6, marginBottom: 0 }}><Text style={{ fontSize: 30, fontWeight: '900' }}>{d.today}</Text><Text style={{ color: '#6b7280' }}>Aaj ke orders</Text></Card>
            </View>
            <View style={{ flexDirection: 'row', marginBottom: 12 }}>
              <TouchableOpacity onPress={goProducts} style={{ flex: 1, marginRight: 6 }}><Card style={{ marginBottom: 0 }}><Text style={{ fontSize: 30, fontWeight: '900' }}>{d.products}</Text><Text style={{ color: '#6b7280' }}>Products</Text></Card></TouchableOpacity>
              <Card style={{ flex: 1, marginLeft: 6, marginBottom: 0 }}><Text style={{ fontSize: 22, fontWeight: '900', color: theme.primary }}>{inr(d.unpaidNet)}</Text><Text style={{ color: '#6b7280' }}>Payout pending</Text></Card>
            </View>
            {d.products === 0 && <Card style={{ backgroundColor: '#fefce8' }}><Text>Abhi koi product nahi hai. Products tab me jaake add karein.</Text></Card>}
            <Card style={{ backgroundColor: '#f0fdf4' }}>
              <Text style={{ fontWeight: '700', marginBottom: 4 }}>💡 Tip</Text>
              <Text style={{ color: '#374151' }}>Koi cheez khatam ho jaye to Products me "Khatam" dabayein, taaki customer khaali haath na aaye.</Text>
            </Card>
            <Btn kind="outline" title="Logout" onPress={() => Alert.alert('Logout', 'Logout karna hai?', [{ text: 'No' }, { text: 'Yes', onPress: onLogout }])} style={{ marginTop: 8 }} />
          </>
        )}
      </ScrollView>
    </View>
  );
}
