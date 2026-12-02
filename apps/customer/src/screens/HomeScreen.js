import React, { useState, useCallback } from 'react';
import { View, Text, ScrollView, Image, TouchableOpacity, Alert, RefreshControl } from 'react-native';
import { Header, Card, Pill, Badge, Empty, Btn, theme, getLocation } from '../shared/ui';
import { api } from '../shared/api';
import { CATEGORIES } from '../shared/config';

export default function HomeScreen({ onOpenShop, onLogout }) {
  const [me, setMe] = useState(null);
  const [shops, setShops] = useState(null);
  const [cat, setCat] = useState('All');
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (c = cat) => {
    try {
      const [m, s] = await Promise.all([api('GET', '/customer/me'), api('GET', '/customer/shops' + (c !== 'All' ? '?category=' + encodeURIComponent(c) : ''))]);
      setMe(m); setShops(s);
    } catch (e) { Alert.alert('Oops', e.message); }
  }, [cat]);
  React.useEffect(() => { load(cat); }, [cat]);
  // refresh when the screen comes back (e.g. after viewing a shop) so open/closed status stays fresh
  React.useEffect(() => { const id = setInterval(() => load(cat), 20000); return () => clearInterval(id); }, [cat, load]);

  const refreshLoc = async () => {
    try { setBusy(true); const l = await getLocation(); await api('POST', '/customer/location', l); await load(cat); }
    catch (e) { Alert.alert('Location', e.message); } finally { setBusy(false); }
  };

  return (
    <View style={{ flex: 1 }}>
      <Header title="Nearby Shops" subtitle="Customer" />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 30 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(cat); setRefreshing(false); }} />}>
        <Card style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Text style={{ fontSize: 24, marginRight: 10 }}>📍</Text>
          <View style={{ flex: 1 }}>
            <Text style={{ color: '#6b7280', fontSize: 12 }}>Aapki location</Text>
            <Text style={{ fontWeight: '700' }} numberOfLines={2}>{me ? (me.address || `${(me.lat || 0).toFixed(4)}, ${(me.lng || 0).toFixed(4)}`) : '...'}</Text>
          </View>
          <Btn small kind="light" title="Refresh" onPress={refreshLoc} loading={busy} />
        </Card>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
          {['All', ...CATEGORIES].map((c) => <Pill key={c} text={c} on={cat === c} onPress={() => setCat(c)} />)}
        </ScrollView>
        {!shops && <Text style={{ textAlign: 'center', color: '#9ca3af', marginTop: 30 }}>Loading shops...</Text>}
        {shops && shops.length === 0 && <Empty icon="🏪" text="Is category me abhi koi shop nahi hai." />}
        {(shops || []).map((s) => (
          <TouchableOpacity key={s._id} activeOpacity={0.85} onPress={() => onOpenShop(s._id)} style={{ opacity: s.isActive ? 1 : 0.6 }}>
            <Card style={{ padding: 0, overflow: 'hidden' }}>
              <View style={{ height: 130, backgroundColor: '#ffedd5', justifyContent: 'center', alignItems: 'center' }}>
                {s.shopPhotoUrl ? <Image source={{ uri: s.shopPhotoUrl }} style={{ width: '100%', height: '100%' }} /> : <Text style={{ fontSize: 48 }}>🏪</Text>}
                <View style={{ position: 'absolute', top: 8, right: 8 }}><Badge text={s.isActive ? '● Open' : 'Offline / Closed'} bg={s.isActive ? '#16a34a' : '#374151'} fg="#fff" /></View>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', padding: 12 }}>
                {s.logoUrl ? <Image source={{ uri: s.logoUrl }} style={{ width: 44, height: 44, borderRadius: 22, marginRight: 10 }} /> : <Text style={{ fontSize: 28, marginRight: 10 }}>🏪</Text>}
                <View style={{ flex: 1 }}>
                  <Text style={{ fontWeight: '800', fontSize: 16 }} numberOfLines={1}>{s.shopName}</Text>
                  <Text style={{ color: '#6b7280', fontSize: 12 }} numberOfLines={1}>{s.category} · {s.area}</Text>
                </View>
                {s.distanceKm != null && <Text style={{ color: theme.primary, fontWeight: '700' }}>{s.distanceKm.toFixed(1)} km away</Text>}
              </View>
            </Card>
          </TouchableOpacity>
        ))}
        <Btn kind="outline" title="Logout" onPress={() => Alert.alert('Logout', 'Logout karna hai?', [{ text: 'No' }, { text: 'Yes', onPress: onLogout }])} style={{ marginTop: 10 }} />
      </ScrollView>
    </View>
  );
}
