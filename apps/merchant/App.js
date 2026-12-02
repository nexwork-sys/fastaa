import React, { useEffect, useState } from 'react';
import { View, StatusBar, ActivityIndicator, BackHandler } from 'react-native';
import { theme, TabBar } from './src/shared/ui';
import { loadToken, setToken, setAuthFailHandler } from './src/shared/api';
import AuthScreen from './src/screens/AuthScreen';
import HomeScreen from './src/screens/HomeScreen';
import ProductsScreen from './src/screens/ProductsScreen';
import OrdersScreen from './src/screens/OrdersScreen';
import EarningsScreen from './src/screens/EarningsScreen';

theme.primary = '#16a34a';
theme.light = '#dcfce7';

const TABS = [
  { key: 'home', label: 'Home', icon: '🏠' }, { key: 'products', label: 'Products', icon: '📦' },
  { key: 'orders', label: 'Orders', icon: '🧾' }, { key: 'earnings', label: 'Earnings', icon: '💰' },
];

export default function App() {
  const [ready, setReady] = useState(false);
  const [authed, setAuthed] = useState(false);
  const [tab, setTab] = useState('home');

  useEffect(() => {
    setAuthFailHandler(() => setAuthed(false));
    loadToken().then((t) => { setAuthed(!!t); setReady(true); });
  }, []);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { if (authed && tab !== 'home') { setTab('home'); return true; } return false; });
    return () => sub.remove();
  }, [authed, tab]);

  const logout = async () => { await setToken(null); setTab('home'); setAuthed(false); };

  if (!ready) return <View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator size="large" color={theme.primary} /></View>;
  return (
    <View style={{ flex: 1, backgroundColor: '#f9fafb' }}>
      <StatusBar barStyle="light-content" backgroundColor={theme.primary} />
      {!authed ? <AuthScreen onAuthed={() => setAuthed(true)} /> : (
        <>
          <View style={{ flex: 1 }}>
            {tab === 'home' && <HomeScreen onLogout={logout} goOrders={() => setTab('orders')} goProducts={() => setTab('products')} />}
            {tab === 'products' && <ProductsScreen />}
            {tab === 'orders' && <OrdersScreen />}
            {tab === 'earnings' && <EarningsScreen />}
          </View>
          <TabBar tabs={TABS} active={tab} onChange={setTab} />
        </>
      )}
    </View>
  );
}
