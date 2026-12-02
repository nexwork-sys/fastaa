import React, { useState } from 'react';
import { View, Text, ScrollView, Alert } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Header, Card, Btn, Row, Empty, PromptModal, usePolling, inr } from '../shared/ui';
import { api } from '../shared/api';

export default function PayoutsScreen() {
  const [d, setD] = useState(null);
  const [target, setTarget] = useState(null);
  const load = () => api('GET', '/admin/payouts').then(setD);
  usePolling(load, 20000);

  const settle = async (ref) => {
    const t = target; setTarget(null);
    try { const r = await api('POST', '/admin/payouts/settle', { merchantId: t.merchant._id, transactionRef: ref }); Alert.alert('Settled ✅', `${inr(r.netPaid)} (${r.orders} orders) mark paid ho gaya.`); }
    catch (e) { Alert.alert('Oops', e.message); }
    load().catch(() => {});
  };
  return (
    <View style={{ flex: 1 }}>
      <Header title="Payouts" subtitle="Super Admin" />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 30 }}>
        <Text style={{ fontWeight: '800' }}>Merchant Settlements Due ({d ? d.due.length : '…'})</Text>
        <Text style={{ color: '#6b7280', fontSize: 12, marginBottom: 8 }}>Sirf Verified + Completed (pickup ho chuke) orders. Pehle bank/UPI se paisa bhejein, phir Txn Ref daal kar Settle karein.{d && d.liveOrders ? ` (${d.liveOrders} live orders abhi pending hain)` : ''}</Text>
        {d && d.due.length === 0 && <Empty icon="✅" text="Abhi koi payout pending nahi hai." />}
        {d && d.due.map((g) => (
          <Card key={g._id}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <View style={{ flex: 1 }}><Text style={{ fontWeight: '800', fontSize: 16 }}>{g.merchant.shopName}</Text><Text style={{ color: '#6b7280', fontSize: 12 }}>{g.merchant.category} · {g.merchant.mobile}</Text></View>
              <View style={{ alignItems: 'flex-end' }}><Text style={{ color: '#6b7280', fontSize: 11 }}>Net Payable</Text><Text style={{ fontSize: 20, fontWeight: '900', color: '#4f46e5' }}>{inr(g.net)}</Text></View>
            </View>
            <View style={{ borderTopWidth: 1, borderTopColor: '#e5e7eb', marginTop: 8, paddingTop: 8 }}>
              <Row label="Orders" value={String(g.orders)} /><Row label="Gross Sales" value={inr(g.gross)} />
              <Row label="Platform Commission" value={'− ' + inr(g.commission)} color="#dc2626" /><Row label="GST on Commission" value={'− ' + inr(g.gst)} color="#dc2626" /><Row label="TDS" value={'− ' + inr(g.tds)} color="#dc2626" />
            </View>
            <View style={{ backgroundColor: '#f9fafb', borderRadius: 10, padding: 10, marginTop: 8 }}>
              <Text style={{ fontWeight: '700', marginBottom: 2 }}>Bank Details</Text>
              <Text>Name: {g.merchant.bankAccountName}</Text>
              <Text selectable>A/C: {g.merchant.bankAccountNo}  ·  IFSC: {g.merchant.ifsc}</Text>
              {g.merchant.upiId ? <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 2 }}><Text selectable>UPI: {g.merchant.upiId}</Text><Btn small kind="light" title="Copy" onPress={() => Clipboard.setStringAsync(g.merchant.upiId)} /></View> : null}
            </View>
            <Btn title="Mark Paid / Settle" onPress={() => setTarget(g)} style={{ marginTop: 10 }} />
          </Card>
        ))}
        <Text style={{ fontWeight: '800', marginVertical: 8 }}>Payout History</Text>
        {d && d.history.length === 0 && <Text style={{ color: '#9ca3af' }}>No payouts yet.</Text>}
        {d && d.history.map((p) => (
          <Card key={p._id}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text style={{ fontWeight: '700' }}>{p.merchant ? p.merchant.shopName : ''}</Text><Text style={{ fontWeight: '900', color: '#15803d' }}>{inr(p.netPaid)}</Text></View>
            <Text style={{ color: '#6b7280', fontSize: 12 }}>{p.payoutDate} · {p.totalOrders} orders · Gross {inr(p.grossSales)} · Ded. {inr(p.totalDeductions)}</Text>
            <Text style={{ fontSize: 12 }}>Txn Ref: <Text style={{ fontWeight: '700' }}>{p.transactionRef}</Text></Text>
          </Card>
        ))}
      </ScrollView>
      <PromptModal visible={!!target} title="Transaction Ref / UTR" keyboardType="default" placeholder="Payment ka UTR / reference"
        message={target ? `${target.merchant.shopName} ko ${inr(target.net)} bhejne ke baad reference daalein.` : ''}
        onSubmit={settle} onCancel={() => setTarget(null)} />
    </View>
  );
}
