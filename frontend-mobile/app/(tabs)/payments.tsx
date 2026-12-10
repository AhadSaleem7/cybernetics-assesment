import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { apiFetch } from '../../src/services/api/client';
import { useAppContext } from '../../src/hooks/useOfflineSync';

interface MobilePayment {
  paymentId: string;
  razorpayOrderId: string;
  amountInr: number;
  description: string;
  status: 'CREATED' | 'PAID' | 'FAILED' | 'REFUNDED';
}

export default function MobilePaymentsScreen() {
  const { user, isOnline } = useAppContext();
  const [payments, setPayments] = useState<MobilePayment[]>([]);

  const loadPayments = useCallback(async () => {
    if (!isOnline || user?.role === 'VIEWER') return;
    try {
      const res = await apiFetch<{ success: boolean; data: MobilePayment[] }>('/payments');
      setPayments(res.data);
    } catch {
      // Ignore offline errors
    }
  }, [isOnline, user?.role]);

  useEffect(() => {
    loadPayments();
  }, [loadPayments]);

  async function createOrder() {
    try {
      await apiFetch('/payments/orders', {
        method: 'POST',
        body: JSON.stringify({ amountInr: 1250, description: 'Mobile Restock Order' }),
      });
      loadPayments();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Order failed');
    }
  }

  async function simulate(paymentId: string, outcome: 'SUCCESS' | 'FAILURE') {
    await apiFetch('/payments/verify', {
      method: 'POST',
      body: JSON.stringify({ paymentId, simulateOutcome: outcome }),
    });
    loadPayments();
  }

  return (
    <View style={styles.container}>
      <TouchableOpacity style={styles.createBtn} onPress={createOrder} disabled={!isOnline}>
        <Text style={styles.createText}>+ New Razorpay Test Order (INR 1,250)</Text>
      </TouchableOpacity>

      <FlatList
        data={payments}
        keyExtractor={(p) => p.paymentId}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Text style={styles.order}>{item.razorpayOrderId}</Text>
            <Text style={styles.desc}>{item.description}</Text>
            <Text style={styles.meta}>
              INR {item.amountInr} • {item.status}
            </Text>
            {item.status === 'CREATED' && (
              <View style={styles.row}>
                <TouchableOpacity
                  style={[styles.actBtn, { backgroundColor: '#059669' }]}
                  onPress={() => simulate(item.paymentId, 'SUCCESS')}
                >
                  <Text style={styles.actText}>Success</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.actBtn, { backgroundColor: '#e11d48' }]}
                  onPress={() => simulate(item.paymentId, 'FAILURE')}
                >
                  <Text style={styles.actText}>Simulate Fail</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 14, backgroundColor: '#f8fafc' },
  createBtn: {
    backgroundColor: '#4f46e5',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    marginBottom: 12,
  },
  createText: { color: '#ffffff', fontWeight: '700' },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 4,
  },
  order: { fontSize: 11, color: '#4f46e5', fontWeight: '700' },
  desc: { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  meta: { fontSize: 12, color: '#64748b' },
  row: { flexDirection: 'row', gap: 8, marginTop: 8 },
  actBtn: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 },
  actText: { color: '#ffffff', fontSize: 12, fontWeight: '700' },
});
