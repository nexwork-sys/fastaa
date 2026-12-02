import React, { useState } from 'react';
import { View, Text, ScrollView, Image, Alert, Modal, TouchableOpacity } from 'react-native';
import { Header, Card, Btn, Badge, Empty, usePolling, inr, fmtTime } from '../shared/ui';
import { api } from '../shared/api';

export default function PaymentsScreen() {
  const [d, setD] = useState(null);
  const [zoom, setZoom] = useState(null);
  const load = () => api('GET', '/admin/payments').then(setD);
  usePolling(load, 10000);
  const act = async (id, action) => {
    try { await api('POST', `/admin/payments/${id}/${action}`, {}); } catch (e) { Alert.alert('Oops', e.message); }
    load().catch(() => {});
  };
  return (
    <View style={{ flex: 1 }}>
      <Header title="Payments" subtitle="Super Admin" />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 30 }}>
        <Text style={{ fontWeight: '800', marginBottom: 8 }}>Pending Verification ({d ? d.pending.length : '…'})</Text>
        {d && d.pending.length === 0 && <Empty icon="🎉" text="Koi payment verify karne ke liye pending nahi hai." />}
        {d && d.pending.map((o) => (
          <Card key={o._id}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <View style={{ flex: 1 }}><Text style={{ fontWeight: '800' }}>Order #{o.orderNo} · {o.merchant ? o.merchant.shopName : ''}</Text>
                <Text style={{ color: '#6b7280', fontSize: 12 }}>{fmtTime(o.createdAt)} · {o.customer ? `${o.customer.name} (${o.customer.mobile})` : ''}</Text></View>
              <Text style={{ fontSize: 18, fontWeight: '900', color: '#4f46e5' }}>{inr(o.grandTotal)}</Text>
            </View>
            <Text style={{ marginTop: 8 }}>UTR: <Text style={{ fontWeight: '800', backgroundColor: '#fef9c3' }} selectable>{o.utr}</Text></Text>
            <Text style={{ color: '#6b7280', fontSize: 12, marginTop: 2 }}>{o.items.map((i) => `${i.qty}× ${i.name}`).join(', ')}</Text>
            {o.paymentScreenshotUrl ? (
              <TouchableOpacity onPress={() => setZoom(o.paymentScreenshotUrl)}>
                <Image source={{ uri: o.paymentScreenshotUrl }} style={{ width: '100%', height: 220, borderRadius: 10, marginTop: 10, backgroundColor: '#f3f4f6' }} resizeMode="contain" />
                <Text style={{ textAlign: 'center', color: '#6b7280', fontSize: 12 }}>Tap to zoom</Text>
              </TouchableOpacity>
            ) : null}
            <View style={{ flexDirection: 'row', marginTop: 10 }}>
              <Btn title="✅ Approve" onPress={() => act(o._id, 'approve')} style={{ flex: 1, marginRight: 8 }} />
              <Btn kind="danger" title="❌ Reject" onPress={() => Alert.alert('Reject payment', 'Is payment ko reject karna hai?', [{ text: 'No' }, { text: 'Reject', style: 'destructive', onPress: () => act(o._id, 'reject') }])} style={{ flex: 1 }} />
            </View>
          </Card>
        ))}
        <Text style={{ fontWeight: '800', marginVertical: 8 }}>Recently Processed</Text>
        {d && d.recent.map((o) => (
          <Card key={o._id} style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ flex: 1 }}><Text style={{ fontWeight: '700' }}>#{o.orderNo} · {o.merchant ? o.merchant.shopName : ''}</Text><Text style={{ color: '#6b7280', fontSize: 12 }}>{o.customer ? o.customer.name : ''} · UTR {o.utr} · {inr(o.grandTotal)}</Text></View>
            <Badge text={o.paymentStatus} bg={o.paymentStatus === 'Verified' ? '#dcfce7' : '#fee2e2'} fg={o.paymentStatus === 'Verified' ? '#166534' : '#b91c1c'} />
          </Card>
        ))}
      </ScrollView>
      <Modal visible={!!zoom} transparent onRequestClose={() => setZoom(null)}>
        <TouchableOpacity activeOpacity={1} onPress={() => setZoom(null)} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', justifyContent: 'center' }}>
          {zoom ? <Image source={{ uri: zoom }} style={{ width: '100%', height: '85%' }} resizeMode="contain" /> : null}
        </TouchableOpacity>
      </Modal>
    </View>
  );
}
