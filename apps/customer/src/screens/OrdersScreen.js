import React, { useState } from 'react';
import { View, Text, ScrollView, Linking, Alert } from 'react-native';
import { Header, Card, Row, Btn, Empty, usePolling, inr, fmtTime } from '../shared/ui';
import { api } from '../shared/api';

function Order({ o }) {
  const [bill, setBill] = useState(false);
  const pay = o.paymentStatus, st = o.status, shop = o.merchant || {};
  const left = o.acceptedAt && o.prepTimeMins ? Math.max(0, o.prepTimeMins - Math.floor((Date.now() - new Date(o.acceptedAt).getTime()) / 60000)) : null;
  return (
    <Card>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <View style={{ flex: 1 }}><Text style={{ fontWeight: '800', fontSize: 16 }}>{shop.shopName || 'Shop'}</Text><Text style={{ color: '#6b7280', fontSize: 12 }}>Order #{o.orderNo} · {fmtTime(o.createdAt)}</Text></View>
        <Text style={{ fontWeight: '900', fontSize: 16 }}>{inr(o.grandTotal)}</Text>
      </View>

      {pay === 'Pending Verification' && <View style={{ backgroundColor: '#fefce8', borderColor: '#fde68a', borderWidth: 1, borderRadius: 10, padding: 10, marginTop: 10 }}><Text style={{ color: '#854d0e' }}>⏳ Verifying Payment...</Text></View>}
      {pay === 'Verified' && <View style={{ backgroundColor: '#f0fdf4', borderColor: '#bbf7d0', borderWidth: 1, borderRadius: 10, padding: 10, marginTop: 10 }}><Text style={{ color: '#166534' }}>✅ Payment Verified</Text></View>}
      {pay === 'Rejected' && <View style={{ backgroundColor: '#fef2f2', borderColor: '#fecaca', borderWidth: 1, borderRadius: 10, padding: 10, marginTop: 10 }}><Text style={{ color: '#b91c1c' }}>❌ Payment Rejected. Agar paisa kata hai to Fastaa support se sampark karein (UTR: {o.utr}).</Text></View>}

      {pay === 'Verified' && st === 'Pending' && <View style={{ backgroundColor: '#f3f4f6', borderRadius: 10, padding: 12, marginTop: 8 }}><Text style={{ fontWeight: '600' }}>🕐 Waiting for shop to accept your order...</Text></View>}
      {pay === 'Verified' && st === 'Accepted' && (
        <View style={{ backgroundColor: '#2563eb', borderRadius: 12, padding: 14, marginTop: 8 }}>
          <Text style={{ color: '#fff', fontSize: 18, fontWeight: '900' }}>Order Accepted! Ready in {o.prepTimeMins} mins</Text>
          {left !== null && <Text style={{ color: '#dbeafe', marginTop: 2 }}>Lagbhag {left} min bache hain. Tab tak dukan ke liye nikal sakte hain.</Text>}
        </View>
      )}
      {pay === 'Verified' && st === 'Ready for Pickup' && (
        <View style={{ backgroundColor: '#16a34a', borderRadius: 12, padding: 14, marginTop: 8 }}>
          <Text style={{ color: '#fff', fontSize: 18, fontWeight: '900' }}>🎉 Your order is ready! Ready for Pickup.</Text>
          <Text style={{ color: '#dcfce7', marginTop: 4 }}>Dukan par ye Pickup Code dikhayein:</Text>
          <View style={{ backgroundColor: '#fff', borderRadius: 10, paddingVertical: 8, marginTop: 6, alignItems: 'center' }}><Text style={{ fontSize: 34, fontWeight: '900', letterSpacing: 8, color: '#166534' }}>{o.pickupCode}</Text></View>
          {shop.lat != null && <Btn kind="outline" small title="📍 Dukan ka rasta (Maps)" onPress={() => Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${shop.lat},${shop.lng}`)} style={{ marginTop: 8, backgroundColor: '#fff' }} />}
        </View>
      )}
      {pay === 'Verified' && st === 'Completed' && <View style={{ backgroundColor: '#1f2937', borderRadius: 10, padding: 12, marginTop: 8 }}><Text style={{ color: '#fff', fontWeight: '700' }}>🏁 Order picked up. Thank you!</Text></View>}
      {pay === 'Verified' && st === 'Rejected' && <View style={{ backgroundColor: '#dc2626', borderRadius: 10, padding: 12, marginTop: 8 }}><Text style={{ color: '#fff', fontWeight: '700' }}>Shop ne order reject kar diya. Refund ke liye Fastaa support se sampark karein.</Text></View>}

      <Text onPress={() => setBill(!bill)} style={{ color: '#6b7280', marginTop: 10 }}>{bill ? '▼' : '▶'} View bill</Text>
      {bill && (
        <View style={{ marginTop: 6 }}>
          {o.items.map((it, i) => <Row key={i} label={`${it.qty} × ${it.name}`} value={inr(it.price * it.qty)} />)}
          {o.taxAmount > 0 && <Row label="Tax" value={inr(o.taxAmount)} />}
          {o.convenienceFee > 0 && <Row label="Convenience Fee" value={inr(o.convenienceFee)} />}
          <Row label="Total" value={inr(o.grandTotal)} bold />
          {shop.area ? <Text style={{ color: '#6b7280', fontSize: 12, marginTop: 4 }}>Pickup: {shop.shopName}, {shop.area}</Text> : null}
        </View>
      )}
    </Card>
  );
}

export default function OrdersScreen({ onLogout }) {
  const [list, setList] = useState(null);
  usePolling(() => api('GET', '/customer/orders').then(setList), 5000);
  return (
    <View style={{ flex: 1 }}>
      <Header title="Order Tracking" subtitle="Customer" />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 30 }}>
        <Text style={{ color: '#6b7280', fontSize: 12, marginBottom: 8 }}>🟢 Live · har 5 second me update</Text>
        {!list && <Text style={{ textAlign: 'center', color: '#9ca3af', marginTop: 30 }}>Loading...</Text>}
        {list && list.length === 0 && <Empty icon="🛒" text="Aapne abhi tak koi order nahi diya." />}
        {(list || []).map((o) => <Order key={o._id} o={o} />)}
        <Btn kind="outline" title="Logout" onPress={() => Alert.alert('Logout', 'Logout karna hai?', [{ text: 'No' }, { text: 'Yes', onPress: onLogout }])} style={{ marginTop: 10 }} />
      </ScrollView>
    </View>
  );
}
