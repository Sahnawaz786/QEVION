import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, radii, spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { api, type Product } from '@/lib/api';
import { formatRupees } from '@/lib/money';

/** Stitch: Catalog — Grid Variation */
export default function CatalogScreen() {
  const { token, signOut } = useAuth();
  const router = useRouter();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');

  const load = useCallback(
    async (mode: 'initial' | 'refresh' = 'initial') => {
      if (!token) return;
      if (mode === 'refresh') setRefreshing(true);
      else setLoading(true);
      try {
        const result = await api.listProducts(token);
        setProducts(result.products);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token],
  );

  useFocusEffect(
    useCallback(() => {
      void load('initial');
    }, [load]),
  );

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const product of products) {
      if (product.category) set.add(product.category);
    }
    return ['all', ...Array.from(set).sort()];
  }, [products]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((product) => {
      const matchesCategory =
        category === 'all' ||
        (product.category ?? '').toLowerCase() === category.toLowerCase();
      if (!matchesCategory) return false;
      if (!q) return true;
      const haystack = [
        product.name,
        product.barcode,
        product.sku ?? '',
        product.brand ?? '',
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [products, query, category]);

  function stockTone(qty: number) {
    if (qty <= 5) {
      return {
        wrap: styles.stockLow,
        text: styles.stockLowText,
        label: `Low ${qty}`,
      };
    }
    if (qty <= 20) {
      return {
        wrap: styles.stockMid,
        text: styles.stockMidText,
        label: String(qty),
      };
    }
    return {
      wrap: styles.stockOk,
      text: styles.stockOkText,
      label: String(qty),
    };
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <Text style={styles.title}>Catalog</Text>
          <View style={styles.headerRight}>
            <Text style={styles.count}>
              {filtered.length} {filtered.length === 1 ? 'item' : 'items'}
            </Text>
            <Pressable onPress={() => void signOut().then(() => router.replace('/(auth)/login'))}>
              <Text style={styles.signOut}>Sign out</Text>
            </Pressable>
          </View>
        </View>
        <View style={styles.searchWrap}>
          <MaterialIcons name="search" size={18} color={colors.textMuted} style={styles.searchIcon} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search name, SKU, or barcode"
            placeholderTextColor="rgba(67,71,79,0.7)"
            style={styles.searchInput}
          />
        </View>
        <View style={styles.chips}>
          {categories.map((chip) => {
            const active = chip === category;
            return (
              <Pressable
                key={chip}
                onPress={() => setCategory(chip)}
                style={[styles.chip, active ? styles.chipActive : styles.chipIdle]}>
                <Text style={[styles.chipText, active ? styles.chipTextActive : null]}>
                  {chip === 'all' ? 'All' : chip}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {loading && !refreshing ? (
        <View style={styles.centered}>
          <ActivityIndicator color={colors.primaryContainer} />
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          numColumns={2}
          columnWrapperStyle={styles.row}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void load('refresh')}
              tintColor={colors.primaryContainer}
            />
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>No matching products</Text>
              <Text style={styles.emptyBody}>
                Try searching a different name, SKU, or barcode.
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const tone = stockTone(item.stockQty);
            return (
              <Pressable
                onPress={() =>
                  router.push({ pathname: '/product/[id]', params: { id: item.id } })
                }
                style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
                <View style={styles.thumb}>
                  {item.imageUrl ? (
                    <Image source={{ uri: item.imageUrl }} style={styles.thumbImage} resizeMode="contain" />
                  ) : (
                    <MaterialIcons name="inventory-2" size={28} color={colors.outlineVariant} />
                  )}
                </View>
                <Text style={styles.cardName} numberOfLines={2}>
                  {item.name}
                </Text>
                <Text style={styles.cardMeta} numberOfLines={1}>
                  {item.sku ? `SKU ${item.sku}` : item.barcode}
                </Text>
                <View style={styles.cardFooter}>
                  <Text style={styles.cardPrice}>{formatRupees(item.pricePaise)}</Text>
                  <View style={[styles.stockPill, tone.wrap]}>
                    <View style={[styles.stockDot, { backgroundColor: tone.text.color }]} />
                    <Text style={[styles.stockText, tone.text]}>{tone.label}</Text>
                  </View>
                </View>
              </Pressable>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surfaceLow },
  header: {
    backgroundColor: colors.surfaceLowest,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(195,198,209,0.4)',
  },
  headerTop: {
    height: 56,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 18,
    fontFamily: 'IBMPlexSans_700Bold',
    color: colors.primary,
  },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  count: {
    fontSize: 12,
    fontFamily: 'IBMPlexSans_500Medium',
    color: colors.textMuted,
    backgroundColor: colors.surfaceLow,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.full,
    overflow: 'hidden',
  },
  signOut: {
    fontSize: 12,
    fontFamily: 'IBMPlexSans_500Medium',
    color: colors.textMuted,
  },
  searchWrap: {
    marginHorizontal: spacing.md,
    marginBottom: 10,
    position: 'relative',
    justifyContent: 'center',
  },
  searchIcon: {
    position: 'absolute',
    left: 12,
    zIndex: 1,
  },
  searchInput: {
    backgroundColor: colors.surfaceLow,
    borderWidth: 1,
    borderColor: 'rgba(195,198,209,0.6)',
    borderRadius: radii.sm,
    paddingLeft: 40,
    paddingRight: 12,
    paddingVertical: 10,
    fontSize: 14,
    fontFamily: 'IBMPlexSans_400Regular',
    color: colors.text,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: spacing.md,
    paddingBottom: 12,
  },
  chip: {
    borderRadius: radii.full,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  chipActive: { backgroundColor: colors.primaryContainer },
  chipIdle: {
    backgroundColor: colors.surfaceLow,
    borderWidth: 1,
    borderColor: 'rgba(195,198,209,0.6)',
  },
  chipText: {
    fontSize: 12,
    fontFamily: 'IBMPlexSans_500Medium',
    color: colors.textMuted,
  },
  chipTextActive: { color: colors.onPrimary },
  list: { padding: spacing.md, paddingBottom: 100, gap: 0 },
  row: { gap: 12, marginBottom: 12 },
  card: {
    flex: 1,
    backgroundColor: colors.surfaceLowest,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: 'rgba(195,198,209,0.4)',
    padding: 12,
  },
  thumb: {
    height: 112,
    borderRadius: radii.sm,
    overflow: 'hidden',
    backgroundColor: 'rgba(242,244,246,0.6)',
    borderWidth: 1,
    borderColor: 'rgba(195,198,209,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  thumbImage: { width: '100%', height: '100%' },
  cardName: {
    fontSize: 14,
    lineHeight: 18,
    fontFamily: 'IBMPlexSans_600SemiBold',
    color: colors.text,
    minHeight: 36,
  },
  cardMeta: {
    marginTop: 2,
    fontFamily: 'IBMPlexMono_400Regular',
    fontSize: 11,
    color: colors.textMuted,
  },
  cardFooter: {
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(195,198,209,0.3)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  cardPrice: {
    fontFamily: 'IBMPlexMono_600SemiBold',
    fontSize: 14,
    color: colors.text,
  },
  stockPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: radii.full,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderWidth: 1,
  },
  stockDot: { width: 6, height: 6, borderRadius: 3 },
  stockText: { fontSize: 11, fontFamily: 'IBMPlexSans_500Medium' },
  stockOk: { backgroundColor: colors.successBg, borderColor: colors.successBorder },
  stockOkText: { color: colors.success },
  stockMid: { backgroundColor: colors.warningBg, borderColor: colors.warningBorder },
  stockMidText: { color: colors.warningText },
  stockLow: { backgroundColor: colors.dangerBg, borderColor: colors.dangerBg },
  stockLowText: { color: colors.dangerText },
  empty: { paddingVertical: 64, alignItems: 'center', gap: 6 },
  emptyTitle: {
    fontSize: 14,
    fontFamily: 'IBMPlexSans_500Medium',
    color: colors.text,
  },
  emptyBody: {
    fontSize: 12,
    fontFamily: 'IBMPlexSans_400Regular',
    color: colors.textMuted,
    textAlign: 'center',
  },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.95, transform: [{ scale: 0.98 }] },
});
