import React, { useState, useCallback } from 'react';
import { View, Text, ScrollView, Image, TouchableOpacity, Alert } from 'react-native';
import { Header, Card, Badge, Btn, Empty, theme, usePolling, inr } from '../shared/ui';
import { api } from '../shared/api';

export default function ShopScreen({ id, onBack, onCheckout }) {
  const [data, setData] = useState(null);
  const [cart, setCart] = useState({});
  const [img, setImg] = useState({});

  const load = useCallback(async () => {
    const d = await api('GET', '/customer/shops/' + id);
    setData(d);
    // keep cart within live stock (stock changes while the customer is browsing)
    setCart((c) => {
      const n = {}; d.products.forEach((p) => { const q = Math.min(c[p._id] || 0, p.quantity); if (q > 0) n[p._id] = q; }); return n;
    });
  }, [id]);
  usePolling(load, 10000);

  if (!data) return <View style={{ flex: 1 }}><Header title="Shop" subtitle="Customer" onBack={onBack} /><Text style={{ textAlign: 'center', color: '#9ca3af', marginTop: 40 }}>Loading...</Text></View>;
  const { shop, products } = data;
  const open = shop.isActive;
  const map = {}; products.forEach((p) => { map[p._id] = p; });
  const chg = (pid, d) => setCart((c) => {
    const q = Math.max(0, Math.min(map[pid].quantity, (c[pid] || 0) + d));
    const n = { ...c }; if (q === 0) delete n[pid]; else n[pid] = q; return n;
  });
  const count = Object.values(cart).reduce((a, b) => a + b, 0);
  const total = Object.keys(cart).reduce((t, k) => t + cart[k] * map[k].sellingRate, 0);

  return (
    <View style={{ flex: 1 }}>
      <Header title={shop.shopName} subtitle="Customer" onBack={onBack} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: count ? 100 : 30 }}>
        <Card style={{ padding: 0, overflow: 'hidden' }}>
          {shop.shopPhotoUrl ? <Image source={{ uri: shop.shopPhotoUrl }} style={{ width: '100%', height: 130 }} /> : null}
          <View style={{ flexDirection: 'row', alignItems: 'center', padding: 12 }}>
            {shop.logoUrl ? <Image source={{ uri: shop.logoUrl }} style={{ width: 44, height: 44, borderRadius: 22, marginRight: 10 }} /> : null}
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: '800', fontSize: 17 }}>{shop.shopName}</Text>
              <Text style={{ color: '#6b7280', fontSize: 12 }}>{shop.category} · {shop.area}{shop.distanceKm != null ? ` · ${shop.distanceKm.toFixed(1)} km away` : ''}</Text>
            </View>
            <Badge text={open ? 'Open' : 'Closed'} bg={open ? '#dcfce7' : '#e5e7eb'} fg={open ? '#166534' : '#4b5563'} />
          </View>
        </Card>
        {!open && <Card style={{ backgroundColor: '#f3f4f6' }}><Text>Yeh shop abhi <Text style={{ fontWeight: '800' }}>Offline / Closed</Text> hai. Aap products dekh sakte hain, par order nahi kar sakte.</Text></Card>}
        {products.length === 0 && <Empty icon="🛍️" text="Is shop ne abhi products add nahi kiye." />}

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
          {products.map((p) => {
            const oos = p.quantity <= 0, q = cart[p._id] || 0;
            const imgs = [p.image1, p.image2].filter(Boolean);
            const cur = imgs[img[p._id] || 0] || imgs[0];
            return (
              <View key={p._id} style={{ width: '48.5%', backgroundColor: '#fff', borderRadius: 12, marginBottom: 12, overflow: 'hidden', elevation: 2, opacity: oos ? 0.7 : 1 }}>
                <View>
                  {cur ? <Image source={{ uri: cur }} style={{ width: '100%', height: 120 }} /> : <View style={{ height: 120, backgroundColor: '#f3f4f6' }} />}
                  {p.discountPercent > 0 && <View style={{ position: 'absolute', top: 6, left: 6 }}><Badge text={`${Number(p.discountPercent).toFixed(0)}% OFF`} bg="#dc2626" fg="#fff" /></View>}
                  {oos && <View style={{ position: 'absolute', bottom: 6, left: 6 }}><Badge text="KHATAM" bg="#111827" fg="#fff" /></View>}
                </View>
                {imgs.length > 1 && (
                  <View style={{ flexDirection: 'row', paddingHorizontal: 8, paddingTop: 6 }}>
                    {imgs.map((u, i) => (
                      <TouchableOpacity key={i} onPress={() => setImg((m) => ({ ...m, [p._id]: i }))}>
                        <Image source={{ uri: u }} style={{ width: 34, height: 34, borderRadius: 6, marginRight: 5, borderWidth: (img[p._id] || 0) === i ? 2 : 1, borderColor: (img[p._id] || 0) === i ? theme.primary : '#e5e7eb' }} />
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
                <View style={{ padding: 8 }}>
                  <Text style={{ fontWeight: '700' }} numberOfLines={2}>{p.name}</Text>
                  <Text><Text style={{ textDecorationLine: 'line-through', color: '#9ca3af', fontSize: 12 }}>{inr(p.mrp)}</Text>  <Text style={{ fontWeight: '800', color: '#15803d' }}>{inr(p.sellingRate)}</Text></Text>
                  <Text style={{ fontSize: 12, color: oos ? '#dc2626' : p.quantity <= 3 ? '#ea580c' : '#6b7280', marginBottom: 6 }}>{oos ? 'Out of stock' : p.quantity <= 3 ? `Sirf ${p.quantity} bacha hai!` : `Qty available: ${p.quantity}`}</Text>
                  {open && !oos && (q === 0
                    ? <Btn small title="ADD" onPress={() => chg(p._id, 1)} />
                    : (
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: theme.primary, borderRadius: 10 }}>
                        <TouchableOpacity onPress={() => chg(p._id, -1)} style={{ paddingHorizontal: 16, paddingVertical: 8 }}><Text style={{ color: '#fff', fontSize: 18, fontWeight: '900' }}>−</Text></TouchableOpacity>
                        <Text style={{ color: '#fff', fontWeight: '900' }}>{q}</Text>
                        <TouchableOpacity onPress={() => chg(p._id, 1)} style={{ paddingHorizontal: 16, paddingVertical: 8 }}><Text style={{ color: '#fff', fontSize: 18, fontWeight: '900' }}>+</Text></TouchableOpacity>
                      </View>
                    ))}
                </View>
              </View>
            );
          })}
        </View>
      </ScrollView>
      {count > 0 && (
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: '#15803d', padding: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View><Text style={{ color: '#dcfce7', fontSize: 12 }}>{count} {count === 1 ? 'item' : 'items'}</Text><Text style={{ color: '#fff', fontSize: 20, fontWeight: '900' }}>{inr(total)}</Text></View>
          <Btn kind="outline" title="Checkout →" style={{ backgroundColor: '#fff' }} onPress={() => onCheckout(shop, map, cart)} />
        </View>
      )}
    </View>
  );
}
