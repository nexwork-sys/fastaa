import React, { useEffect, useState } from 'react';
import { View, StatusBar, ActivityIndicator, BackHandler } from 'react-native';
import { theme, TabBar } from './src/shared/ui';
import { loadToken, setToken, setAuthFailHandler } from './src/shared/api';
import AuthScreen from './src/screens/AuthScreen';
import HomeScreen from './src/screens/HomeScreen';
import ShopScreen from './src/screens/ShopScreen';
import CheckoutScreen from './src/screens/CheckoutScreen';
import OrdersScreen from './src/screens/OrdersScreen';

theme.primary = '#ea580c';
theme.light = '#ffedd5';

const TABS = [{ key: 'home', label: 'Shops', icon: '🏠' }, { key: 'orders', label: 'My Orders', icon: '🧾' }];

export default function App() {
  const [ready, setReady] = useState(false);
  const [authed, setAuthed] = useState(false);
  const [tab, setTab] = useState('home');
  const [stack, setStack] = useState([]); // [{name:'shop'|'checkout', ...params}]

  useEffect(() => {
    setAuthFailHandler(() => { setAuthed(false); setStack([]); });
    loadToken().then((t) => { setAuthed(!!t); setReady(true); });
  }, []);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!authed) return false;
      if (stack.length) { setStack((s) => s.slice(0, -1)); return true; }
      if (tab !== 'home') { setTab('home'); return true; }
      return false;
    });
    return () => sub.remove();
  }, [authed, stack, tab]);

  const push = (screen) => setStack((s) => [...s, screen]);
  const back = () => setStack((s) => s.slice(0, -1));
  const logout = async () => { await setToken(null); setStack([]); setTab('home'); setAuthed(false); };

  if (!ready) return <View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator size="large" color={theme.primary} /></View>;
  const top = stack[stack.length - 1];
  return (
    <View style={{ flex: 1, backgroundColor: '#f9fafb' }}>
      <StatusBar barStyle="light-content" backgroundColor={theme.primary} />
      {!authed ? <AuthScreen onAuthed={() => setAuthed(true)} /> : top ? (
        top.name === 'shop'
          ? <ShopScreen id={top.id} onBack={back} onCheckout={(shop, products, cart) => push({ name: 'checkout', shop, products, cart })} />
          : <CheckoutScreen shop={top.shop} products={top.products} cart={top.cart} onBack={back} onDone={() => { setStack([]); setTab('orders'); }} />
      ) : (
        <>
          <View style={{ flex: 1 }}>
            {tab === 'home' ? <HomeScreen onOpenShop={(id) => push({ name: 'shop', id })} onLogout={logout} /> : <OrdersScreen onLogout={logout} />}
          </View>
          <TabBar tabs={TABS} active={tab} onChange={setTab} />
        </>
      )}
    </View>
  );
}
