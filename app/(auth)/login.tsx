import { Link, router } from 'expo-router';
import { useState } from 'react';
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
import { KeyboardScreen } from '@/components/KeyboardScreen';
import { colors, spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { API_URL } from '@/lib/api';

export default function LoginScreen() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit() {
    setError(null);
    if (!email.trim() || !password) {
      setError('Email and password are required');
      return;
    }
    setSubmitting(true);
    try {
      await signIn(email.trim(), password);
      router.replace('/(tabs)');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Sign in failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardScreen contentContainerStyle={styles.content}>
        <AuthBrand subtitle="Shop inventory" />
        {__DEV__ ? <Text style={styles.devApi}>API: {API_URL}</Text> : null}
        <AuthCard title="Sign in">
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
          <PasswordField
            label="Password"
            required
            value={password}
            onChangeText={setPassword}
            placeholder="••••••••"
          />
          <PrimaryButton label="Sign in" onPress={onSubmit} loading={submitting} />
          <Link href="/(auth)/forgot-password" asChild>
            <Pressable style={styles.centerLink}>
              <Text style={styles.mutedLink}>Forgot password?</Text>
            </Pressable>
          </Link>
        </AuthCard>
        <View style={styles.footer}>
          <Text style={styles.footerText}>New shop? </Text>
          <Link href="/(auth)/register" asChild>
            <Pressable>
              <Text style={styles.footerAction}>Create account</Text>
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
  centerLink: { alignItems: 'center', marginTop: spacing.sm },
  mutedLink: { color: colors.textMuted, fontSize: 14 },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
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
