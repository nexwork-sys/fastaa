import React, { useState, useRef } from 'react';
import { View, Text, ScrollView, Alert, Vibration, Linking } from 'react-native';
import { Header, Card, Btn, Badge, Empty, PromptModal, usePolling, inr, fmtTime } from '../shared/ui';
import { api } from '../shared/api';

const COLORS = { Pending: ['#fef9c3', '#854d0e'], Accepted: ['#dbeafe', '#1e40af'], 'Ready for Pickup': ['#dcfce7', '#166534'], Completed: ['#e5e7eb', '#374151'], Rejected: ['#fee2e2', '#b91c1c'] };

export default function OrdersScreen() {
  const [data, setData] = useState(null);
  const [prompt, setPrompt] = useState(null); // {kind:'accept'|'complete', id}
  const lastPending = useRef(-1);

  const load = async () => {
    const d = await api('GET', '/merchant/orders');
    const p = d.live.filter((o) => o.status === 'Pending').length;
    if (lastPending.current >= 0 && p > lastPending.current) Vibration.vibrate([0, 500, 250, 500]);
    lastPending.current = p;
    setData(d);
  };
  usePolling(load, 5000);

  const act = async (id, action, body) => {
    try { await api('POST', `/merchant/orders/${id}/${action}`, body || {}); }
    catch (e) { Alert.alert('Oops', e.message); }
    load().catch(() => {});
  };
  const submitPrompt = (val) => {
    const { kind, id } = prompt; setPrompt(null);
    if (kind === 'accept') {
      const n = parseInt(val, 10);
      if (!n || n < 1 || n > 240) return Alert.alert('Invalid', '1 se 240 ke beech minutes daalein');
      act(id, 'accept', { prepTimeMins: n });
    } else act(id, 'complete', { code: val });
  };

  const Order = ({ o, live }) => {
    const [bg, fg] = COLORS[o.status];
    return (
      <Card style={o.status === 'Pending' ? { borderWidth: 2, borderColor: '#fb923c' } : null}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <View><Text style={{ fontWeight: '800', fontSize: 16 }}>Order #{o.orderNo}</Text><Text style={{ color: '#6b7280', fontSize: 12 }}>{fmtTime(o.createdAt)}</Text></View>
          <Badge text={o.status + (o.status === 'Accepted' && o.prepTimeMins ? ` · ${o.prepTimeMins} min` : '')} bg={bg} fg={fg} />
        </View>
        <Text style={{ marginTop: 8 }}><Text style={{ fontWeight: '700' }}>{o.customer ? o.customer.name : 'Customer'}</Text>
          {o.customer ? <Text style={{ color: '#2563eb' }} onPress={() => Linking.openURL('tel:' + o.customer.mobile)}>  📞 {o.customer.mobile}</Text> : null}</Text>
        <View style={{ borderTopWidth: 1, borderTopColor: '#e5e7eb', marginTop: 8, paddingTop: 8 }}>
          {o.items.map((it, i) => (
            <View key={i} style={{ flexDirection: 'row', justifyContent: 'space-between', marginVertical: 1 }}>
              <Text>{it.qty} × {it.name}</Text><Text>{inr(it.price * it.qty)}</Text>
            </View>
          ))}
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: '#e5e7eb', marginTop: 6, paddingTop: 6 }}>
          <Text style={{ fontWeight: '800' }}>Item Total</Text><Text style={{ fontWeight: '800' }}>{inr(o.itemTotal)}</Text>
        </View>
        {live && o.status === 'Pending' && (
          <View style={{ flexDirection: 'row', marginTop: 12 }}>
            <Btn title="✅ Accept Order" onPress={() => setPrompt({ kind: 'accept', id: o._id })} style={{ flex: 1, marginRight: 8 }} />
            <Btn kind="danger" title="Reject" onPress={() => Alert.alert('Reject', 'Order reject karna hai?', [{ text: 'No' }, { text: 'Reject', style: 'destructive', onPress: () => act(o._id, 'reject') }])} />
          </View>
        )}
        {live && o.status === 'Accepted' && <Btn title="📦 Ready for Pickup" onPress={() => act(o._id, 'ready')} style={{ marginTop: 12, backgroundColor: '#ea580c' }} />}
        {live && o.status === 'Ready for Pickup' && (
          <>
            <Text style={{ color: '#6b7280', fontSize: 12, marginTop: 10 }}>Customer aaye to uska 4-digit Pickup Code poochhein, phir handover karein.</Text>
            <Btn kind="dark" title="🏁 Handover Done (Enter Pickup Code)" onPress={() => setPrompt({ kind: 'complete', id: o._id })} style={{ marginTop: 6 }} />
          </>
        )}
      </Card>
    );
  };

  return (
    <View style={{ flex: 1 }}>
      <Header title="Live Orders" subtitle="Merchant" />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 30 }}>
        {data && !data.isActive && <Card style={{ backgroundColor: '#fef2f2' }}><Text style={{ color: '#b91c1c' }}>Aap abhi <Text style={{ fontWeight: '800' }}>Inactive</Text> ho, naye orders nahi aayenge. Home se Active karein.</Text></Card>}
        {!data && <Text style={{ textAlign: 'center', color: '#9ca3af', marginTop: 40 }}>Loading...</Text>}
        {data && data.live.length === 0 && <Empty text="Koi live order nahi hai. Naya order aate hi yahan dikhega (phone vibrate karega)." />}
        {data && data.live.map((o) => <Order key={o._id} o={o} live />)}
        {data && data.recent.length > 0 && <Text style={{ fontWeight: '800', color: '#6b7280', marginVertical: 8 }}>Recent</Text>}
        {data && data.recent.map((o) => <Order key={o._id} o={o} />)}
      </ScrollView>
      <PromptModal visible={!!prompt} title={prompt && prompt.kind === 'accept' ? 'Order ready hone me kitni der?' : 'Customer ka Pickup Code'}
        message={prompt && prompt.kind === 'accept' ? 'Kitni der lagegi order pack aur ready hone mein? (in minutes)' : 'Customer ke order screen par 4-digit code dikhega.'}
        placeholder={prompt && prompt.kind === 'accept' ? '15' : '1234'} defaultValue={prompt && prompt.kind === 'accept' ? '15' : ''}
        onSubmit={submitPrompt} onCancel={() => setPrompt(null)} />
    </View>
  );
}
