import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, Image, Alert, Linking, KeyboardAvoidingView, Platform } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Header, Card, Btn, Field, Row, ImageField, inr } from '../shared/ui';
import { api, toForm } from '../shared/api';

export default function CheckoutScreen({ shop, products, cart, onBack, onDone }) {
  const [info, setInfo] = useState(null);
  const [utr, setUtr] = useState('');
  const [shot, setShot] = useState(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  useEffect(() => { api('GET', '/customer/payment-info').then(setInfo).catch((e) => Alert.alert('Oops', e.message)); }, []);

  const lines = Object.keys(cart).map((id) => ({ id, name: products[id].name, price: products[id].sellingRate, qty: cart[id] }));
  const itemTotal = lines.reduce((t, l) => t + l.price * l.qty, 0);
  const tax = info ? itemTotal * info.customerTaxPercent / 100 : 0;
  const fee = info ? info.convenienceFee : 0;
  const grand = itemTotal + tax + fee;

  const place = async () => {
    try {
      setBusy(true);
      const form = toForm({ merchantId: shop._id, utr: utr.trim(), items: JSON.stringify(lines.map((l) => ({ productId: l.id, qty: l.qty }))) }, { screenshot: shot });
      const r = await api('POST', '/customer/orders', form, true);
      Alert.alert('Order placed ✅', `Order #${r.orderNo} bhej diya gaya. Payment verify hote hi shop ko dikhega.`, [{ text: 'OK', onPress: onDone }]);
    } catch (e) { Alert.alert('Oops', e.message); } finally { setBusy(false); }
  };
  const copy = async () => { await Clipboard.setStringAsync(info.upiId); setCopied(true); setTimeout(() => setCopied(false), 1500); };
  const upiUrl = info && info.upiId ? `upi://pay?pa=${encodeURIComponent(info.upiId)}&pn=Fastaa&am=${grand.toFixed(2)}&cu=INR&tn=${encodeURIComponent('Fastaa order')}` : null;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Header title="Checkout" subtitle="Customer" onBack={onBack} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <Card>
          <Text style={{ fontWeight: '800', marginBottom: 6 }}>{shop.shopName} — aapka bill</Text>
          {lines.map((l) => <Row key={l.id} label={`${l.qty} × ${l.name}`} value={inr(l.price * l.qty)} />)}
          <View style={{ borderTopWidth: 1, borderTopColor: '#e5e7eb', marginTop: 8, paddingTop: 8 }}>
            <Row label="Item Total" value={inr(itemTotal)} />
            {info && info.customerTaxPercent > 0 ? <Row label={`Tax (${info.customerTaxPercent}%)`} value={inr(tax)} /> : null}
            {info && fee > 0 ? <Row label="Convenience Fee" value={inr(fee)} /> : null}
            <Row label="Grand Total" value={inr(grand)} bold />
          </View>
          <Text style={{ color: '#6b7280', fontSize: 12, marginTop: 8 }}>🏪 Pickup order: payment ke baad shop pack karega, "Ready" hote hi aap dukan se utha lo. Delivery nahi hai.</Text>
        </Card>

        <Card>
          <Text style={{ fontWeight: '800' }}>Fastaa ko {inr(grand)} pay karein</Text>
          <Text style={{ color: '#6b7280', fontSize: 12, marginBottom: 10 }}>QR scan ya UPI se payment karein, phir niche UTR aur screenshot daalein.</Text>
          {!info ? <Text>Loading payment details...</Text> : (
            <>
              {info.qrUrl ? <Image source={{ uri: info.qrUrl }} style={{ width: 220, height: 220, alignSelf: 'center', borderRadius: 10 }} resizeMode="contain" /> : <Text style={{ color: '#dc2626' }}>Admin ne abhi QR code upload nahi kiya hai.</Text>}
              {info.upiId ? (
                <>
                  <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#f3f4f6', borderRadius: 10, padding: 10, marginTop: 12 }}>
                    <View style={{ flex: 1 }}><Text style={{ color: '#6b7280', fontSize: 12 }}>Fastaa UPI ID</Text><Text style={{ fontWeight: '800' }} selectable>{info.upiId}</Text></View>
                    <Btn small title={copied ? 'Copied ✓' : 'Copy'} onPress={copy} />
                  </View>
                  <Btn kind="outline" title="Open UPI App" onPress={() => Linking.openURL(upiUrl).catch(() => Alert.alert('UPI', 'UPI app nahi mila. QR scan ya UPI ID copy karein.'))} style={{ marginTop: 8 }} />
                </>
              ) : null}
              {(info.bankName || info.accountNo) ? (
                <View style={{ backgroundColor: '#f9fafb', borderRadius: 10, padding: 10, marginTop: 12 }}>
                  <Text style={{ fontWeight: '700', marginBottom: 2 }}>Bank Transfer</Text>
                  <Text>Bank: {info.bankName}</Text><Text selectable>A/C No: {info.accountNo}</Text><Text selectable>IFSC: {info.ifsc}</Text>
                </View>
              ) : null}
            </>
          )}
        </Card>

        <Card>
          <Text style={{ fontWeight: '800', marginBottom: 8 }}>Payment ke baad yahan confirm karein</Text>
          <Field label="12-digit UPI UTR Number" value={utr} onChangeText={setUtr} keyboardType="number-pad" maxLength={12} placeholder="123456789012" />
          <ImageField label="Payment Screenshot" value={shot} onPick={setShot} />
          <Btn title={`Place Order · ${inr(grand)}`} onPress={place} loading={busy} disabled={!info} />
        </Card>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
