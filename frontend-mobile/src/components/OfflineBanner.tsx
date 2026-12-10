import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useAppContext } from '../hooks/useOfflineSync';

export function OfflineBanner() {
  const { isOnline, pendingSyncCount, lastSyncMessage, syncNow } = useAppContext();

  if (isOnline && pendingSyncCount === 0 && !lastSyncMessage) {
    return null;
  }

  return (
    <View
      style={[
        styles.banner,
        !isOnline ? styles.offline : pendingSyncCount > 0 ? styles.pending : styles.synced,
      ]}
    >
      <Text style={styles.text}>
        {!isOnline
          ? `Offline Mode — Showing cached data (${pendingSyncCount} queued)`
          : lastSyncMessage
            ? lastSyncMessage
            : `${pendingSyncCount} offline change(s) ready to sync`}
      </Text>
      {isOnline && pendingSyncCount > 0 && (
        <TouchableOpacity onPress={syncNow} style={styles.btn}>
          <Text style={styles.btnText}>Sync</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  offline: { backgroundColor: '#fef3c7' },
  pending: { backgroundColor: '#e0e7ff' },
  synced: { backgroundColor: '#d1fae5' },
  text: { fontSize: 12, fontWeight: '600', color: '#1e293b', flex: 1 },
  btn: {
    backgroundColor: '#4f46e5',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    marginLeft: 8,
  },
  btnText: { color: '#ffffff', fontSize: 11, fontWeight: '700' },
});
