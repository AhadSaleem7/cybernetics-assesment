'use client';

import { useEffect, useRef } from 'react';
import { env } from '@/lib/env';

export interface RealtimeEventPayload {
  id: string;
  type: string;
  payload: Record<string, unknown>;
  timestamp: string;
}

export function useRealtimeEvents(
  token: string | null,
  onEvent: (event: RealtimeEventPayload) => void
) {
  const onEventRef = useRef(onEvent);
  onEventRef.current = onEvent;

  useEffect(() => {
    if (!token) return;

    const url = `${env.NEXT_PUBLIC_API_URL}/events/stream?token=${encodeURIComponent(token)}`;
    const es = new EventSource(url);

    const eventTypes = [
      'CONNECTED',
      'INVENTORY_UPDATED',
      'LOW_STOCK_ALERT',
      'TASK_UPDATED',
      'PAYMENT_UPDATED',
      'NOTIFICATION',
    ];

    const listeners = eventTypes.map((type) => {
      const handler = (msg: MessageEvent) => {
        try {
          const parsed = JSON.parse(msg.data) as RealtimeEventPayload;
          onEventRef.current(parsed);
        } catch {
          // Ignore malformed event payload
        }
      };
      es.addEventListener(type, handler);
      return { type, handler };
    });

    return () => {
      for (const { type, handler } of listeners) {
        es.removeEventListener(type, handler);
      }
      es.close();
    };
  }, [token]);
}
