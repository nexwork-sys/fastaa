import React, { useState } from 'react';
import { View, Text, ScrollView } from 'react-native';
import { Header, Card, Row, Empty, theme, usePolling, inr } from '../shared/ui';
import { api } from '../shared/api';

export default function EarningsScreen() {
  const [d, setD] = useState(null);
  usePolling(() => api('GET', '/merchant/earnings').then(setD), 20000);
  return (
    <View style={{ flex: 1 }}>
      <Header title="Earnings" subtitle="Merchant" />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 30 }}>
        {!d ? <Text style={{ textAlign: 'center', color: '#9ca3af', marginTop: 40 }}>Loading...</Text> : (
          <>
            <View style={{ backgroundColor: theme.primary, borderRadius: 16, padding: 18, marginBottom: 12 }}>
              <Text style={{ color: '#dcfce7' }}>Net Receivable Today</Text>
              <Text style={{ color: '#fff', fontSize: 34, fontWeight: '900' }}>{inr(d.today.net)}</Text>
              <Text style={{ color: '#dcfce7', fontSize: 12 }}>{d.today.orders} completed orders · Gross {inr(d.today.gross)} · Deductions {inr(d.today.deductions)}</Text>
            </View>
            <Card>
              <Text style={{ fontWeight: '800', marginBottom: 6 }}>Pending Settlement ({d.unpaid.orders} orders)</Text>
              <Row label="Gross Sales" value={inr(d.unpaid.gross)} />
              <Row label="Platform Commission" value={'− ' + inr(d.unpaid.commission)} color="#dc2626" />
              <Row label="GST on Commission" value={'− ' + inr(d.unpaid.gst)} color="#dc2626" />
              <Row label="TDS" value={'− ' + inr(d.unpaid.tds)} color="#dc2626" />
              <View style={{ borderTopWidth: 1, borderTopColor: '#e5e7eb', marginTop: 6, paddingTop: 6 }}><Row label="Net Receivable" value={inr(d.unpaid.net)} color="#15803d" bold /></View>
              <Text style={{ color: '#9ca3af', fontSize: 11, marginTop: 6 }}>Lifetime gross: {inr(d.lifetimeGross)}. Sirf Completed (handover ho chuke) orders settle hote hain.</Text>
            </Card>
            <Text style={{ fontWeight: '800', marginVertical: 8 }}>Fastaa se mile payouts</Text>
            {d.payouts.length === 0 && <Empty icon="💸" text="Abhi tak koi payout settle nahi hua." />}
            {d.payouts.map((p) => (
              <Card key={p._id}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text style={{ fontWeight: '800' }}>{p.payoutDate}</Text><Text style={{ fontWeight: '900', color: '#15803d' }}>{inr(p.netPaid)}</Text></View>
                <Text style={{ color: '#6b7280', marginTop: 2 }}>{p.totalOrders} orders · Gross {inr(p.grossSales)} · Deductions {inr(p.totalDeductions)}</Text>
                <Text style={{ marginTop: 2 }}>Txn Ref: <Text style={{ fontWeight: '700' }}>{p.transactionRef}</Text></Text>
              </Card>
            ))}
          </>
        )}
      </ScrollView>
    </View>
  );
}
