'use client';

import React, { useState, useCallback, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Package,
  ClipboardCheck,
  CreditCard,
  Bell,
  ShieldCheck,
  LogOut,
  Menu,
  X,
  AlertTriangle,
} from 'lucide-react';
import { useAuth } from '@/components/providers/AuthProvider';
import { useRealtimeEvents, RealtimeEventPayload } from '@/hooks/useRealtimeEvents';
import { Badge } from '@/components/ui/Badge';
import { cn } from '@/lib/utils';

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, token, loading, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [liveToast, setLiveToast] = useState<{ title: string; message: string } | null>(null);

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
    }
  }, [loading, user, router]);

  const handleRealtime = useCallback((evt: RealtimeEventPayload) => {
    if (evt.type === 'LOW_STOCK_ALERT') {
      const title = String(evt.payload.title || 'Low Stock Alert');
      const message = String(evt.payload.message || 'An item dropped below threshold.');
      setLiveToast({ title, message });
      setTimeout(() => setLiveToast(null), 6000);
    } else if (evt.type === 'TASK_UPDATED' || evt.type === 'PAYMENT_UPDATED') {
      window.dispatchEvent(new CustomEvent('stockflow:realtime', { detail: evt }));
    }
    if (evt.type === 'INVENTORY_UPDATED' || evt.type === 'NOTIFICATION') {
      window.dispatchEvent(new CustomEvent('stockflow:realtime', { detail: evt }));
    }
  }, []);

  useRealtimeEvents(token, handleRealtime);

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-600 border-t-transparent" />
      </div>
    );
  }

  const navItems = [
    { href: '/inventory', label: 'Inventory (1000+)', icon: Package },
    { href: '/tasks', label: 'Tasks & Sync', icon: ClipboardCheck },
    { href: '/payments', label: 'Razorpay Billing', icon: CreditCard },
    { href: '/notifications', label: 'Notifications', icon: Bell },
    ...(user.role === 'ADMIN'
      ? [{ href: '/admin', label: 'Admin Analytics', icon: ShieldCheck }]
      : []),
  ];

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Sidebar */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 w-64 transform border-r border-slate-200 bg-white transition-transform lg:static lg:translate-x-0',
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
          <Link href="/inventory" className="flex items-center gap-2 font-bold text-slate-900">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-sm text-white">
              SF
            </span>
            <span>StockFlow</span>
          </Link>
          <button className="lg:hidden" onClick={() => setMobileOpen(false)} aria-label="Close menu">
            <X className="h-5 w-5 text-slate-500" />
          </button>
        </div>

        <nav className="space-y-1 p-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                  active
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                )}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="absolute bottom-0 left-0 right-0 border-t border-slate-200 p-4">
          <div className="mb-3 flex items-center justify-between">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-900">{user.name}</p>
              <p className="truncate text-xs text-slate-500">{user.email}</p>
            </div>
            <Badge tone={user.role === 'ADMIN' ? 'info' : 'neutral'}>{user.role}</Badge>
          </div>
          <button
            onClick={() => {
              logout();
              router.replace('/login');
            }}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex flex-1 flex-col min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur lg:px-8">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-sm font-medium text-slate-500">
              AWS Serverless Workspace
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
              Live SSE Connected
            </span>
          </div>
        </header>

        {liveToast && (
          <div className="mx-4 mt-4 flex items-center justify-between rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-amber-900 shadow-sm lg:mx-8">
            <div className="flex items-center gap-3">
              <AlertTriangle className="h-5 w-5 text-amber-600" />
              <div>
                <p className="text-sm font-semibold">{liveToast.title}</p>
                <p className="text-xs">{liveToast.message}</p>
              </div>
            </div>
            <button
              onClick={() => setLiveToast(null)}
              className="text-xs font-medium underline"
            >
              Dismiss
            </button>
          </div>
        )}

        <main className="flex-1 p-4 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
