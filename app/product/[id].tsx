import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Image } from 'expo-image';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BarcodeBars } from '@/components/BarcodeBars';
import { Toast } from '@/components/Toast';
import { colors, radii, spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { api, type Product } from '@/lib/api';
import { formatRupees } from '@/lib/money';

/** Stitch: Product Detail */
export default function ProductDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { token } = useAuth();
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [draftStock, setDraftStock] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token || !id) return;
    setLoading(true);
    try {
      const result = await api.getProduct(token, id);
      setProduct(result.product);
      setDraftStock(result.product.stockQty);
    } catch {
      setProduct(null);
    } finally {
      setLoading(false);
    }
  }, [token, id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function persistStock() {
    if (!token || !product) return;
    const delta = draftStock - product.stockQty;
    if (delta === 0) return;
    setBusy(true);
    try {
      const result = await api.adjustStock(token, product.id, delta);
      setProduct(result.product);
      setDraftStock(result.product.stockQty);
      setToast(`Now ${result.product.stockQty} units in stock`);
    } catch (e) {
      Alert.alert('Stock update failed', e instanceof Error ? e.message : 'Try again');
    } finally {
      setBusy(false);
    }
  }

  function onDelete() {
    if (!token || !product) return;
    Alert.alert('Delete product', `Remove “${product.name}” from your catalog?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            await api.deleteProduct(token, product.id);
            router.replace('/(tabs)/two');
          })();
        },
      },
    ]);
  }

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={colors.primaryContainer} />
      </View>
    );
  }

  if (!product) {
    return (
      <SafeAreaView style={styles.safe} edges={['bottom']}>
        <View style={styles.content}>
          <Text style={styles.name}>Product not found</Text>
        </View>
      </SafeAreaView>
    );
  }

  const inStock = draftStock > 0;

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <Stack.Screen
        options={{
          title: 'Product',
          headerRight: () => (
            <View style={styles.headerActions}>
              <Pressable
                onPress={() =>
                  router.push({ pathname: '/product/new', params: { id: product.id } })
                }
                hitSlop={8}
                style={styles.headerIconBtn}>
                <MaterialIcons name="edit" size={22} color={colors.primaryContainer} />
              </Pressable>
              <Pressable onPress={onDelete} hitSlop={8} style={styles.headerIconBtn}>
                <MaterialIcons name="delete-outline" size={22} color={colors.danger} />
              </Pressable>
            </View>
          ),
        }}
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.card}>
          <View style={styles.identityRow}>
            <View style={styles.thumb}>
              {product.imageUrl && !product.imageUrl.startsWith('data:') ? (
                <Image
                  source={{ uri: product.imageUrl }}
                  style={styles.thumbImage}
                  contentFit="cover"
                  cachePolicy="memory-disk"
                />
              ) : (
                <MaterialIcons name="inventory-2" size={32} color={colors.outlineVariant} />
              )}
            </View>
            <View style={styles.identityText}>
              <View>
                <Text style={styles.name}>{product.name}</Text>
                <Text style={styles.meta}>
                  {product.sku ? `SKU ${product.sku} · ` : ''}Barcode {product.barcode}
                </Text>
              </View>
              <Text style={styles.price}>{formatRupees(product.pricePaise)}</Text>
            </View>
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.stockHeader}>
            <Text style={styles.sectionLabel}>Current Stock</Text>
            <Text style={[styles.stockPill, !inStock && styles.stockPillOut]}>
              {inStock ? 'In stock' : 'Out of stock'}
            </Text>
          </View>
          <View style={styles.stockRow}>
            <Pressable
              onPress={() => setDraftStock((v) => Math.max(0, v - 1))}
              style={({ pressed }) => [styles.roundBtn, styles.roundIdle, pressed && styles.pressed]}>
              <Text style={styles.roundIdleLabel}>−</Text>
            </Pressable>
            <View style={styles.stockCenter}>
              <Text style={styles.stockCount}>{draftStock}</Text>
              <Text style={styles.units}>units</Text>
            </View>
            <Pressable
              onPress={() => setDraftStock((v) => v + 1)}
              style={({ pressed }) => [
                styles.roundBtn,
                styles.roundPrimary,
                pressed && styles.pressed,
              ]}>
              <Text style={styles.roundPrimaryLabel}>+</Text>
            </Pressable>
          </View>
          <View style={styles.updateRow}>
            <Pressable
              onPress={() => void persistStock()}
              disabled={busy || draftStock === product.stockQty}
              style={({ pressed }) => [
                styles.updateBtn,
                (busy || draftStock === product.stockQty) && styles.disabled,
                pressed && styles.pressed,
              ]}>
              <Text style={styles.updateLabel}>Update stock</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.barcodeHeader}>
            <Text style={styles.sectionLabel}>Barcode</Text>
            <Text style={styles.ean}>EAN-13</Text>
          </View>
          <View style={styles.barcodeVisual}>
            <BarcodeBars value={product.barcode} height={80} />
            <Text style={styles.barcodeValue}>{product.barcode}</Text>
          </View>
        </View>

        <View style={styles.metaCard}>
          <MetaRow label="Color" value={product.color} />
          <MetaRow label="Brand" value={product.brand} />
          <MetaRow label="Category" value={product.category} />
          <MetaRow label="Notes" value={product.notes} last />
        </View>

        <Pressable onPress={onDelete} style={({ pressed }) => [styles.deleteBtn, pressed && styles.pressed]}>
          <Text style={styles.deleteLabel}>Delete product</Text>
        </Pressable>
      </ScrollView>
      <Toast message={toast} onHide={() => setToast(null)} />
    </SafeAreaView>
  );
}

function MetaRow({
  label,
  value,
  last,
}: {
  label: string;
  value: string | null;
  last?: boolean;
}) {
  return (
    <View style={[styles.metaRow, !last && styles.metaBorder]}>
      <Text style={styles.metaLabel}>{label}</Text>
      <Text style={styles.metaValue}>{value?.trim() ? value : '—'}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  content: { padding: spacing.md, gap: 12, paddingBottom: 40 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  headerIconBtn: { paddingHorizontal: 4, paddingVertical: 2 },
  card: {
    backgroundColor: colors.surfaceLowest,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: 'rgba(195,198,209,0.4)',
    padding: spacing.md,
  },
  identityRow: { flexDirection: 'row', gap: 14, alignItems: 'flex-start' },
  thumb: {
    width: 88,
    height: 88,
    borderRadius: radii.sm,
    overflow: 'hidden',
    backgroundColor: colors.surfaceLow,
    borderWidth: 1,
    borderColor: 'rgba(195,198,209,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbImage: { width: '100%', height: '100%' },
  identityText: { flex: 1, minWidth: 0, justifyContent: 'space-between', minHeight: 88 },
  name: {
    fontSize: 18,
    lineHeight: 24,
    fontFamily: 'IBMPlexSans_600SemiBold',
    color: colors.text,
  },
  meta: {
    marginTop: 4,
    fontFamily: 'IBMPlexMono_400Regular',
    fontSize: 12,
    lineHeight: 16,
    color: colors.textMuted,
  },
  price: {
    fontSize: 28,
    lineHeight: 34,
    fontFamily: 'IBMPlexSans_600SemiBold',
    color: colors.primaryContainer,
  },
  stockHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionLabel: {
    fontSize: 12,
    fontFamily: 'IBMPlexSans_500Medium',
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  stockPill: {
    fontSize: 11,
    fontFamily: 'IBMPlexSans_500Medium',
    color: colors.onPrimaryFixedVariant,
    backgroundColor: colors.secondaryContainer,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: radii.full,
    overflow: 'hidden',
  },
  stockPillOut: {
    color: colors.dangerText,
    backgroundColor: colors.dangerBg,
  },
  stockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  roundBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roundIdle: {
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    backgroundColor: colors.surfaceLowest,
  },
  roundPrimary: { backgroundColor: colors.primaryContainer },
  roundIdleLabel: { fontSize: 24, color: colors.text, marginTop: -2 },
  roundPrimaryLabel: { fontSize: 24, color: colors.onPrimary, marginTop: -2 },
  stockCenter: { alignItems: 'center' },
  stockCount: {
    fontSize: 36,
    lineHeight: 42,
    fontFamily: 'IBMPlexSans_600SemiBold',
    color: colors.text,
  },
  units: {
    marginTop: 2,
    fontSize: 12,
    fontFamily: 'IBMPlexSans_400Regular',
    color: colors.textMuted,
  },
  updateRow: {
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: 'rgba(195,198,209,0.3)',
    alignItems: 'flex-end',
  },
  updateBtn: {
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    borderRadius: radii.sm,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: colors.surfaceLowest,
  },
  updateLabel: {
    color: colors.primaryContainer,
    fontSize: 13,
    fontFamily: 'IBMPlexSans_500Medium',
  },
  barcodeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  ean: {
    fontSize: 11,
    fontFamily: 'IBMPlexSans_500Medium',
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  barcodeVisual: {
    alignItems: 'center',
    paddingHorizontal: 8,
    gap: 10,
  },
  barcodeValue: {
    textAlign: 'center',
    fontFamily: 'IBMPlexMono_400Regular',
    fontSize: 14,
    letterSpacing: 2.5,
    color: colors.text,
  },
  metaCard: {
    backgroundColor: colors.surfaceLowest,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: 'rgba(195,198,209,0.4)',
    overflow: 'hidden',
  },
  metaRow: {
    paddingHorizontal: spacing.md,
    paddingVertical: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 16,
  },
  metaBorder: { borderBottomWidth: 1, borderBottomColor: 'rgba(195,198,209,0.3)' },
  metaLabel: {
    fontSize: 14,
    fontFamily: 'IBMPlexSans_400Regular',
    color: colors.textMuted,
  },
  metaValue: {
    fontSize: 14,
    fontFamily: 'IBMPlexSans_500Medium',
    color: colors.text,
    textAlign: 'right',
    flexShrink: 1,
  },
  deleteBtn: { alignItems: 'center', paddingVertical: 14 },
  deleteLabel: {
    color: colors.danger,
    fontSize: 14,
    fontFamily: 'IBMPlexSans_500Medium',
  },
  pressed: { opacity: 0.92, transform: [{ scale: 0.98 }] },
  disabled: { opacity: 0.45 },
});
