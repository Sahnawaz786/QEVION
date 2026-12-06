import { Link, router, useLocalSearchParams } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AuthBrand, AuthCard, PrimaryButton } from '@/components/auth/AuthForm';
import { colors, spacing } from '@/constants/theme';

export default function CheckEmailScreen() {
  const { email } = useLocalSearchParams<{ email?: string }>();

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.content}>
        <AuthBrand subtitle="Check your inbox" />
        <AuthCard title="Check your email">
          <Text style={styles.body}>
            If an account exists for{' '}
            <Text style={styles.email}>{email ?? 'your email'}</Text>, we sent a password reset
            link. Open it on this phone, set a new password, then come back and sign in.
          </Text>
          <Text style={styles.note}>
            The link expires in 1 hour. Also check Spam / Promotions if you do not see it.
          </Text>
          <PrimaryButton label="Back to sign in" onPress={() => router.replace('/(auth)/login')} />
          <Pressable style={styles.manual} onPress={() => router.push('/(auth)/reset-password')}>
            <Text style={styles.manualText}>I already have a reset token</Text>
          </Pressable>
        </AuthCard>
        <Link href="/(auth)/login" asChild>
          <Pressable style={styles.footer}>
            <Text style={styles.footerAction}>Back to sign in</Text>
          </Pressable>
        </Link>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.lg,
  },
  body: {
    color: colors.textMuted,
    fontSize: 15,
    lineHeight: 22,
  },
  email: {
    color: colors.text,
    fontWeight: '600',
  },
  note: {
    color: colors.textMuted,
    fontSize: 13,
    lineHeight: 18,
    marginTop: spacing.sm,
  },
  manual: {
    alignItems: 'center',
    marginTop: spacing.sm,
  },
  manualText: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: '600',
  },
  footer: { alignItems: 'center' },
  footerAction: { color: colors.primary, fontSize: 15, fontWeight: '600' },
});
