import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { router, Stack } from 'expo-router';
import { Image } from 'expo-image';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, radii, spacing } from '@/constants/theme';
import { useScanSession } from '@/context/ScanSessionContext';

function formatPrice(paise: number) {
  const rupees = paise / 100;
  return Number.isInteger(rupees) ? `₹${rupees}` : `₹${rupees.toFixed(2)}`;
}

/** Stitch: Scanned products (session batch) */
export default function ScannedProductsScreen() {
  const { items, setQty, clear, totalUnits, totalPaise } = useScanSession();

  function onCreateBill() {
    if (items.length === 0) {
      Alert.alert('Nothing scanned', 'Scan products first to create a bill.');
      return;
    }
    // ponytail: billing API not built yet
    Alert.alert(
      'Create bill',
      `${items.length} items · ${totalUnits} units · ${formatPrice(totalPaise)}\n\nBilling will be wired next.`,
      [
        { text: 'Keep scanning', style: 'cancel' },
        {
          text: 'Clear session',
          style: 'destructive',
          onPress: () => {
            clear();
            router.replace('/(tabs)');
          },
        },
      ],
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <Stack.Screen options={{ headerShown: false }} />

      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Pressable
            onPress={() => router.back()}
            hitSlop={8}
            style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}>
            <MaterialIcons name="arrow-back" size={22} color={colors.primary} />
          </Pressable>
          <Text style={styles.title}>Scanned products</Text>
        </View>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>
            {items.length} {items.length === 1 ? 'item' : 'items'}
          </Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled">
        <View style={styles.listHint}>
          <Text style={styles.hintLeft}>Session scan batch</Text>
          <Text style={styles.hintRight}>Tap +/- to adjust count</Text>
        </View>

        {items.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>No products yet</Text>
            <Text style={styles.emptyBody}>Scan a barcode to add it to this batch.</Text>
          </View>
        ) : (
          <View style={styles.list}>
            {items.map((item) => (
              <View key={item.barcode} style={styles.card}>
                <View style={styles.thumb}>
                  {item.imageUrl && !item.imageUrl.startsWith('data:') ? (
                    <Image
                      source={{ uri: item.imageUrl }}
                      style={styles.thumbImage}
                      contentFit="cover"
                      cachePolicy="memory-disk"
                    />
                  ) : (
                    <MaterialIcons name="inventory-2" size={28} color={colors.outlineVariant} />
                  )}
                </View>
                <View style={styles.cardBody}>
                  <Text style={styles.name} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={styles.barcode}>{item.barcode}</Text>
                  <View style={styles.cardFooter}>
                    <Text style={styles.price}>{formatPrice(item.pricePaise)}</Text>
                    <View style={styles.qtyWrap}>
                      <Pressable
                        onPress={() => setQty(item.barcode, item.qty - 1)}
                        style={({ pressed }) => [styles.qtyBtn, pressed && styles.pressed]}
                        accessibilityLabel="Decrease quantity">
                        <MaterialIcons name="remove" size={18} color={colors.textMuted} />
                      </Pressable>
                      <Text style={styles.qtyVal}>{item.qty}</Text>
                      <Pressable
                        onPress={() => setQty(item.barcode, item.qty + 1)}
                        style={({ pressed }) => [styles.qtyBtn, pressed && styles.pressed]}
                        accessibilityLabel="Increase quantity">
                        <MaterialIcons name="add" size={18} color={colors.primary} />
                      </Pressable>
                    </View>
                  </View>
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      <View style={styles.actionBar}>
        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Total ({totalUnits} units)</Text>
          <Text style={styles.totalValue}>{formatPrice(totalPaise)}</Text>
        </View>
        <View style={styles.actions}>
          <Pressable
            onPress={onCreateBill}
            style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}>
            <MaterialIcons name="receipt-long" size={18} color={colors.primary} />
            <Text style={styles.secondaryLabel}>Create bill</Text>
          </Pressable>
          <Pressable
            onPress={() => router.replace('/(tabs)')}
            style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}>
            <MaterialIcons name="qr-code-scanner" size={18} color={colors.onPrimary} />
            <Text style={styles.primaryLabel}>Scan another</Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: {
    height: 56,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.surfaceLowest,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(195,198,209,0.35)',
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: 'IBMPlexSans_700Bold',
    fontSize: 18,
    lineHeight: 24,
    color: colors.primary,
  },
  badge: {
    backgroundColor: colors.primaryFixed,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.full,
  },
  badgeText: {
    fontFamily: 'IBMPlexSans_500Medium',
    fontSize: 12,
    color: colors.onPrimaryFixedVariant,
  },
  content: { padding: spacing.md, paddingBottom: 24, gap: 12 },
  listHint: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  hintLeft: {
    fontFamily: 'IBMPlexSans_500Medium',
    fontSize: 12,
    color: colors.textMuted,
  },
  hintRight: {
    fontFamily: 'IBMPlexSans_500Medium',
    fontSize: 11,
    color: colors.textMuted,
  },
  list: { gap: 12 },
  card: {
    backgroundColor: colors.surfaceLowest,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: 'rgba(195,198,209,0.6)',
    padding: 12,
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
  },
  thumb: {
    width: 64,
    height: 64,
    borderRadius: radii.sm,
    backgroundColor: colors.surfaceLow,
    borderWidth: 1,
    borderColor: 'rgba(195,198,209,0.4)',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbImage: { width: '100%', height: '100%' },
  cardBody: { flex: 1, minWidth: 0 },
  name: {
    fontFamily: 'IBMPlexSans_600SemiBold',
    fontSize: 14,
    lineHeight: 20,
    color: colors.text,
  },
  barcode: {
    marginTop: 2,
    fontFamily: 'IBMPlexSans_400Regular',
    fontSize: 12,
    letterSpacing: 0.4,
    color: colors.textMuted,
  },
  cardFooter: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  price: {
    fontFamily: 'IBMPlexSans_600SemiBold',
    fontSize: 18,
    color: colors.primary,
  },
  qtyWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceLow,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: 'rgba(195,198,209,0.6)',
    padding: 2,
  },
  qtyBtn: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 6,
  },
  qtyVal: {
    width: 32,
    textAlign: 'center',
    fontFamily: 'IBMPlexSans_500Medium',
    fontSize: 14,
    color: colors.text,
  },
  empty: {
    marginTop: 48,
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 24,
  },
  emptyTitle: {
    fontFamily: 'IBMPlexSans_600SemiBold',
    fontSize: 16,
    color: colors.text,
  },
  emptyBody: {
    fontFamily: 'IBMPlexSans_400Regular',
    fontSize: 14,
    color: colors.textMuted,
    textAlign: 'center',
  },
  actionBar: {
    backgroundColor: 'rgba(255,255,255,0.95)',
    paddingHorizontal: spacing.md,
    paddingTop: 12,
    paddingBottom: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(195,198,209,0.4)',
    gap: 12,
  },
  totalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surfaceLow,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: 'rgba(195,198,209,0.6)',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  totalLabel: {
    fontFamily: 'IBMPlexSans_500Medium',
    fontSize: 14,
    color: colors.textMuted,
  },
  totalValue: {
    fontFamily: 'IBMPlexSans_700Bold',
    fontSize: 18,
    color: colors.primaryContainer,
  },
  actions: { flexDirection: 'row', gap: 12 },
  secondaryBtn: {
    flex: 1,
    height: 44,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.surfaceLowest,
  },
  secondaryLabel: {
    fontFamily: 'IBMPlexSans_500Medium',
    fontSize: 14,
    color: colors.primary,
  },
  primaryBtn: {
    flex: 1,
    height: 44,
    borderRadius: radii.sm,
    backgroundColor: colors.primaryContainer,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryLabel: {
    fontFamily: 'IBMPlexSans_500Medium',
    fontSize: 14,
    color: colors.onPrimary,
  },
  pressed: { opacity: 0.92, transform: [{ scale: 0.98 }] },
});
