import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { colors, radii, spacing } from '@/constants/theme';

export type OtpStatus = 'idle' | 'sent' | 'verifying' | 'correct' | 'incorrect';

type OtpCodeFieldProps = {
  value: string;
  onChangeText: (value: string) => void;
  status: OtpStatus;
  sending?: boolean;
  onSendCode: () => void;
  onVerify: () => void;
  disabled?: boolean;
};

const STATUS_COPY: Record<OtpStatus, { title: string; detail: string } | null> = {
  idle: null,
  sent: {
    title: 'Code sent',
    detail: 'Check your email, then enter the 6-digit code below.',
  },
  verifying: {
    title: 'Checking code…',
    detail: 'Verifying the code from your email.',
  },
  correct: {
    title: 'OTP is correct',
    detail: 'Email verified. You can finish creating your account.',
  },
  incorrect: {
    title: 'OTP is not correct',
    detail: 'That code does not match. Try again or send a new code.',
  },
};

export function OtpCodeField({
  value,
  onChangeText,
  status,
  sending,
  onSendCode,
  onVerify,
  disabled,
}: OtpCodeFieldProps) {
  const digits = value.padEnd(6).slice(0, 6).split('');
  const statusCopy = STATUS_COPY[status];
  const canVerify = /^\d{6}$/.test(value) && status !== 'correct' && status !== 'verifying';

  return (
    <View style={styles.wrap}>
      <View style={styles.headerRow}>
        <Text style={styles.label}>
          Verification code <Text style={styles.required}>*</Text>
        </Text>
        <Pressable
          onPress={onSendCode}
          disabled={sending || disabled}
          style={({ pressed }) => [
            styles.sendButton,
            (sending || disabled) && styles.disabled,
            pressed && !sending && !disabled && styles.sendPressed,
          ]}>
          {sending ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <Text style={styles.sendLabel}>{status === 'idle' ? 'Send code' : 'Resend'}</Text>
          )}
        </Pressable>
      </View>

      <View
        style={[
          styles.boxes,
          status === 'correct' && styles.boxesCorrect,
          status === 'incorrect' && styles.boxesIncorrect,
        ]}>
        {digits.map((digit, index) => {
          const filled = digit.trim().length > 0;
          const active = value.length === index;
          return (
            <View
              key={index}
              style={[
                styles.box,
                filled && styles.boxFilled,
                active && styles.boxActive,
                status === 'correct' && styles.boxCorrect,
                status === 'incorrect' && styles.boxIncorrect,
              ]}>
              <Text
                style={[
                  styles.boxText,
                  status === 'correct' && styles.boxTextCorrect,
                  status === 'incorrect' && styles.boxTextIncorrect,
                ]}>
                {filled ? digit : ''}
              </Text>
            </View>
          );
        })}
        <TextInput
          value={value}
          onChangeText={(text) => onChangeText(text.replace(/\D/g, '').slice(0, 6))}
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="one-time-code"
          maxLength={6}
          editable={!disabled && status !== 'verifying'}
          caretHidden
          style={styles.overlayInput}
          accessibilityLabel="Verification code"
        />
      </View>

      {statusCopy ? (
        <View
          style={[
            styles.statusBanner,
            status === 'correct' && styles.statusCorrect,
            status === 'incorrect' && styles.statusIncorrect,
            (status === 'sent' || status === 'verifying') && styles.statusInfo,
          ]}>
          <View style={styles.statusIconWrap}>
            <Text
              style={[
                styles.statusIcon,
                status === 'correct' && styles.statusIconCorrect,
                status === 'incorrect' && styles.statusIconIncorrect,
                (status === 'sent' || status === 'verifying') && styles.statusIconInfo,
              ]}>
              {status === 'correct' ? '✓' : status === 'incorrect' ? '!' : 'i'}
            </Text>
          </View>
          <View style={styles.statusCopy}>
            <Text
              style={[
                styles.statusTitle,
                status === 'correct' && styles.statusTitleCorrect,
                status === 'incorrect' && styles.statusTitleIncorrect,
              ]}>
              {statusCopy.title}
            </Text>
            <Text style={styles.statusDetail}>{statusCopy.detail}</Text>
          </View>
        </View>
      ) : (
        <Text style={styles.hint}>Tap Send code, then enter the OTP from your email.</Text>
      )}

      {status !== 'correct' ? (
        <Pressable
          onPress={onVerify}
          disabled={!canVerify || disabled}
          style={({ pressed }) => [
            styles.verifyButton,
            (!canVerify || disabled) && styles.disabled,
            pressed && canVerify && !disabled && styles.verifyPressed,
          ]}>
          {status === 'verifying' ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.verifyLabel}>Verify code</Text>
          )}
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.sm,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  label: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.text,
  },
  required: {
    color: colors.danger,
  },
  sendButton: {
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: radii.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    minWidth: 88,
    alignItems: 'center',
  },
  sendPressed: {
    backgroundColor: '#E8EEF6',
  },
  sendLabel: {
    color: colors.primary,
    fontWeight: '600',
    fontSize: 13,
  },
  boxes: {
    position: 'relative',
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  boxesCorrect: {},
  boxesIncorrect: {},
  box: {
    flex: 1,
    aspectRatio: 0.85,
    maxHeight: 56,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radii.sm,
    backgroundColor: colors.inputBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxFilled: {
    borderColor: colors.primary,
    backgroundColor: '#F5F8FC',
  },
  boxActive: {
    borderColor: colors.primary,
    borderWidth: 2,
  },
  boxCorrect: {
    borderColor: colors.success,
    backgroundColor: colors.successBg,
  },
  boxIncorrect: {
    borderColor: colors.danger,
    backgroundColor: colors.dangerBg,
  },
  boxText: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  boxTextCorrect: {
    color: colors.success,
  },
  boxTextIncorrect: {
    color: colors.danger,
  },
  overlayInput: {
    ...StyleSheet.absoluteFill,
    opacity: 0.02,
    color: 'transparent',
  },
  hint: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 16,
  },
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    borderRadius: radii.sm,
    padding: spacing.md,
    borderWidth: 1,
  },
  statusInfo: {
    backgroundColor: '#E8F1FB',
    borderColor: '#C5D7EF',
  },
  statusCorrect: {
    backgroundColor: colors.successBg,
    borderColor: colors.successBorder,
  },
  statusIncorrect: {
    backgroundColor: colors.dangerBg,
    borderColor: colors.dangerBorder,
  },
  statusIconWrap: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  statusIcon: {
    fontSize: 14,
    fontWeight: '700',
  },
  statusIconInfo: {
    color: colors.primary,
  },
  statusIconCorrect: {
    color: colors.success,
  },
  statusIconIncorrect: {
    color: colors.danger,
  },
  statusCopy: {
    flex: 1,
    gap: 2,
  },
  statusTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.primary,
  },
  statusTitleCorrect: {
    color: colors.success,
  },
  statusTitleIncorrect: {
    color: colors.danger,
  },
  statusDetail: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.textMuted,
  },
  verifyButton: {
    backgroundColor: colors.primary,
    borderRadius: radii.sm,
    paddingVertical: 12,
    alignItems: 'center',
  },
  verifyPressed: {
    backgroundColor: colors.primaryPressed,
  },
  verifyLabel: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },
  disabled: {
    opacity: 0.55,
  },
});
