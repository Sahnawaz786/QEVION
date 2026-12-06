import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Toast } from '@/components/Toast';
import { colors, radii, spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { api, type Product } from '@/lib/api';
import { formatRupees } from '@/lib/money';

/** Stitch: Scan Result — In Catalog */
export default function ScanInCatalogScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { token } = useAuth();
  const [product, setProduct] = useState<Product | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token || !id) return;
    const result = await api.getProduct(token, id);
    setProduct(result.product);
  }, [token, id]);

  useEffect(() => {
    void load().catch(() => setProduct(null));
  }, [load]);

  async function adjust(delta: number) {
    if (!token || !product || busy) return;
    setBusy(true);
    try {
      const result = await api.adjustStock(token, product.id, delta);
      setProduct(result.product);
      setToast(`Now ${result.product.stockQty} units in stock`);
    } finally {
      setBusy(false);
    }
  }

  if (!product) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={colors.primaryContainer} />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.identityCard}>
          <View style={styles.pill}>
            <View style={styles.pillDot} />
            <Text style={styles.pillText}>In catalog</Text>
          </View>
          <Text style={styles.name}>{product.name}</Text>
          <Text style={styles.meta}>
            {product.sku ? `SKU ${product.sku} · ` : ''}Barcode {product.barcode}
          </Text>
        </View>

        <View style={styles.inventoryCard}>
          <View style={styles.priceRow}>
            <View>
              <Text style={styles.fieldLabel}>Sell price</Text>
              <Text style={styles.price}>{formatRupees(product.pricePaise)}</Text>
            </View>
            <View style={styles.inStockChip}>
              <Text style={styles.inStockText}>In stock</Text>
            </View>
          </View>
          <View style={styles.divider} />
          <View style={styles.stockHeader}>
            <Text style={styles.fieldLabel}>Quick stock adjust</Text>
            <Text style={styles.hint}>Tap − / + to update</Text>
          </View>
          <View style={styles.stepper}>
            <Pressable
              onPress={() => void adjust(-1)}
              disabled={busy || product.stockQty <= 0}
              style={({ pressed }) => [
                styles.stepBtn,
                styles.stepMinus,
                (busy || product.stockQty <= 0) && styles.disabled,
                pressed && styles.pressed,
              ]}>
              <Text style={styles.stepMinusLabel}>−</Text>
            </Pressable>
            <View style={styles.stockValue}>
              <Text style={styles.stockValueText}>{product.stockQty} units</Text>
            </View>
            <Pressable
              onPress={() => void adjust(1)}
              disabled={busy}
              style={({ pressed }) => [
                styles.stepBtn,
                styles.stepPlus,
                busy && styles.disabled,
                pressed && styles.pressed,
              ]}>
              <Text style={styles.stepPlusLabel}>+</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.actions}>
          <Pressable
            onPress={() =>
              router.push({ pathname: '/product/[id]', params: { id: product.id } })
            }
            style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}>
            <Text style={styles.primaryLabel}>Open product</Text>
          </Pressable>
          <Pressable
            onPress={() =>
              router.push({ pathname: '/product/[id]', params: { id: product.id } })
            }
            style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}>
            <Text style={styles.secondaryLabel}>Edit details</Text>
          </Pressable>
        </View>
      </ScrollView>
      <Toast message={toast} onHide={() => setToast(null)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surfaceLow },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceLow,
  },
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xl },
  identityCard: {
    backgroundColor: colors.surfaceLowest,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: 'rgba(195,198,209,0.6)',
    padding: spacing.md,
    gap: 6,
  },
  pill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: colors.primaryContainer,
    borderRadius: radii.full,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginBottom: 8,
  },
  pillDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.primaryContainer,
  },
  pillText: {
    color: colors.primaryContainer,
    fontSize: 12,
    fontFamily: 'IBMPlexSans_600SemiBold',
  },
  name: {
    fontSize: 22,
    lineHeight: 28,
    fontFamily: 'IBMPlexSans_600SemiBold',
    color: colors.text,
  },
  meta: {
    fontFamily: 'IBMPlexMono_400Regular',
    fontSize: 12,
    color: colors.textMuted,
  },
  inventoryCard: {
    backgroundColor: colors.surfaceLowest,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: 'rgba(195,198,209,0.6)',
    padding: 20,
    gap: 16,
  },
  priceRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  fieldLabel: {
    fontSize: 12,
    fontFamily: 'IBMPlexSans_500Medium',
    color: colors.textMuted,
    marginBottom: 4,
  },
  price: {
    fontFamily: 'IBMPlexMono_600SemiBold',
    fontSize: 28,
    color: colors.primary,
  },
  inStockChip: {
    backgroundColor: colors.primaryFixed,
    borderRadius: radii.sm,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  inStockText: {
    color: colors.onPrimaryFixed,
    fontSize: 12,
    fontFamily: 'IBMPlexSans_600SemiBold',
  },
  divider: { height: 1, backgroundColor: 'rgba(195,198,209,0.6)' },
  stockHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  hint: { fontSize: 11, fontFamily: 'IBMPlexSans_500Medium', color: colors.textMuted },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepBtn: {
    width: 48,
    height: 44,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepMinus: {
    backgroundColor: colors.surfaceLow,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
  },
  stepPlus: { backgroundColor: colors.primaryContainer },
  stepMinusLabel: { fontSize: 20, color: colors.primaryContainer, fontWeight: '600' },
  stepPlusLabel: { fontSize: 20, color: colors.onPrimary, fontWeight: '600' },
  stockValue: {
    flex: 1,
    height: 44,
    borderRadius: radii.sm,
    backgroundColor: colors.primaryFixed,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stockValueText: {
    fontFamily: 'IBMPlexMono_600SemiBold',
    fontSize: 16,
    color: colors.onPrimaryFixed,
  },
  actions: { flexDirection: 'row', gap: 12, paddingBottom: 8 },
  primaryBtn: {
    flex: 1,
    height: 48,
    borderRadius: radii.sm,
    backgroundColor: colors.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryLabel: {
    color: colors.onPrimary,
    fontSize: 14,
    fontFamily: 'IBMPlexSans_600SemiBold',
  },
  secondaryBtn: {
    flex: 1,
    height: 48,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    backgroundColor: colors.surfaceLowest,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryLabel: {
    color: colors.primaryContainer,
    fontSize: 14,
    fontFamily: 'IBMPlexSans_500Medium',
  },
  pressed: { opacity: 0.92, transform: [{ scale: 0.98 }] },
  disabled: { opacity: 0.45 },
});
