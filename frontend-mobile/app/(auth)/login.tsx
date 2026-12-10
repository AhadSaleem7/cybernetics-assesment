import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { apiFetch } from '../../src/services/api/client';
import { useAppContext } from '../../src/hooks/useOfflineSync';
import { MobileUser } from '../../src/types';

export default function MobileLoginScreen() {
  const { setAuthSession } = useAppContext();
  const [step, setStep] = useState<'CREDENTIALS' | 'OTP'>('CREDENTIALS');
  const [email, setEmail] = useState('staff@stockflow.dev');
  const [password, setPassword] = useState('Password@123');
  const [otp, setOtp] = useState('');
  const [session, setSession] = useState('');
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function requestOtp() {
    setBusy(true);
    try {
      const res = await apiFetch<{
        success: boolean;
        data: { session: string; devOtpHint?: string };
      }>('/auth/login-otp', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setSession(res.data.session);
      setDevOtpHint(res.data.devOtpHint || null);
      setStep('OTP');
    } catch (err) {
      Alert.alert('Login Error', err instanceof Error ? err.message : 'Failed to request OTP');
    } finally {
      setBusy(false);
    }
  }

  async function verifyOtp() {
    setBusy(true);
    try {
      const res = await apiFetch<{
        success: boolean;
        data: { token: string; user: MobileUser };
      }>('/auth/verify-login-otp', {
        method: 'POST',
        body: JSON.stringify({ email, otp, session }),
      });
      await setAuthSession(res.data.token, res.data.user);
    } catch (err) {
      Alert.alert('OTP Error', err instanceof Error ? err.message : 'Invalid OTP');
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.brand}>StockFlow Mobile</Text>
      <Text style={styles.subtitle}>
        {step === 'CREDENTIALS'
          ? 'Sign in with the same Cognito Email + OTP credentials as Web'
          : `Enter 6-digit OTP sent to ${email}`}
      </Text>

      {devOtpHint && step === 'OTP' && (
        <View style={styles.hintBox}>
          <Text style={styles.hintText}>Dev OTP Hint: {devOtpHint}</Text>
        </View>
      )}

      {step === 'CREDENTIALS' ? (
        <View style={styles.form}>
          <TextInput
            style={styles.input}
            placeholder="Email"
            autoCapitalize="none"
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
          />
          <TextInput
            style={styles.input}
            placeholder="Password"
            secureTextEntry
            value={password}
            onChangeText={setPassword}
          />
          <TouchableOpacity style={styles.button} onPress={requestOtp} disabled={busy}>
            <Text style={styles.buttonText}>{busy ? 'Sending OTP...' : 'Send Login OTP'}</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.form}>
          <TextInput
            style={styles.input}
            placeholder="6-digit OTP"
            keyboardType="numeric"
            maxLength={6}
            value={otp}
            onChangeText={setOtp}
          />
          <TouchableOpacity style={styles.button} onPress={verifyOtp} disabled={busy}>
            <Text style={styles.buttonText}>{busy ? 'Verifying...' : 'Verify & Open App'}</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setStep('CREDENTIALS')}>
            <Text style={styles.link}>Back to credentials</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: '#f8fafc' },
  brand: { fontSize: 28, fontWeight: '800', color: '#0f172a', marginBottom: 6 },
  subtitle: { fontSize: 14, color: '#64748b', marginBottom: 20 },
  hintBox: { backgroundColor: '#e0e7ff', padding: 10, borderRadius: 8, marginBottom: 14 },
  hintText: { color: '#3730a3', fontWeight: '700', fontSize: 13 },
  form: { gap: 12 },
  input: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
  },
  button: {
    backgroundColor: '#4f46e5',
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
  },
  buttonText: { color: '#ffffff', fontWeight: '700', fontSize: 15 },
  link: { textAlign: 'center', color: '#4f46e5', marginTop: 8, fontSize: 13 },
});
