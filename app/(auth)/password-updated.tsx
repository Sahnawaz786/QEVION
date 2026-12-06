import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AuthBrand, AuthCard, PrimaryButton } from '@/components/auth/AuthForm';
import { colors, spacing } from '@/constants/theme';

export default function PasswordUpdatedScreen() {
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.content}>
        <AuthBrand subtitle="You’re all set" />
        <AuthCard title="Password updated">
          <Text style={styles.body}>
            Your password was changed successfully. Sign in with your new password to continue.
          </Text>
          <PrimaryButton label="Back to sign in" onPress={() => router.replace('/(auth)/login')} />
        </AuthCard>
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
});
