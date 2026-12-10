import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { apiFetch } from '../../src/services/api/client';
import { offlineStorage } from '../../src/services/storage/offlineCache';
import { enqueueOfflineMutation } from '../../src/services/sync/offlineQueue';
import { useAppContext } from '../../src/hooks/useOfflineSync';
import { MobileTaskItem } from '../../src/types';

export default function MobileTasksScreen() {
  const { isOnline, refreshQueueCount, lastSyncMessage } = useAppContext();
  const [tasks, setTasks] = useState<MobileTaskItem[]>([]);
  const [title, setTitle] = useState('');

  const loadTasks = useCallback(async () => {
    const cached = await offlineStorage.getTasksCache<MobileTaskItem>();
    if (cached.length > 0 && tasks.length === 0) setTasks(cached);
    if (!isOnline) return;
    try {
      const res = await apiFetch<{ success: boolean; items: MobileTaskItem[] }>('/tasks?limit=40');
      setTasks(res.items);
      await offlineStorage.saveTasksCache(res.items);
    } catch {
      if (cached.length > 0) setTasks(cached);
    }
  }, [isOnline, tasks.length]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks, lastSyncMessage]);

  async function addTask() {
    if (!title.trim()) return;
    const offlineClientId = `mob-task-${Date.now()}`;
    const payload = { title: title.trim(), priority: 'HIGH', offlineClientId };

    if (!isOnline) {
      await enqueueOfflineMutation({ offlineClientId, type: 'CREATE_TASK', payload });
      await refreshQueueCount();
      const optimistic: MobileTaskItem = {
        taskId: offlineClientId,
        title: payload.title,
        description: 'Queued offline',
        status: 'PENDING',
        priority: 'HIGH',
        isOfflinePending: true,
      };
      const next = [optimistic, ...tasks];
      setTasks(next);
      await offlineStorage.saveTasksCache(next);
      setTitle('');
      return;
    }

    await apiFetch('/tasks', { method: 'POST', body: JSON.stringify(payload) });
    setTitle('');
    loadTasks();
  }

  async function uploadProof(taskId: string) {
    if (!isOnline) {
      Alert.alert('Offline', 'Reconnect to upload PDF/JPG/PNG documents to Private S3.');
      return;
    }
    const picked = await DocumentPicker.getDocumentAsync({
      type: ['application/pdf', 'image/jpeg', 'image/png'],
    });
    if (picked.canceled || !picked.assets[0]) return;

    const file = picked.assets[0];
    if (file.size && file.size > 5 * 1024 * 1024) {
      Alert.alert('Too Large', 'Max allowed file size is 5 MB.');
      return;
    }

    const form = new FormData();
    form.append('entityType', 'TASK');
    form.append('entityId', taskId);
    form.append('file', {
      uri: file.uri,
      name: file.name,
      type: file.mimeType || 'application/pdf',
    } as unknown as Blob);

    try {
      await apiFetch('/uploads', { method: 'POST', body: form });
      Alert.alert('Uploaded', 'Attachment stored in Private S3 bucket.');
      loadTasks();
    } catch (err) {
      Alert.alert('Upload Failed', err instanceof Error ? err.message : 'Error');
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.addRow}>
        <TextInput
          style={styles.input}
          placeholder="New task title (works offline)..."
          value={title}
          onChangeText={setTitle}
        />
        <TouchableOpacity style={styles.btn} onPress={addTask}>
          <Text style={styles.btnText}>{isOnline ? 'Add' : 'Queue'}</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={tasks}
        keyExtractor={(t) => t.taskId}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Text style={styles.title}>{item.title}</Text>
            <Text style={styles.meta}>
              {item.status} • {item.priority}
              {item.isOfflinePending ? ' • OFFLINE QUEUED' : ''}
            </Text>
            <TouchableOpacity style={styles.uploadBtn} onPress={() => uploadProof(item.taskId)}>
              <Text style={styles.uploadText}>
                {item.attachmentKey ? 'Replace S3 Proof (PDF/IMG)' : 'Upload S3 Proof (<=5MB)'}
              </Text>
            </TouchableOpacity>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 14, backgroundColor: '#f8fafc' },
  addRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  input: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  btn: {
    backgroundColor: '#4f46e5',
    borderRadius: 10,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  btnText: { color: '#ffffff', fontWeight: '700' },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 6,
  },
  title: { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  meta: { fontSize: 12, color: '#64748b' },
  uploadBtn: {
    alignSelf: 'flex-start',
    backgroundColor: '#eef2ff',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    marginTop: 4,
  },
  uploadText: { color: '#3730a3', fontSize: 12, fontWeight: '600' },
});
