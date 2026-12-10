'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { apiRequest } from '@/lib/apiClient';
import { useAuth } from '@/components/providers/AuthProvider';
import { loginSchema, otpSchema } from '../schemas';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { AuthUser } from '@/types';

export function LoginOtpForm() {
  const router = useRouter();
  const { setSession } = useAuth();

  const [step, setStep] = useState<'CREDENTIALS' | 'OTP'>('CREDENTIALS');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [sessionToken, setSessionToken] = useState('');
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleRequestOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }

    setBusy(true);
    try {
      const res = await apiRequest<{
        success: boolean;
        data: { session: string; devOtpHint?: string };
      }>('/auth/login-otp', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setSessionToken(res.data.session);
      setDevOtpHint(res.data.devOtpHint || null);
      setStep('OTP');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login OTP request failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const parsed = otpSchema.safeParse({ otp });
    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }

    setBusy(true);
    try {
      const res = await apiRequest<{
        success: boolean;
        data: { token: string; user: AuthUser };
      }>('/auth/verify-login-otp', {
        method: 'POST',
        body: JSON.stringify({ email, otp, session: sessionToken }),
      });
      setSession(res.data.token, res.data.user);
      router.replace(res.data.user.role === 'ADMIN' ? '/admin' : '/inventory');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'OTP verification failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Sign in with Email + OTP</h1>
        <p className="mt-1 text-sm text-slate-500">
          {step === 'CREDENTIALS'
            ? 'Enter your credentials to receive a 6-digit verification code.'
            : `Enter the 6-digit OTP sent to ${email}.`}
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {error}
        </div>
      )}

      {devOtpHint && step === 'OTP' && (
        <div className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs text-indigo-800">
          Local Dev OTP Code: <span className="font-mono font-bold">{devOtpHint}</span>
        </div>
      )}

      {step === 'CREDENTIALS' ? (
        <form onSubmit={handleRequestOtp} className="space-y-4">
          <Input
            label="Email Address"
            type="email"
            placeholder="admin@stockflow.dev"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <Input
            label="Password"
            type="password"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <Button type="submit" disabled={busy} className="w-full">
            {busy ? 'Sending Email OTP...' : 'Send Login OTP'}
          </Button>

          <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600 space-y-1.5">
            <p className="font-semibold text-slate-700">Seeded Demo Accounts (Password@123):</p>
            <div className="flex flex-wrap gap-1.5">
              {['admin@stockflow.dev', 'staff@stockflow.dev', 'viewer@stockflow.dev'].map((demo) => (
                <button
                  key={demo}
                  type="button"
                  onClick={() => {
                    setEmail(demo);
                    setPassword('Password@123');
                  }}
                  className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] hover:bg-indigo-50"
                >
                  {demo.split('@')[0].toUpperCase()}
                </button>
              ))}
            </div>
          </div>
        </form>
      ) : (
        <form onSubmit={handleVerifyOtp} className="space-y-4">
          <Input
            label="6-Digit Email OTP"
            type="text"
            inputMode="numeric"
            maxLength={6}
            placeholder="123456"
            value={otp}
            onChange={(e) => setOtp(e.target.value)}
            required
          />
          <Button type="submit" disabled={busy} className="w-full">
            {busy ? 'Verifying OTP...' : 'Verify & Sign In'}
          </Button>
          <button
            type="button"
            onClick={() => setStep('CREDENTIALS')}
            className="w-full text-center text-xs text-slate-500 hover:text-slate-700"
          >
            Back to email &amp; password
          </button>
        </form>
      )}

      <p className="text-center text-xs text-slate-500">
        Need an account?{' '}
        <Link href="/register" className="font-medium text-indigo-600 hover:underline">
          Register with Email OTP
        </Link>
      </p>
    </div>
  );
}
