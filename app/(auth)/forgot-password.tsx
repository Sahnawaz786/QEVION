import { Link, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  AuthBrand,
  AuthCard,
  AuthField,
  ErrorBanner,
  PrimaryButton,
} from '@/components/auth/AuthForm';
import { KeyboardScreen } from '@/components/KeyboardScreen';
import { colors, spacing } from '@/constants/theme';
import { api } from '@/lib/api';

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit() {
    setError(null);
    if (!email.trim()) {
      setError('Email is required');
      return;
    }
    setSubmitting(true);
    try {
      await api.forgotPassword({ email: email.trim() });
      router.push({
        pathname: '/(auth)/check-email',
        params: { email: email.trim() },
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Request failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardScreen contentContainerStyle={styles.content}>
        <AuthBrand subtitle="Reset your password" />
        <AuthCard title="Forgot password">
          <Text style={styles.help}>
            Enter the email for your shop account. We will send reset instructions if it exists.
          </Text>
          <ErrorBanner message={error} />
          <AuthField
            label="Email"
            required
            value={email}
            onChangeText={setEmail}
            placeholder="shop@example.com"
            keyboardType="email-address"
            autoComplete="email"
            textContentType="emailAddress"
          />
          <PrimaryButton label="Send reset link" onPress={onSubmit} loading={submitting} />
        </AuthCard>
        <View style={styles.footer}>
          <Link href="/(auth)/login" asChild>
            <Pressable>
              <Text style={styles.footerAction}>Back to sign in</Text>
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
  help: {
    color: colors.textMuted,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: spacing.xs,
  },
  footer: { alignItems: 'center' },
  footerAction: { color: colors.primary, fontSize: 15, fontWeight: '600' },
});
