'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { Bell, CheckCircle2 } from 'lucide-react';
import { apiRequest } from '@/lib/apiClient';
import { useAuth } from '@/components/providers/AuthProvider';
import { NotificationItem } from '@/types';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { formatDateTime } from '@/lib/utils';

export function NotificationsFeed() {
  const { token } = useAuth();
  const [items, setItems] = useState<NotificationItem[]>([]);

  const loadNotifications = useCallback(async () => {
    if (!token) return;
    const res = await apiRequest<{ success: boolean; data: NotificationItem[] }>('/notifications');
    setItems(res.data);
  }, [token]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  useEffect(() => {
    const handler = (e: Event) => {
      const evt = (e as CustomEvent).detail;
      if (evt?.type === 'NOTIFICATION' || evt?.type === 'LOW_STOCK_ALERT') {
        loadNotifications();
      }
    };
    window.addEventListener('stockflow:realtime', handler);
    return () => window.removeEventListener('stockflow:realtime', handler);
  }, [loadNotifications]);

  async function markRead(notifId: string) {
    await apiRequest(`/notifications/${notifId}/read`, { method: 'PATCH' });
    loadNotifications();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">In-App &amp; Email Notifications</h1>
        <p className="text-sm text-slate-500">
          Persisted in DynamoDB and dispatched via Amazon SES alongside real-time SSE alerts.
        </p>
      </div>

      <div className="space-y-3">
        {items.length === 0 ? (
          <Card>
            <p className="text-sm text-slate-500">No notifications yet.</p>
          </Card>
        ) : (
          items.map((n) => (
            <Card key={n.notifId} className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <Bell className="mt-0.5 h-5 w-5 text-indigo-600" />
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-semibold text-slate-900">{n.title}</h2>
                    <Badge
                      tone={
                        n.severity === 'CRITICAL'
                          ? 'danger'
                          : n.severity === 'WARNING'
                            ? 'warning'
                            : 'info'
                      }
                    >
                      {n.severity}
                    </Badge>
                    {n.isRead && <Badge tone="neutral">READ</Badge>}
                  </div>
                  <p className="mt-1 text-sm text-slate-600">{n.message}</p>
                  <p className="mt-1 text-xs text-slate-400">{formatDateTime(n.createdAt)}</p>
                </div>
              </div>
              {!n.isRead && (
                <Button size="sm" variant="secondary" onClick={() => markRead(n.notifId)}>
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Mark Read
                </Button>
              )}
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
