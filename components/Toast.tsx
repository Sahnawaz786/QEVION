import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors, radii } from '@/constants/theme';

type ToastProps = {
  message: string | null;
  onHide: () => void;
  durationMs?: number;
};

export function Toast({ message, onHide, durationMs = 2500 }: ToastProps) {
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(onHide, durationMs);
    return () => clearTimeout(timer);
  }, [message, onHide, durationMs]);

  if (!message) return null;

  return (
    <View pointerEvents="none" style={styles.overlay}>
      <View style={styles.toast}>
        <View style={styles.iconWrap}>
          <MaterialIcons name="check-circle" size={28} color="#ECFDF5" />
        </View>
        <Text style={styles.title}>Stock updated</Text>
        <Text style={styles.text}>{message}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(25, 28, 30, 0.35)',
    zIndex: 100,
    paddingHorizontal: 24,
  },
  toast: {
    width: '100%',
    maxWidth: 320,
    backgroundColor: colors.primaryContainer,
    borderRadius: radii.md,
    paddingHorizontal: 20,
    paddingVertical: 22,
    alignItems: 'center',
    gap: 8,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  },
  iconWrap: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 18,
    lineHeight: 24,
    fontFamily: 'IBMPlexSans_700Bold',
    textAlign: 'center',
  },
  text: {
    color: 'rgba(255,255,255,0.92)',
    fontSize: 15,
    lineHeight: 22,
    fontFamily: 'IBMPlexSans_500Medium',
    textAlign: 'center',
  },
});
