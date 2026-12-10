'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { apiRequest } from '@/lib/apiClient';
import { registerSchema, otpSchema } from '../schemas';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

export function RegisterOtpForm() {
  const router = useRouter();
  const [step, setStep] = useState<'FORM' | 'OTP'>('FORM');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'ADMIN' | 'STAFF' | 'VIEWER'>('STAFF');
  const [otp, setOtp] = useState('');
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const parsed = registerSchema.safeParse({ name, email, password, role });
    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }

    setBusy(true);
    try {
      const res = await apiRequest<{ success: boolean; data: { devOtpHint?: string } }>(
        '/auth/register',
        {
          method: 'POST',
          body: JSON.stringify({ name, email, password, role }),
        }
      );
      setDevOtpHint(res.data.devOtpHint || null);
      setStep('OTP');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyRegistration(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const parsed = otpSchema.safeParse({ otp });
    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }

    setBusy(true);
    try {
      await apiRequest('/auth/verify-registration-otp', {
        method: 'POST',
        body: JSON.stringify({ email, otp }),
      });
      router.push('/login');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'OTP confirmation failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Create StockFlow Account</h1>
        <p className="mt-1 text-sm text-slate-500">
          {step === 'FORM'
            ? 'Cognito email OTP verification is required to activate your account.'
            : `Enter the 6-digit registration code sent to ${email}.`}
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {error}
        </div>
      )}

      {devOtpHint && step === 'OTP' && (
        <div className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs text-indigo-800">
          Local Dev Registration OTP: <span className="font-mono font-bold">{devOtpHint}</span>
        </div>
      )}

      {step === 'FORM' ? (
        <form onSubmit={handleRegister} className="space-y-4">
          <Input
            label="Full Name"
            placeholder="Alex Rivera"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <Input
            label="Email Address"
            type="email"
            placeholder="alex@stockflow.dev"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <Input
            label="Password"
            type="password"
            placeholder="Min 8 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <div className="space-y-1">
            <label className="block text-sm font-medium text-slate-700">Account Role</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as 'ADMIN' | 'STAFF' | 'VIEWER')}
              className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            >
              <option value="STAFF">STAFF (Warehouse / Mobile Sync)</option>
              <option value="ADMIN">ADMIN (Shop Owner + Analytics)</option>
              <option value="VIEWER">VIEWER (Read-Only Auditor)</option>
            </select>
          </div>
          <Button type="submit" disabled={busy} className="w-full">
            {busy ? 'Creating Account...' : 'Register & Send OTP'}
          </Button>
        </form>
      ) : (
        <form onSubmit={handleVerifyRegistration} className="space-y-4">
          <Input
            label="6-Digit Registration OTP"
            type="text"
            inputMode="numeric"
            maxLength={6}
            placeholder="123456"
            value={otp}
            onChange={(e) => setOtp(e.target.value)}
            required
          />
          <Button type="submit" disabled={busy} className="w-full">
            {busy ? 'Confirming Email...' : 'Verify Email & Continue'}
          </Button>
        </form>
      )}

      <p className="text-center text-xs text-slate-500">
        Already verified?{' '}
        <Link href="/login" className="font-medium text-indigo-600 hover:underline">
          Sign In
        </Link>
      </p>
    </div>
  );
}
