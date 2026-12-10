'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { apiRequest } from '@/lib/apiClient';
import { useAuth } from '@/components/providers/AuthProvider';
import { PaymentRecord } from '@/types';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { formatCurrency, formatDateTime } from '@/lib/utils';

export function PaymentsBoard() {
  const { user, token } = useAuth();
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [amountInr, setAmountInr] = useState('2500');
  const [description, setDescription] = useState('Vendor Restock Order');
  const [error, setError] = useState<string | null>(null);

  const loadPayments = useCallback(async () => {
    if (!token || user?.role === 'VIEWER') return;
    try {
      const res = await apiRequest<{ success: boolean; data: PaymentRecord[] }>('/payments');
      setPayments(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load payments');
    }
  }, [token, user?.role]);

  useEffect(() => {
    loadPayments();
  }, [loadPayments]);

  useEffect(() => {
    const handler = (e: Event) => {
      const evt = (e as CustomEvent).detail;
      if (evt?.type === 'PAYMENT_UPDATED') {
        loadPayments();
      }
    };
    window.addEventListener('stockflow:realtime', handler);
    return () => window.removeEventListener('stockflow:realtime', handler);
  }, [loadPayments]);

  async function handleCreateOrder(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/payments/orders', {
        method: 'POST',
        body: JSON.stringify({ amountInr: Number(amountInr), description }),
      });
      loadPayments();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create Razorpay test order');
    }
  }

  async function handleSimulate(paymentId: string, outcome: 'SUCCESS' | 'FAILURE') {
    setError(null);
    try {
      await apiRequest('/payments/verify', {
        method: 'POST',
        body: JSON.stringify({
          paymentId,
          simulateOutcome: outcome,
          ...(outcome === 'FAILURE' ? { failureReason: 'Razorpay Sandbox Card Declined' } : {}),
        }),
      });
      loadPayments();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Simulation failed');
    }
  }

  async function handleRefund(paymentId: string) {
    setError(null);
    try {
      await apiRequest(`/payments/${paymentId}/refund`, {
        method: 'POST',
        body: JSON.stringify({ reason: 'Admin issued Razorpay test refund' }),
      });
      loadPayments();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Refund failed');
    }
  }

  if (user?.role === 'VIEWER') {
    return (
      <Card>
        <p className="text-sm text-slate-600">
          Viewer accounts do not have permission to initiate or modify Razorpay payments.
        </p>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Razorpay Test Checkout &amp; Refunds</h1>
        <p className="text-sm text-slate-500">
          Simulate test payment success, card failure, and admin refund workflows with DynamoDB audit logs.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-700">
          {error}
        </div>
      )}

      <Card>
        <form onSubmit={handleCreateOrder} className="grid gap-4 sm:grid-cols-3">
          <Input
            label="Order Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
          />
          <Input
            label="Amount (INR)"
            type="number"
            min="1"
            value={amountInr}
            onChange={(e) => setAmountInr(e.target.value)}
            required
          />
          <div className="flex items-end">
            <Button type="submit" className="w-full">Create Razorpay Test Order</Button>
          </div>
        </form>
      </Card>

      <Card className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500">
            <tr>
              <th className="px-3 py-3">Order ID</th>
              <th className="px-3 py-3">Description</th>
              <th className="px-3 py-3">Amount</th>
              <th className="px-3 py-3">Status</th>
              <th className="px-3 py-3">Details</th>
              <th className="px-3 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {payments.map((p) => (
              <tr key={p.paymentId}>
                <td className="px-3 py-3 font-mono text-xs text-slate-600">{p.razorpayOrderId}</td>
                <td className="px-3 py-3 font-medium text-slate-900">{p.description}</td>
                <td className="px-3 py-3 font-semibold">{formatCurrency(p.amountInr)}</td>
                <td className="px-3 py-3">
                  <Badge
                    tone={
                      p.status === 'PAID'
                        ? 'success'
                        : p.status === 'FAILED'
                          ? 'danger'
                          : p.status === 'REFUNDED'
                            ? 'info'
                            : 'warning'
                    }
                  >
                    {p.status}
                  </Badge>
                </td>
                <td className="px-3 py-3 text-xs text-slate-500">
                  {p.refundId
                    ? `Refund: ${p.refundId}`
                    : p.failureReason || formatDateTime(p.createdAt)}
                </td>
                <td className="px-3 py-3 text-right">
                  <div className="inline-flex gap-2">
                    {p.status === 'CREATED' && (
                      <>
                        <Button size="sm" onClick={() => handleSimulate(p.paymentId, 'SUCCESS')}>
                          Simulate Success
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => handleSimulate(p.paymentId, 'FAILURE')}
                        >
                          Simulate Fail
                        </Button>
                      </>
                    )}
                    {p.status === 'PAID' && user?.role === 'ADMIN' && (
                      <Button size="sm" variant="secondary" onClick={() => handleRefund(p.paymentId)}>
                        Issue Refund
                      </Button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
