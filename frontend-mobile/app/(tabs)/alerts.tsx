import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet } from 'react-native';
import { apiFetch } from '../../src/services/api/client';
import { useAppContext } from '../../src/hooks/useOfflineSync';

interface MobileNotif {
  notifId: string;
  title: string;
  message: string;
  severity: string;
}

export default function MobileAlertsScreen() {
  const { user, isOnline, signOut } = useAppContext();
  const [alerts, setAlerts] = useState<MobileNotif[]>([]);

  const loadAlerts = useCallback(async () => {
    if (!isOnline) return;
    try {
      const res = await apiFetch<{ success: boolean; data: MobileNotif[] }>('/notifications');
      setAlerts(res.data);
    } catch {
      // Ignore when offline
    }
  }, [isOnline]);

  useEffect(() => {
    loadAlerts();
  }, [loadAlerts]);

  return (
    <View style={styles.container}>
      <View style={styles.profile}>
        <View>
          <Text style={styles.name}>{user?.name}</Text>
          <Text style={styles.email}>
            {user?.email} ({user?.role})
          </Text>
        </View>
        <TouchableOpacity style={styles.logoutBtn} onPress={signOut}>
          <Text style={styles.logoutText}>Sign Out</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.heading}>Low-Stock &amp; System Notifications</Text>
      <FlatList
        data={alerts}
        keyExtractor={(a) => a.notifId}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Text style={styles.title}>{item.title}</Text>
            <Text style={styles.msg}>{item.message}</Text>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 14, backgroundColor: '#f8fafc' },
  profile: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  name: { fontSize: 16, fontWeight: '700', color: '#0f172a' },
  email: { fontSize: 12, color: '#64748b' },
  logoutBtn: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  logoutText: { fontSize: 12, fontWeight: '600', color: '#334155' },
  heading: { fontSize: 14, fontWeight: '700', color: '#334155', marginBottom: 8 },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  title: { fontSize: 14, fontWeight: '700', color: '#0f172a' },
  msg: { fontSize: 12, color: '#64748b', marginTop: 2 },
});
