import React, { useState } from 'react';
import { View, Text, ScrollView, Alert } from 'react-native';
import { Header, Card, Badge, Btn, Row, usePolling, inr } from '../shared/ui';
import { api } from '../shared/api';

const Stat = ({ v, l, color, hot }) => (
  <Card style={{ width: '48.5%', marginBottom: 10, borderWidth: hot ? 2 : 0, borderColor: '#fb923c' }}>
    <Text style={{ fontSize: 24, fontWeight: '900', color: color || '#111827' }}>{v}</Text><Text style={{ color: '#6b7280', fontSize: 12 }}>{l}</Text>
  </Card>
);

export default function DashboardScreen({ onLogout }) {
  const [d, setD] = useState(null);
  usePolling(() => api('GET', '/admin/stats').then(setD), 15000);
  return (
    <View style={{ flex: 1 }}>
      <Header title="Dashboard" subtitle="Super Admin" />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 30 }}>
        {!d ? <Text style={{ textAlign: 'center', color: '#9ca3af', marginTop: 40 }}>Loading...</Text> : (
          <>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
              <Stat v={d.pendingPayments} l="Payments to verify" color="#ea580c" hot={d.pendingPayments > 0} />
              <Stat v={inr(d.dueNet)} l={`Merchant payouts due (${d.dueOrders})`} color="#4f46e5" />
              <Stat v={`${d.active}/${d.merchants}`} l="Merchants active / total" />
              <Stat v={d.customers} l="Customers" />
              <Stat v={d.orders} l="Verified orders" />
              <Stat v={inr(d.gmv)} l="Total collected" />
              <Stat v={inr(d.commission + d.fees)} l="Commission + fees" color="#15803d" />
              <Stat v={inr(d.paidOut)} l="Paid to merchants" />
            </View>
            <Card>
              <Row label="GST on commission" value={inr(d.gst)} /><Row label="TDS withheld" value={inr(d.tds)} /><Row label="Tax collected from customers" value={inr(d.tax)} />
            </Card>
            <Text style={{ fontWeight: '800', marginVertical: 8 }}>Merchants</Text>
            {d.merchantList.map((m) => (
              <Card key={m._id} style={{ flexDirection: 'row', alignItems: 'center' }}>
                <View style={{ flex: 1 }}><Text style={{ fontWeight: '700' }}>{m.shopName}</Text><Text style={{ color: '#6b7280', fontSize: 12 }}>{m.category} · {m.area} · {m.mobile}</Text></View>
                <Badge text={m.isActive ? 'Active' : 'Inactive'} bg={m.isActive ? '#dcfce7' : '#e5e7eb'} fg={m.isActive ? '#166534' : '#4b5563'} />
              </Card>
            ))}
            <Btn kind="outline" title="Logout" onPress={() => Alert.alert('Logout', 'Logout karna hai?', [{ text: 'No' }, { text: 'Yes', onPress: onLogout }])} style={{ marginTop: 10 }} />
          </>
        )}
      </ScrollView>
    </View>
  );
}
