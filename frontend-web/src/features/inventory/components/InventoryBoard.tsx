'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'next/navigation';
import { Upload, ExternalLink, Plus, Minus, Search, ShieldAlert } from 'lucide-react';
import { apiRequest } from '@/lib/apiClient';
import { env } from '@/lib/env';
import { useAuth } from '@/components/providers/AuthProvider';
import { InventoryItem } from '@/types';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { formatCurrency } from '@/lib/utils';

interface InventoryResponse {
  success: boolean;
  items: InventoryItem[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export function InventoryBoard() {
  const { user, token } = useAuth();
  const searchParams = useSearchParams();
  const deniedAdmin = searchParams.get('denied') === 'admin';

  const [items, setItems] = useState<InventoryItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Create form state
  const [showForm, setShowForm] = useState(false);
  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Electronics');
  const [quantity, setQuantity] = useState('25');
  const [minThreshold, setMinThreshold] = useState('10');
  const [unitPrice, setUnitPrice] = useState('499');

  const fetchInventory = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        limit: '20',
        ...(search ? { search } : {}),
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(categoryFilter ? { category: categoryFilter } : {}),
      });
      const res = await apiRequest<InventoryResponse>(`/inventory?${qs.toString()}`);
      setItems(res.items);
      setTotal(res.pagination.total);
      setTotalPages(res.pagination.totalPages);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load inventory');
    } finally {
      setLoading(false);
    }
  }, [token, page, search, statusFilter, categoryFilter]);

  useEffect(() => {
    fetchInventory();
  }, [fetchInventory]);

  useEffect(() => {
    const handler = (e: Event) => {
      const evt = (e as CustomEvent).detail;
      if (evt?.type === 'INVENTORY_UPDATED' || evt?.type === 'LOW_STOCK_ALERT') {
        fetchInventory();
      }
    };
    window.addEventListener('stockflow:realtime', handler);
    return () => window.removeEventListener('stockflow:realtime', handler);
  }, [fetchInventory]);

  async function handleCreateItem(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/inventory', {
        method: 'POST',
        body: JSON.stringify({
          sku,
          name,
          category,
          quantity: Number(quantity),
          minThreshold: Number(minThreshold),
          unitPrice: Number(unitPrice),
        }),
      });
      setSku('');
      setName('');
      setShowForm(false);
      fetchInventory();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create item');
    }
  }

  async function handleAdjustStock(itemId: string, delta: number) {
    try {
      await apiRequest(`/inventory/${itemId}/adjust`, {
        method: 'PATCH',
        body: JSON.stringify({ delta }),
      });
      fetchInventory();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Stock adjustment failed');
    }
  }

  async function handleFileUpload(itemId: string, file: File | null) {
    if (!file) return;
    setError(null);
    const form = new FormData();
    form.append('file', file);
    form.append('entityType', 'INVENTORY');
    form.append('entityId', itemId);

    try {
      await apiRequest('/uploads', {
        method: 'POST',
        body: form,
      });
      fetchInventory();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed (Max 5MB PDF/JPG/PNG)');
    }
  }

  async function handleOpenAttachment(s3Key: string) {
    try {
      const res = await apiRequest<{ success: boolean; data: { url: string } }>(
        `/uploads/presigned?key=${encodeURIComponent(s3Key)}`
      );
      const targetUrl = res.data.url.startsWith('http')
        ? res.data.url
        : `${env.NEXT_PUBLIC_API_URL.replace('/api/v1', '')}${res.data.url}&token=${encodeURIComponent(token || '')}`;
      window.open(targetUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not fetch pre-signed URL');
    }
  }

  const canWrite = user?.role === 'ADMIN' || user?.role === 'STAFF';

  return (
    <div className="space-y-6">
      {deniedAdmin && (
        <div className="flex items-center gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <ShieldAlert className="h-5 w-5 text-rose-600" />
          <span>
            Access Blocked: Only <strong>ADMIN</strong> accounts can view the Admin Analytics route.
          </span>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Inventory Catalog</h1>
          <p className="text-sm text-slate-500">
            Showing {items.length} of {total.toLocaleString()} DynamoDB SKUs (Page {page} of{' '}
            {totalPages})
          </p>
        </div>
        {canWrite && (
          <Button onClick={() => setShowForm((v) => !v)}>
            {showForm ? 'Close Form' : '+ Add Inventory SKU'}
          </Button>
        )}
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
          {error}
        </div>
      )}

      {showForm && canWrite && (
        <Card>
          <form onSubmit={handleCreateItem} className="grid gap-4 sm:grid-cols-3">
            <Input label="SKU" placeholder="SF-2048" value={sku} onChange={(e) => setSku(e.target.value)} required />
            <Input label="Item Name" placeholder="Barcode Scanner" value={name} onChange={(e) => setName(e.target.value)} required />
            <div className="space-y-1">
              <label className="block text-sm font-medium text-slate-700">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {['Electronics', 'Hardware', 'Packaging', 'Office', 'Safety'].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <Input label="Quantity" type="number" min="0" value={quantity} onChange={(e) => setQuantity(e.target.value)} required />
            <Input label="Min Threshold" type="number" min="0" value={minThreshold} onChange={(e) => setMinThreshold(e.target.value)} required />
            <Input label="Unit Price (INR)" type="number" min="0" value={unitPrice} onChange={(e) => setUnitPrice(e.target.value)} required />
            <div className="sm:col-span-3 flex justify-end">
              <Button type="submit">Save Inventory Item</Button>
            </div>
          </form>
        </Card>
      )}

      <Card className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-4">
          <div className="relative sm:col-span-2">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search by SKU, name, or category..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="">All Statuses</option>
            <option value="IN_STOCK">IN_STOCK</option>
            <option value="LOW_STOCK">LOW_STOCK</option>
            <option value="OUT_OF_STOCK">OUT_OF_STOCK</option>
          </select>
          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="">All Categories</option>
            {['Electronics', 'Hardware', 'Packaging', 'Office', 'Safety'].map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-3 py-3">SKU</th>
                <th className="px-3 py-3">Name</th>
                <th className="px-3 py-3">Category</th>
                <th className="px-3 py-3">Qty</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3">Price</th>
                <th className="px-3 py-3">Private S3 Invoice</th>
                {canWrite && <th className="px-3 py-3 text-right">Stock</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-3 py-8 text-center text-slate-500">
                    Loading inventory...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-3 py-8 text-center text-slate-500">
                    No matching inventory records.
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr key={item.itemId} className="hover:bg-slate-50/70">
                    <td className="px-3 py-3 font-mono text-xs text-slate-600">{item.sku}</td>
                    <td className="px-3 py-3 font-medium text-slate-900">{item.name}</td>
                    <td className="px-3 py-3 text-slate-600">{item.category}</td>
                    <td className="px-3 py-3 font-semibold">{item.quantity}</td>
                    <td className="px-3 py-3">
                      <Badge
                        tone={
                          item.status === 'IN_STOCK'
                            ? 'success'
                            : item.status === 'LOW_STOCK'
                              ? 'warning'
                              : 'danger'
                        }
                      >
                        {item.status}
                      </Badge>
                    </td>
                    <td className="px-3 py-3 text-slate-700">{formatCurrency(item.unitPrice)}</td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2">
                        {item.attachmentKey && (
                          <button
                            onClick={() => handleOpenAttachment(item.attachmentKey!)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            View Signed
                          </button>
                        )}
                        {canWrite && (
                          <label className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-200 px-2 py-1 text-xs text-slate-600 hover:bg-slate-100">
                            <Upload className="h-3 w-3" />
                            Upload
                            <input
                              type="file"
                              accept=".pdf,.jpg,.jpeg,.png"
                              className="hidden"
                              onChange={(e) =>
                                handleFileUpload(item.itemId, e.target.files?.[0] || null)
                              }
                            />
                          </label>
                        )}
                      </div>
                    </td>
                    {canWrite && (
                      <td className="px-3 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => handleAdjustStock(item.itemId, -5)}
                            disabled={item.quantity < 5}
                          >
                            <Minus className="h-3 w-3" />5
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => handleAdjustStock(item.itemId, 5)}
                          >
                            <Plus className="h-3 w-3" />5
                          </Button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between border-t border-slate-200 pt-3">
          <span className="text-xs text-slate-500">
            Page {page} of {totalPages}
          </span>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="secondary"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
