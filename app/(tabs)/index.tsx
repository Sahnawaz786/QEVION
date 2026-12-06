import {
  CameraView,
  useCameraPermissions,
  type BarcodeScanningResult,
} from 'expo-camera';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PrimaryButton } from '@/components/auth/AuthForm';
import { colors, radii, spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useScanSession } from '@/context/ScanSessionContext';
import { api } from '@/lib/api';
import { isValidProductBarcode, normalizeBarcode } from '@/lib/barcode';

/** India retail packs are EAN — UPC-A was producing random 12-digit misreads. */
const BARCODE_TYPES = ['ean13', 'ean8'] as const;

export default function ScanScreen() {
  const { token } = useAuth();
  const { addOrIncrement } = useScanSession();
  const [isFocused, setIsFocused] = useState(true);
  const [permission, requestPermission] = useCameraPermissions();
  const [torchOn, setTorchOn] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const [lookingUp, setLookingUp] = useState(false);
  const [cameraKey, setCameraKey] = useState(0);
  const lastLookupRef = useRef<string | null>(null);
  const votesRef = useRef<Map<string, number>>(new Map());
  const voteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lookingUpRef = useRef(false);
  const pulse = useSharedValue(0.45);

  const resetScanner = useCallback(() => {
    if (voteTimerRef.current) {
      clearTimeout(voteTimerRef.current);
      voteTimerRef.current = null;
    }
    votesRef.current = new Map();
    lastLookupRef.current = null;
    lookingUpRef.current = false;
    setLookingUp(false);
    setCameraKey((value) => value + 1);
  }, []);

  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      resetScanner();
      return () => {
        setIsFocused(false);
        setTorchOn(false);
        if (voteTimerRef.current) clearTimeout(voteTimerRef.current);
      };
    }, [resetScanner]),
  );

  useEffect(() => {
    pulse.value = withRepeat(
      withTiming(0.9, { duration: 1100, easing: Easing.inOut(Easing.ease) }),
      -1,
      true,
    );
  }, [pulse]);

  const scanLineStyle = useAnimatedStyle(() => ({
    opacity: pulse.value,
  }));

  const handleBarcode = useCallback(
    async (code: string) => {
      const barcode = normalizeBarcode(code);
      if (!barcode || !token || lookingUpRef.current) return;
      if (!isValidProductBarcode(barcode)) return;
      if (lastLookupRef.current === barcode) return;

      lastLookupRef.current = barcode;
      lookingUpRef.current = true;
      setLookingUp(true);
      setManualOpen(false);

      try {
        const result = await api.lookupBarcode(token, barcode);
        if (result.match === 'catalog') {
          const p = result.product;
          addOrIncrement({
            barcode: p.barcode,
            name: p.name,
            pricePaise: p.pricePaise,
            imageUrl: p.imageUrl,
            productId: p.id,
          });
          router.push('/scan/scanned');
        } else if (result.match === 'public') {
          const s = result.suggestion;
          const suggested = s.suggestedPrice;
          addOrIncrement({
            barcode: s.barcode,
            name: s.name || `Product ${s.barcode}`,
            pricePaise:
              suggested != null && Number.isFinite(suggested)
                ? Math.round(suggested * 100)
                : 0,
            imageUrl: s.imageUrl,
          });
          router.push('/scan/scanned');
        } else {
          router.push({
            pathname: '/scan/not-found',
            params: { barcode: result.barcode },
          });
        }
      } catch (e) {
        Alert.alert(
          'Lookup failed',
          e instanceof Error ? e.message : 'Could not look up this barcode',
        );
        resetScanner();
      } finally {
        lookingUpRef.current = false;
        setLookingUp(false);
      }
    },
    [token, resetScanner, addOrIncrement],
  );

  function finishVoting() {
    voteTimerRef.current = null;
    let bestCode: string | null = null;
    let bestCount = 0;
    for (const [code, count] of votesRef.current.entries()) {
      if (count > bestCount) {
        bestCode = code;
        bestCount = count;
      }
    }
    votesRef.current = new Map();
    // Need at least 2 agreeing reads before we trust the camera
    if (!bestCode || bestCount < 2) return;
    void handleBarcode(bestCode);
  }

  function onBarcodeScanned(result: BarcodeScanningResult) {
    if (lookingUpRef.current) return;
    if (!BARCODE_TYPES.includes(result.type as (typeof BARCODE_TYPES)[number])) return;

    // Prefer Android raw payload when present — more accurate than parsed data
    const candidate = normalizeBarcode(result.raw ?? result.data);
    if (!candidate || !isValidProductBarcode(candidate)) return;

    const votes = votesRef.current;
    votes.set(candidate, (votes.get(candidate) ?? 0) + 1);

    if (!voteTimerRef.current) {
      voteTimerRef.current = setTimeout(finishVoting, 700);
    }
  }

  function onManualLookup() {
    const barcode = normalizeBarcode(manualCode);
    if (!barcode || !isValidProductBarcode(barcode)) {
      Alert.alert('Invalid barcode', 'Enter a valid 8–14 digit product barcode.');
      return;
    }
    void handleBarcode(barcode);
    setManualCode('');
  }

  if (!permission) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <SafeAreaView style={styles.permissionSafe}>
        <View style={styles.permissionCard}>
          <Text style={styles.permissionTitle}>Camera access needed</Text>
          <Text style={styles.permissionBody}>
            QEVION uses the camera to scan product barcodes for your shop catalog.
          </Text>
          <PrimaryButton label="Allow camera" onPress={() => void requestPermission()} />
        </View>
      </SafeAreaView>
    );
  }

  const showCamera = isFocused && !manualOpen && !lookingUp;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.topBar}>
        <View style={styles.brandRow}>
          <Text style={styles.brandMark}>▣</Text>
          <Text style={styles.brand}>QEVION</Text>
        </View>
        <Pressable
          onPress={() => setTorchOn((v) => !v)}
          style={[styles.iconButton, torchOn && styles.iconButtonActive]}
          accessibilityLabel="Toggle torch">
          <Text style={[styles.iconGlyph, torchOn && styles.iconGlyphActive]}>⚡</Text>
        </Pressable>
      </View>

      <View style={styles.stage}>
        {showCamera ? (
          <CameraView
            key={cameraKey}
            style={StyleSheet.absoluteFill}
            facing="back"
            enableTorch={torchOn}
            barcodeScannerSettings={{ barcodeTypes: [...BARCODE_TYPES] }}
            onBarcodeScanned={onBarcodeScanned}
          />
        ) : (
          <View style={[StyleSheet.absoluteFill, styles.cameraOff]} />
        )}

        <View style={styles.stageTint} pointerEvents="none" />

        <View style={styles.viewfinderWrap} pointerEvents="none">
          <View style={styles.viewfinder}>
            <View style={[styles.bracket, styles.tl]} />
            <View style={[styles.bracket, styles.tr]} />
            <View style={[styles.bracket, styles.bl]} />
            <View style={[styles.bracket, styles.br]} />
            <Animated.View style={[styles.scanLine, scanLineStyle]} />
          </View>
        </View>

        <View style={styles.bottomBlock}>
          <View style={styles.hintPill}>
            <Text style={styles.hintText}>
              {lookingUp ? 'Looking up…' : 'Hold steady on the barcode'}
            </Text>
          </View>
          <View style={styles.controls}>
            <Pressable
              onPress={() => setManualOpen(true)}
              style={({ pressed }) => [styles.manualButton, pressed && styles.pressed]}>
              <Text style={styles.manualLabel}>Enter code manually</Text>
            </Pressable>
            <Pressable
              onPress={() => setTorchOn((v) => !v)}
              style={({ pressed }) => [
                styles.torchButton,
                torchOn && styles.torchButtonOn,
                pressed && styles.pressed,
              ]}>
              <Text style={styles.torchLabel}>{torchOn ? 'Torch on' : 'Torch'}</Text>
            </Pressable>
          </View>
        </View>

        {lookingUp ? (
          <View style={styles.lookupOverlay}>
            <ActivityIndicator color="#fff" size="large" />
          </View>
        ) : null}

      </View>

      <Modal
        visible={manualOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setManualOpen(false)}>
        <KeyboardAvoidingView
          style={styles.modalAvoid}
          behavior="padding"
          keyboardVerticalOffset={Platform.OS === 'ios' ? 12 : 0}>
          <Pressable style={styles.modalBackdrop} onPress={() => setManualOpen(false)}>
            <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
              <View style={styles.sheetHeader}>
                <Text style={styles.sheetTitle}>Enter barcode manually</Text>
                <Pressable onPress={() => setManualOpen(false)} hitSlop={8}>
                  <Text style={styles.sheetClose}>Close</Text>
                </Pressable>
              </View>
              <Text style={styles.fieldLabel}>SKU / Barcode number</Text>
              <TextInput
                value={manualCode}
                onChangeText={setManualCode}
                placeholder="e.g. 8901058851234"
                placeholderTextColor="#9AA3AF"
                keyboardType="number-pad"
                autoFocus
                style={styles.input}
              />
              <View style={styles.sheetActions}>
                <Pressable
                  onPress={() => setManualOpen(false)}
                  style={({ pressed }) => [styles.sheetSecondary, pressed && styles.pressed]}>
                  <Text style={styles.sheetSecondaryLabel}>Cancel</Text>
                </Pressable>
                <Pressable
                  onPress={onManualLookup}
                  disabled={lookingUp || !manualCode.trim()}
                  style={({ pressed }) => [
                    styles.sheetPrimary,
                    (!manualCode.trim() || lookingUp) && styles.disabled,
                    pressed && styles.pressed,
                  ]}>
                  <Text style={styles.sheetPrimaryLabel}>Look up</Text>
                </Pressable>
              </View>
            </Pressable>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const BRACKET = 28;

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  permissionSafe: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  permissionCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.md,
  },
  permissionTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.text,
  },
  permissionBody: {
    fontSize: 15,
    lineHeight: 22,
    color: colors.textMuted,
  },
  topBar: {
    height: 56,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandMark: {
    color: colors.primary,
    fontSize: 18,
  },
  brand: {
    color: colors.primary,
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconButtonActive: {
    backgroundColor: '#D5E3FF',
  },
  iconGlyph: {
    fontSize: 18,
    color: '#5B6470',
  },
  iconGlyphActive: {
    color: colors.primary,
  },
  stage: {
    flex: 1,
    backgroundColor: '#2D3133',
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  cameraOff: {
    backgroundColor: '#2D3133',
  },
  stageTint: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(25, 28, 30, 0.28)',
  },
  viewfinderWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
  },
  viewfinder: {
    width: '100%',
    maxWidth: 272,
    height: 168,
    position: 'relative',
  },
  bracket: {
    position: 'absolute',
    width: BRACKET,
    height: BRACKET,
    borderColor: '#FFFFFF',
  },
  tl: {
    top: 0,
    left: 0,
    borderTopWidth: 3,
    borderLeftWidth: 3,
    borderTopLeftRadius: 8,
  },
  tr: {
    top: 0,
    right: 0,
    borderTopWidth: 3,
    borderRightWidth: 3,
    borderTopRightRadius: 8,
  },
  bl: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 3,
    borderLeftWidth: 3,
    borderBottomLeftRadius: 8,
  },
  br: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 3,
    borderRightWidth: 3,
    borderBottomRightRadius: 8,
  },
  scanLine: {
    position: 'absolute',
    left: 16,
    right: 16,
    top: '50%',
    marginTop: -1,
    height: 2,
    borderRadius: 999,
    backgroundColor: 'rgba(167, 200, 255, 0.85)',
  },
  bottomBlock: {
    zIndex: 2,
  },
  hintPill: {
    alignSelf: 'center',
    marginBottom: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(25, 28, 30, 0.6)',
  },
  hintText: {
    color: '#FFFFFF',
    fontSize: 14,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: spacing.md,
    paddingVertical: 14,
    backgroundColor: 'rgba(242, 244, 246, 0.95)',
  },
  manualButton: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#C3C6D1',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  manualLabel: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '500',
  },
  torchButton: {
    height: 44,
    paddingHorizontal: 20,
    borderRadius: 12,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  torchButtonOn: {
    backgroundColor: colors.primaryPressed,
  },
  torchLabel: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '500',
  },
  pressed: {
    opacity: 0.9,
    transform: [{ scale: 0.98 }],
  },
  lookupOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.25)',
    zIndex: 5,
  },
  modalAvoid: { flex: 1 },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(25, 28, 30, 0.5)',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    padding: spacing.lg,
    paddingBottom: spacing.xl,
    gap: spacing.md,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.text,
  },
  sheetClose: {
    color: colors.primary,
    fontWeight: '600',
    fontSize: 14,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: colors.textMuted,
    marginBottom: -spacing.sm,
  },
  input: {
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#C3C6D1',
    backgroundColor: '#F2F4F6',
    paddingHorizontal: 14,
    fontSize: 16,
    color: colors.text,
  },
  sheetActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: spacing.xs,
  },
  sheetSecondary: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#C3C6D1',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  sheetSecondaryLabel: {
    color: colors.text,
    fontWeight: '500',
    fontSize: 14,
  },
  sheetPrimary: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetPrimaryLabel: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 14,
  },
  disabled: {
    opacity: 0.5,
  },
});
