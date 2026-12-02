import React, { useEffect, useState } from 'react';
import { View, StatusBar, ActivityIndicator, BackHandler } from 'react-native';
import { theme, TabBar } from './src/shared/ui';
import { loadToken, setToken, setAuthFailHandler } from './src/shared/api';
import LoginScreen from './src/screens/LoginScreen';
import DashboardScreen from './src/screens/DashboardScreen';
import PaymentsScreen from './src/screens/PaymentsScreen';
import PayoutsScreen from './src/screens/PayoutsScreen';
import SettingsScreen from './src/screens/SettingsScreen';

theme.primary = '#4f46e5';
theme.light = '#e0e7ff';

const TABS = [
  { key: 'dashboard', label: 'Dashboard', icon: '📊' }, { key: 'payments', label: 'Payments', icon: '✅' },
  { key: 'payouts', label: 'Payouts', icon: '💸' }, { key: 'settings', label: 'Settings', icon: '⚙️' },
];

export default function App() {
  const [ready, setReady] = useState(false);
  const [authed, setAuthed] = useState(false);
  const [tab, setTab] = useState('dashboard');
  useEffect(() => {
    setAuthFailHandler(() => setAuthed(false));
    loadToken().then((t) => { setAuthed(!!t); setReady(true); });
  }, []);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { if (authed && tab !== 'dashboard') { setTab('dashboard'); return true; } return false; });
    return () => sub.remove();
  }, [authed, tab]);
  const logout = async () => { await setToken(null); setTab('dashboard'); setAuthed(false); };

  if (!ready) return <View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator size="large" color={theme.primary} /></View>;
  return (
    <View style={{ flex: 1, backgroundColor: '#f9fafb' }}>
      <StatusBar barStyle="light-content" backgroundColor={theme.primary} />
      {!authed ? <LoginScreen onAuthed={() => setAuthed(true)} /> : (
        <>
          <View style={{ flex: 1 }}>
            {tab === 'dashboard' && <DashboardScreen onLogout={logout} />}
            {tab === 'payments' && <PaymentsScreen />}
            {tab === 'payouts' && <PayoutsScreen />}
            {tab === 'settings' && <SettingsScreen />}
          </View>
          <TabBar tabs={TABS} active={tab} onChange={setTab} />
        </>
      )}
    </View>
  );
}
