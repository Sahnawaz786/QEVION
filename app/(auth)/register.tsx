import { Link, router } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  AuthBrand,
  AuthCard,
  AuthField,
  ErrorBanner,
  PasswordField,
  PrimaryButton,
} from '@/components/auth/AuthForm';
import { OtpCodeField, type OtpStatus } from '@/components/auth/OtpCodeField';
import { KeyboardScreen } from '@/components/KeyboardScreen';
import { colors, spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { API_URL, api } from '@/lib/api';

export default function RegisterScreen() {
  const { signUp } = useAuth();
  const [shopName, setShopName] = useState('');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [otpStatus, setOtpStatus] = useState<OtpStatus>('idle');
  const autoVerifyRef = useRef<string | null>(null);

  async function onSendCode() {
    setError(null);
    if (!email.trim()) {
      setError('Enter your email first');
      return;
    }
    setSendingOtp(true);
    setOtp('');
    setOtpStatus('idle');
    autoVerifyRef.current = null;
    try {
      await api.sendRegistrationOtp({ email: email.trim() });
      setOtpStatus('sent');
    } catch (e) {
      setOtpStatus('idle');
      setError(e instanceof Error ? e.message : 'Could not send verification code');
    } finally {
      setSendingOtp(false);
    }
  }

  async function onVerifyCode(code = otp) {
    setError(null);
    if (!email.trim()) {
      setError('Enter your email first');
      return;
    }
    if (!/^\d{6}$/.test(code.trim())) {
      setError('Enter the 6-digit verification code from your email');
      return;
    }

    autoVerifyRef.current = code.trim();
    setOtpStatus('verifying');
    try {
      await api.verifyRegistrationOtp({ email: email.trim(), otp: code.trim() });
      setOtpStatus('correct');
    } catch (e) {
      setOtpStatus('incorrect');
      if (!(e instanceof Error) || !e.message.toLowerCase().includes('otp')) {
        setError(e instanceof Error ? e.message : 'Could not verify code');
      }
    }
  }

  function handleOtpChange(value: string) {
    setOtp(value);
    if (otpStatus === 'correct' || otpStatus === 'incorrect' || otpStatus === 'verifying') {
      setOtpStatus('sent');
    }
    if (value.length < 6) {
      autoVerifyRef.current = null;
      return;
    }
    if (autoVerifyRef.current === value || !email.trim()) return;
    void onVerifyCode(value);
  }

  function handleEmailChange(value: string) {
    setEmail(value);
    if (otpStatus !== 'idle') {
      setOtpStatus('idle');
      setOtp('');
      autoVerifyRef.current = null;
    }
  }

  async function onSubmit() {
    setError(null);
    if (!email.trim() || !password) {
      setError('Email and password are required');
      return;
    }
    if (otpStatus !== 'correct') {
      setError('Verify your email code before creating the account');
      return;
    }
    if (!/^\d{6}$/.test(otp.trim())) {
      setError('Enter the 6-digit verification code from your email');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setSubmitting(true);
    try {
      await signUp({
        email: email.trim(),
        password,
        shopName: shopName.trim() || undefined,
        otp: otp.trim(),
      });
      router.replace('/(tabs)');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create account');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardScreen contentContainerStyle={styles.content}>
        <AuthBrand subtitle="Create your shop account" />
        {__DEV__ ? <Text style={styles.devApi}>API: {API_URL}</Text> : null}
        <AuthCard title="Create account">
          <ErrorBanner message={error} />
          <AuthField
            label="Shop name (optional)"
            value={shopName}
            onChangeText={setShopName}
            placeholder="My Kirana Store"
            autoCapitalize="words"
          />
          <AuthField
            label="Email"
            required
            value={email}
            onChangeText={handleEmailChange}
            placeholder="shop@example.com"
            keyboardType="email-address"
            autoComplete="email"
            textContentType="emailAddress"
          />
          <OtpCodeField
            value={otp}
            onChangeText={handleOtpChange}
            status={otpStatus}
            sending={sendingOtp}
            onSendCode={() => void onSendCode()}
            onVerify={() => void onVerifyCode()}
          />
          <PasswordField
            label="Password"
            required
            value={password}
            onChangeText={setPassword}
            placeholder="Enter password"
          />
          <PasswordField
            label="Confirm password"
            required
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            placeholder="Re-enter password"
          />
          <PrimaryButton
            label="Create account"
            onPress={onSubmit}
            loading={submitting}
            disabled={otpStatus !== 'correct'}
          />
        </AuthCard>
        <View style={styles.footer}>
          <Text style={styles.footerText}>Already have an account? </Text>
          <Link href="/(auth)/login" asChild>
            <Pressable>
              <Text style={styles.footerAction}>Sign in</Text>
            </Pressable>
          </Link>
        </View>
      </KeyboardScreen>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: {
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.lg,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  footerText: { color: colors.textMuted, fontSize: 15 },
  footerAction: { color: colors.primary, fontSize: 15, fontWeight: '600' },
  devApi: {
    textAlign: 'center',
    color: colors.textMuted,
    fontSize: 12,
    marginBottom: -spacing.sm,
  },
});
