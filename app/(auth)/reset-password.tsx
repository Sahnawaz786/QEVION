import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  AuthBrand,
  AuthCard,
  AuthField,
  ErrorBanner,
  PasswordField,
  PrimaryButton,
} from '@/components/auth/AuthForm';
import { KeyboardScreen } from '@/components/KeyboardScreen';
import { colors, spacing } from '@/constants/theme';
import { api } from '@/lib/api';

export default function ResetPasswordScreen() {
  const { token: tokenParam } = useLocalSearchParams<{ token?: string }>();
  const [token, setToken] = useState(tokenParam ?? '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit() {
    setError(null);
    if (!token.trim()) {
      setError('Reset token is required');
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
      await api.resetPassword({ token: token.trim(), password });
      router.replace('/(auth)/password-updated');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not reset password');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardScreen contentContainerStyle={styles.content}>
        <AuthBrand subtitle="Choose a new password" />
        <AuthCard title="Reset password">
          <Text style={styles.help}>Enter a new password for your shop account.</Text>
          <ErrorBanner message={error} />
          {!tokenParam ? (
            <AuthField
              label="Reset token"
              required
              value={token}
              onChangeText={setToken}
              placeholder="Paste token from email"
            />
          ) : null}
          <PasswordField
            label="New password"
            required
            value={password}
            onChangeText={setPassword}
            placeholder="Enter new password"
          />
          <PasswordField
            label="Confirm password"
            required
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            placeholder="Re-enter password"
          />
          <PrimaryButton label="Update password" onPress={onSubmit} loading={submitting} />
        </AuthCard>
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
  help: {
    color: colors.textMuted,
    fontSize: 14,
    lineHeight: 20,
  },
});
