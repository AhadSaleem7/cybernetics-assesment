import React from 'react';
import { Tabs } from 'expo-router';

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: '#4f46e5',
        headerStyle: { backgroundColor: '#ffffff' },
        headerTitleStyle: { fontWeight: '700', color: '#0f172a' },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Inventory' }} />
      <Tabs.Screen name="tasks" options={{ title: 'Tasks & Upload' }} />
      <Tabs.Screen name="payments" options={{ title: 'Billing' }} />
      <Tabs.Screen name="alerts" options={{ title: 'Alerts & Profile' }} />
    </Tabs>
  );
}
