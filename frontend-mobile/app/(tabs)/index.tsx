import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  RefreshControl,
} from 'react-native';
import { apiFetch } from '../../src/services/api/client';
import { offlineStorage } from '../../src/services/storage/offlineCache';
import { enqueueOfflineMutation } from '../../src/services/sync/offlineQueue';
import { useAppContext } from '../../src/hooks/useOfflineSync';
import { MobileInventoryItem } from '../../src/types';

export default function MobileInventoryScreen() {
  const { isOnline, refreshQueueCount, lastSyncMessage } = useAppContext();
  const [items, setItems] = useState<MobileInventoryItem[]>([]);
  const [search, setSearch] = useState('');
  const [newSku, setNewSku] = useState('');
  const [newName, setNewName] = useState('');
  const [newQty, setNewQty] = useState('15');
  const [refreshing, setRefreshing] = useState(false);

  const loadInventory = useCallback(async () => {
    const cached = await offlineStorage.getInventoryCache<MobileInventoryItem>();
    if (cached.length > 0 && items.length === 0) {
      setItems(cached);
    }

    if (!isOnline) {
      return;
    }

    try {
      const qs = search ? `?limit=50&search=${encodeURIComponent(search)}` : '?limit=50';
      const res = await apiFetch<{ success: boolean; items: MobileInventoryItem[] }>(
        `/inventory${qs}`
      );
      setItems(res.items);
      if (!search) {
        await offlineStorage.saveInventoryCache(res.items);
      }
    } catch {
      if (cached.length > 0) setItems(cached);
    }
  }, [isOnline, search, items.length]);

  useEffect(() => {
    loadInventory();
  }, [loadInventory, lastSyncMessage]);

  async function onRefresh() {
    setRefreshing(true);
    await loadInventory();
    setRefreshing(false);
  }

  async function handleAddItem() {
    if (!newSku.trim() || !newName.trim()) {
      Alert.alert('Required', 'Enter SKU and item name');
      return;
    }
    const qtyNum = Number(newQty) || 0;
    const offlineClientId = `mob-inv-${Date.now()}`;
    const payload = {
      sku: newSku.trim().toUpperCase(),
      name: newName.trim(),
      category: 'Hardware',
      quantity: qtyNum,
      minThreshold: 10,
      unitPrice: 299,
      offlineClientId,
    };

    if (!isOnline) {
      await enqueueOfflineMutation({
        offlineClientId,
        type: 'CREATE_INVENTORY',
        payload,
      });
      await refreshQueueCount();
      const optimistic: MobileInventoryItem = {
        itemId: offlineClientId,
        ...payload,
        status: qtyNum === 0 ? 'OUT_OF_STOCK' : qtyNum <= 10 ? 'LOW_STOCK' : 'IN_STOCK',
        isOfflinePending: true,
      };
      const updated = [optimistic, ...items];
      setItems(updated);
      await offlineStorage.saveInventoryCache(updated);
      setNewSku('');
      setNewName('');
      Alert.alert('Saved Offline', 'Item queued locally and will auto-sync when online.');
      return;
    }

    try {
      await apiFetch('/inventory', { method: 'POST', body: JSON.stringify(payload) });
      setNewSku('');
      setNewName('');
      loadInventory();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Create failed');
    }
  }

  async function handleAdjust(item: MobileInventoryItem, delta: number) {
    if (!isOnline) {
      const offlineClientId = `mob-adj-${Date.now()}`;
      await enqueueOfflineMutation({
        offlineClientId,
        type: 'ADJUST_STOCK',
        payload: { itemId: item.itemId, delta },
      });
      await refreshQueueCount();
      const updated = items.map((it) =>
        it.itemId === item.itemId
          ? { ...it, quantity: Math.max(0, it.quantity + delta), isOfflinePending: true }
          : it
      );
      setItems(updated);
      await offlineStorage.saveInventoryCache(updated);
      return;
    }

    try {
      await apiFetch(`/inventory/${item.itemId}/adjust`, {
        method: 'PATCH',
        body: JSON.stringify({ delta }),
      });
      loadInventory();
    } catch (err) {
      Alert.alert('Adjust Failed', err instanceof Error ? err.message : 'Error');
    }
  }

  const displayed = search
    ? items.filter(
        (it) =>
          it.name.toLowerCase().includes(search.toLowerCase()) ||
          it.sku.toLowerCase().includes(search.toLowerCase())
      )
    : items;

  return (
    <View style={styles.container}>
      <TextInput
        style={styles.search}
        placeholder="Search SKU or item name (works offline)..."
        value={search}
        onChangeText={setSearch}
      />

      <View style={styles.addBox}>
        <Text style={styles.addTitle}>
          Quick Add SKU ({isOnline ? 'Online -> AWS' : 'Offline Queue'})
        </Text>
        <View style={styles.row}>
          <TextInput
            style={[styles.input, { flex: 1 }]}
            placeholder="SKU"
            value={newSku}
            onChangeText={setNewSku}
          />
          <TextInput
            style={[styles.input, { flex: 2 }]}
            placeholder="Item Name"
            value={newName}
            onChangeText={setNewName}
          />
          <TextInput
            style={[styles.input, { width: 56 }]}
            placeholder="Qty"
            keyboardType="numeric"
            value={newQty}
            onChangeText={setNewQty}
          />
        </View>
        <TouchableOpacity style={styles.addBtn} onPress={handleAddItem}>
          <Text style={styles.addBtnText}>{isOnline ? 'Save to DynamoDB' : 'Queue Offline'}</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={displayed}
        keyExtractor={(it) => it.itemId}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={{ flex: 1 }}>
              <Text style={styles.sku}>
                {item.sku} {item.isOfflinePending ? '• QUEUED OFFLINE' : ''}
              </Text>
              <Text style={styles.name}>{item.name}</Text>
              <Text style={styles.meta}>
                Qty: {item.quantity} • {item.status}
              </Text>
            </View>
            <View style={styles.actions}>
              <TouchableOpacity style={styles.adjBtn} onPress={() => handleAdjust(item, -1)}>
                <Text style={styles.adjText}>-1</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.adjBtn} onPress={() => handleAdjust(item, 1)}>
                <Text style={styles.adjText}>+1</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 14, backgroundColor: '#f8fafc' },
  search: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 10,
  },
  addBox: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 12,
    gap: 8,
  },
  addTitle: { fontSize: 12, fontWeight: '700', color: '#334155' },
  row: { flexDirection: 'row', gap: 8 },
  input: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 6,
    fontSize: 13,
  },
  addBtn: {
    backgroundColor: '#4f46e5',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
  },
  addBtnText: { color: '#ffffff', fontWeight: '700', fontSize: 13 },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    flexDirection: 'row',
    alignItems: 'center',
  },
  sku: { fontSize: 11, fontWeight: '700', color: '#4f46e5' },
  name: { fontSize: 15, fontWeight: '700', color: '#0f172a', marginTop: 2 },
  meta: { fontSize: 12, color: '#64748b', marginTop: 2 },
  actions: { flexDirection: 'row', gap: 6 },
  adjBtn: {
    backgroundColor: '#eef2ff',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  adjText: { color: '#3730a3', fontWeight: '800' },
});
