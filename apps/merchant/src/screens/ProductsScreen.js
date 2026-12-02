import React, { useState, useCallback } from 'react';
import { View, Text, ScrollView, Image, Alert, TextInput } from 'react-native';
import { Header, Card, Btn, Field, ImageField, Badge, Empty, theme, usePolling, inr } from '../shared/ui';
import { api, toForm } from '../shared/api';

function ProductRow({ p, onChanged }) {
  const [qty, setQty] = useState(String(p.quantity));
  const [busy, setBusy] = useState(false);
  const save = async (value) => {
    setBusy(true);
    try { await api('PATCH', `/merchant/products/${p._id}/stock`, { quantity: value }); setQty(String(value)); onChanged(); }
    catch (e) { Alert.alert('Error', e.message); } finally { setBusy(false); }
  };
  const del = () => Alert.alert('Delete', `"${p.name}" delete karna hai?`, [{ text: 'No' }, { text: 'Delete', style: 'destructive', onPress: async () => { try { await api('DELETE', `/merchant/products/${p._id}`); onChanged(); } catch (e) { Alert.alert('Error', e.message); } } }]);
  return (
    <Card>
      <View style={{ flexDirection: 'row' }}>
        {[p.image1, p.image2].filter(Boolean).map((u, i) => <Image key={i} source={{ uri: u }} style={{ width: 62, height: 62, borderRadius: 8, marginRight: 6 }} />)}
        <View style={{ flex: 1, marginLeft: 4 }}>
          <Text style={{ fontWeight: '800', fontSize: 15 }} numberOfLines={1}>{p.name}</Text>
          <Text><Text style={{ textDecorationLine: 'line-through', color: '#9ca3af' }}>{inr(p.mrp)}</Text>  <Text style={{ fontWeight: '800', color: theme.primary }}>{inr(p.sellingRate)}</Text></Text>
          <View style={{ flexDirection: 'row', marginTop: 3 }}>
            {p.discountPercent > 0 && <Badge text={`${Number(p.discountPercent).toFixed(0)}% OFF`} bg="#fee2e2" fg="#b91c1c" />}
            {p.quantity <= 0 && <View style={{ marginLeft: 6 }}><Badge text="KHATAM" bg="#1f2937" fg="#fff" /></View>}
          </View>
        </View>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 10 }}>
        <Text style={{ color: '#6b7280', marginRight: 6 }}>Stock</Text>
        <TextInput value={qty} onChangeText={setQty} keyboardType="number-pad" style={{ width: 64, borderWidth: 1, borderColor: '#d1d5db', borderRadius: 8, padding: 6, textAlign: 'center' }} />
        <Btn small title="Update" loading={busy} onPress={() => { const n = parseInt(qty, 10); if (isNaN(n) || n < 0) return Alert.alert('Invalid', 'Sahi quantity daalein'); save(n); }} style={{ marginLeft: 6 }} />
        <Btn small kind="dark" title="Khatam" onPress={() => save(0)} style={{ marginLeft: 6 }} />
        <Btn small kind="danger" title="🗑" onPress={del} style={{ marginLeft: 6 }} />
      </View>
    </Card>
  );
}

export default function ProductsScreen() {
  const [list, setList] = useState(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const blank = { name: '', mrp: '', sellingRate: '', discountPercent: '', quantity: '' };
  const [f, setF] = useState(blank);
  const [i1, setI1] = useState(null);
  const [i2, setI2] = useState(null);
  const load = useCallback(() => api('GET', '/merchant/products').then(setList), []);
  usePolling(load, 20000);

  const setNum = (k) => (v) => setF((p) => {
    const n = { ...p, [k]: v };
    if (k === 'mrp' || k === 'sellingRate') {
      const a = parseFloat(n.mrp), b = parseFloat(n.sellingRate);
      if (a > 0 && b > 0 && b <= a) n.discountPercent = ((a - b) / a * 100).toFixed(2);
    }
    return n;
  });
  const add = async () => {
    try {
      setBusy(true);
      await api('POST', '/merchant/products', toForm(f, { image1: i1, image2: i2 }), true);
      setF(blank); setI1(null); setI2(null); setOpen(false); await load();
      Alert.alert('Done', 'Product add ho gaya');
    } catch (e) { Alert.alert('Oops', e.message); } finally { setBusy(false); }
  };

  return (
    <View style={{ flex: 1 }}>
      <Header title="Products" subtitle="Merchant" />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 30 }} keyboardShouldPersistTaps="handled">
        <Btn kind={open ? 'outline' : 'primary'} title={open ? 'Close' : '➕ Add New Product'} onPress={() => setOpen(!open)} style={{ marginBottom: 12 }} />
        {open && (
          <Card>
            <Field label="Product Name" value={f.name} onChangeText={(v) => setF({ ...f, name: v })} />
            <View style={{ flexDirection: 'row' }}>
              <View style={{ flex: 1, marginRight: 6 }}><Field label="MRP (₹)" value={f.mrp} onChangeText={setNum('mrp')} keyboardType="decimal-pad" /></View>
              <View style={{ flex: 1, marginLeft: 6 }}><Field label="Selling Rate (₹)" value={f.sellingRate} onChangeText={setNum('sellingRate')} keyboardType="decimal-pad" /></View>
            </View>
            <View style={{ flexDirection: 'row' }}>
              <View style={{ flex: 1, marginRight: 6 }}><Field label="Discount %" value={f.discountPercent} onChangeText={(v) => setF({ ...f, discountPercent: v })} keyboardType="decimal-pad" placeholder="auto" /></View>
              <View style={{ flex: 1, marginLeft: 6 }}><Field label="Stock Quantity" value={f.quantity} onChangeText={(v) => setF({ ...f, quantity: v })} keyboardType="number-pad" /></View>
            </View>
            <ImageField label="Product Image 1 (zaroori)" value={i1} onPick={setI1} />
            <ImageField label="Product Image 2" value={i2} onPick={setI2} />
            <Btn title="Add Product" onPress={add} loading={busy} />
          </Card>
        )}
        {list && list.length === 0 && <Empty icon="📦" text="Abhi koi product nahi hai." />}
        {(list || []).map((p) => <ProductRow key={p._id + ':' + p.quantity} p={p} onChanged={load} />)}
      </ScrollView>
    </View>
  );
}
