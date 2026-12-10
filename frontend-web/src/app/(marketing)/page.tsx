import Link from 'next/link';
import { ShieldCheck, Zap, Smartphone, Database, FileLock2, CreditCard } from 'lucide-react';

const FEATURES = [
  {
    icon: ShieldCheck,
    title: 'Cognito Email + OTP & RBAC',
    desc: 'Two-step email OTP verification at registration & login with strict Admin/Staff/Viewer isolation.',
  },
  {
    icon: Database,
    title: 'DynamoDB 1,000+ Scale',
    desc: 'Single-table DynamoDB architecture supporting fast search, status filtering, and pagination.',
  },
  {
    icon: Zap,
    title: 'Real-Time SSE Alerts',
    desc: 'Instant low-stock threshold alerts and task status updates without refreshing the page.',
  },
  {
    icon: FileLock2,
    title: 'Private S3 + Pre-signed URLs',
    desc: 'Multer-validated PDF/JPG/PNG uploads (max 5 MB) stored in private S3 with timed signed links.',
  },
  {
    icon: CreditCard,
    title: 'Razorpay Test Checkout',
    desc: 'Full order, payment success, failure simulation, and admin refund flows with audit trails.',
  },
  {
    icon: Smartphone,
    title: 'Offline-First Expo Mobile',
    desc: 'Staff queue stock adjustments & tasks offline on Android and auto-sync when connectivity returns.',
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-950 via-slate-900 to-indigo-950 text-white">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <div className="flex items-center gap-2.5 font-bold text-lg">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500 text-sm">
            SF
          </span>
          StockFlow
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/login"
            className="rounded-lg px-4 py-2 text-sm font-medium text-slate-200 hover:text-white"
          >
            Sign In
          </Link>
          <Link
            href="/register"
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500"
          >
            Get Started
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-16">
        <div className="max-w-3xl space-y-6">
          <span className="inline-flex items-center rounded-full border border-indigo-400/30 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-300">
            100% AWS Serverless • Lambda + DynamoDB + S3 + Cognito
          </span>
          <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">
            Real-Time Task &amp; Inventory Control Across Web &amp; Offline Mobile
          </h1>
          <p className="text-lg text-slate-300">
            Built with Next.js App Router, Expo React Native, and AWS Serverless. Manage 1,200+
            SKUs, track warehouse tasks offline, inspect private S3 invoices, and audit every action.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href="/login"
              className="rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 hover:bg-indigo-500"
            >
              Launch Dashboard (Email + OTP)
            </Link>
            <Link
              href="/register"
              className="rounded-xl border border-slate-700 bg-slate-800/60 px-6 py-3 text-sm font-semibold text-slate-200 hover:bg-slate-800"
            >
              Create New Account
            </Link>
          </div>
        </div>

        <div className="mt-16 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <div
                key={f.title}
                className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 backdrop-blur"
              >
                <Icon className="h-6 w-6 text-indigo-400" />
                <h2 className="mt-4 text-base font-semibold">{f.title}</h2>
                <p className="mt-2 text-sm text-slate-400">{f.desc}</p>
              </div>
            );
          })}
        </div>
      </main>
    </div>
  );
}
