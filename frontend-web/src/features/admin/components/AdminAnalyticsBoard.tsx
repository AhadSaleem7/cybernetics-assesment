'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { apiRequest } from '@/lib/apiClient';
import { useAuth } from '@/components/providers/AuthProvider';
import { DashboardSummary } from '@/types';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { formatCurrency, formatDateTime } from '@/lib/utils';

function StatusBarChart({
  title,
  counts,
}: {
  title: string;
  counts: Record<string, number>;
}) {
  const entries = Object.entries(counts);
  const maxVal = Math.max(1, ...entries.map(([, v]) => v));

  return (
    <Card className="space-y-4">
      <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
      <div className="space-y-3">
        {entries.length === 0 ? (
          <p className="text-xs text-slate-400">No records</p>
        ) : (
          entries.map(([label, val]) => (
            <div key={label} className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="font-medium text-slate-700">{label}</span>
                <span className="font-semibold text-slate-900">{val}</span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-indigo-600 transition-all"
                  style={{ width: `${Math.round((val / maxVal) * 100)}%` }}
                />
              </div>
            </div>
          ))
        )}
      </div>
    </Card>
  );
}

export function AdminAnalyticsBoard() {
  const { user, token } = useAuth();
  const router = useRouter();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    if (!token || user?.role !== 'ADMIN') return;
    try {
      const res = await apiRequest<{ success: boolean; data: DashboardSummary }>(
        '/admin/dashboard'
      );
      setSummary(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load admin analytics');
    }
  }, [token, user?.role]);

  useEffect(() => {
    if (user && user.role !== 'ADMIN') {
      router.replace('/inventory?denied=admin');
      return;
    }
    loadDashboard();
  }, [user, router, loadDashboard]);

  if (!user || user.role !== 'ADMIN') {
    return (
      <Card>
        <p className="text-sm text-rose-600">Access denied. Redirecting...</p>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <p className="text-sm text-rose-600">{error}</p>
      </Card>
    );
  }

  if (!summary) {
    return (
      <Card>
        <p className="text-sm text-slate-500">Loading Admin Analytics &amp; Audit Logs...</p>
      </Card>
    );
  }

  const maxDaily = Math.max(1, ...summary.dailyActivity.map((d) => d.count));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Admin Analytics &amp; Audit Trail</h1>
        <p className="text-sm text-slate-500">
          Daily activity metrics, status-wise inventory/task breakdowns, and immutable DynamoDB audit logs.
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <p className="text-xs font-medium uppercase text-slate-500">Total Inventory SKUs</p>
          <p className="mt-2 text-3xl font-bold text-slate-900">
            {summary.totals.inventoryCount.toLocaleString()}
          </p>
        </Card>
        <Card>
          <p className="text-xs font-medium uppercase text-slate-500">Low / Out-of-Stock</p>
          <p className="mt-2 text-3xl font-bold text-amber-600">
            {summary.totals.lowStockCount.toLocaleString()}
          </p>
        </Card>
        <Card>
          <p className="text-xs font-medium uppercase text-slate-500">Total Tasks</p>
          <p className="mt-2 text-3xl font-bold text-indigo-600">
            {summary.totals.taskCount.toLocaleString()}
          </p>
        </Card>
        <Card>
          <p className="text-xs font-medium uppercase text-slate-500">Settled Revenue</p>
          <p className="mt-2 text-3xl font-bold text-emerald-600">
            {formatCurrency(summary.totals.totalRevenueInr)}
          </p>
        </Card>
      </div>

      {/* Daily Activity Bar Chart */}
      <Card className="space-y-4">
        <h2 className="text-sm font-semibold text-slate-900">Daily Activity (Last 7 Days)</h2>
        <div className="flex h-44 items-end gap-3 pt-4">
          {summary.dailyActivity.map((day) => {
            const pct = Math.max(6, Math.round((day.count / maxDaily) * 100));
            return (
              <div key={day.date} className="flex flex-1 flex-col items-center gap-2">
                <span className="text-xs font-semibold text-slate-700">{day.count}</span>
                <div className="flex h-28 w-full items-end rounded-lg bg-slate-100 p-1">
                  <div
                    className="w-full rounded-md bg-indigo-600 transition-all"
                    style={{ height: `${pct}%` }}
                  />
                </div>
                <span className="text-[10px] text-slate-500">{day.date.slice(5)}</span>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Status-wise Charts */}
      <div className="grid gap-4 md:grid-cols-3">
        <StatusBarChart title="Inventory by Status" counts={summary.statusBreakdown.inventory} />
        <StatusBarChart title="Tasks by Status" counts={summary.statusBreakdown.tasks} />
        <StatusBarChart title="Payments by Status" counts={summary.statusBreakdown.payments} />
      </div>

      {/* Audit Logs */}
      <Card className="space-y-4">
        <h2 className="text-sm font-semibold text-slate-900">
          DynamoDB Audit Log (Who Changed What, When)
        </h2>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-xs">
            <thead className="bg-slate-50 text-left font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-3 py-2.5">Actor</th>
                <th className="px-3 py-2.5">Role</th>
                <th className="px-3 py-2.5">Action</th>
                <th className="px-3 py-2.5">Entity</th>
                <th className="px-3 py-2.5">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {summary.recentAudits.map((log) => (
                <tr key={log.auditId}>
                  <td className="px-3 py-2.5 font-medium text-slate-800">{log.actorEmail}</td>
                  <td className="px-3 py-2.5">
                    <Badge tone="neutral">{log.actorRole}</Badge>
                  </td>
                  <td className="px-3 py-2.5 font-mono text-indigo-700">{log.action}</td>
                  <td className="px-3 py-2.5 text-slate-600">
                    {log.entityType} ({log.entityId.slice(0, 8)})
                  </td>
                  <td className="px-3 py-2.5 text-slate-500">{formatDateTime(log.timestamp)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
