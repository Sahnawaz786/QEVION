import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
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
import { api, type ProductListItem } from '@/lib/api';
import { formatRupees } from '@/lib/money';
import { productKeys } from '@/lib/queryClient';

/** Stitch: Catalog — Grid Variation */
export default function CatalogScreen() {
  const { token, signOut } = useAuth();
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');

  const productsQuery = useInfiniteQuery({
    queryKey: productKeys.list(),
    enabled: !!token,
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }) => {
      if (!token) throw new Error('Sign in again');
      return api.listProducts(token, { limit: 30, cursor: pageParam });
    },
    getNextPageParam: (last) => last.nextCursor,
  });

  const products = useMemo(
    () => productsQuery.data?.pages.flatMap((page) => page.items) ?? [],
    [productsQuery.data],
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
      const haystack = [product.name, product.barcode, product.brand ?? ''].join(' ').toLowerCase();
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

  const loading = productsQuery.isPending && !productsQuery.data;
  const refreshing = productsQuery.isRefetching && !productsQuery.isFetchingNextPage;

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
            placeholder="Search name, brand, or barcode"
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

      {loading ? (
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
          onEndReached={() => {
            if (productsQuery.hasNextPage && !productsQuery.isFetchingNextPage) {
              void productsQuery.fetchNextPage();
            }
          }}
          onEndReachedThreshold={0.4}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void productsQuery.refetch()}
              tintColor={colors.primaryContainer}
            />
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>No matching products</Text>
              <Text style={styles.emptyBody}>
                Try searching a different name, brand, or barcode.
              </Text>
            </View>
          }
          ListFooterComponent={
            productsQuery.isFetchingNextPage ? (
              <ActivityIndicator
                style={{ marginVertical: 16 }}
                color={colors.primaryContainer}
              />
            ) : undefined
          }
          renderItem={({ item }: { item: ProductListItem }) => {
            const tone = stockTone(item.stockQty);
            const safeImage =
              item.imageUrl && !item.imageUrl.startsWith('data:') ? item.imageUrl : null;
            return (
              <Pressable
                onPress={() =>
                  router.push({ pathname: '/product/[id]', params: { id: item.id } })
                }
                style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
                <View style={styles.thumb}>
                  {safeImage ? (
                    <Image
                      source={{ uri: safeImage }}
                      style={styles.thumbImage}
                      contentFit="contain"
                      cachePolicy="memory-disk"
                    />
                  ) : (
                    <MaterialIcons name="inventory-2" size={28} color={colors.outlineVariant} />
                  )}
                </View>
                <Text style={styles.cardName} numberOfLines={2}>
                  {item.name}
                </Text>
                <Text style={styles.cardMeta} numberOfLines={1}>
                  {item.barcode}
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
    fontFamily: 'IBMPlexSans_700Bold',
    fontSize: 22,
    color: colors.primary,
  },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  count: {
    fontFamily: 'IBMPlexSans_500Medium',
    fontSize: 12,
    color: colors.textMuted,
  },
  signOut: {
    fontFamily: 'IBMPlexSans_500Medium',
    fontSize: 13,
    color: colors.danger,
  },
  searchWrap: {
    marginHorizontal: spacing.md,
    marginBottom: 10,
    height: 42,
    borderRadius: radii.sm,
    backgroundColor: colors.surfaceLow,
    borderWidth: 1,
    borderColor: 'rgba(195,198,209,0.5)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
  },
  searchIcon: { marginRight: 6 },
  searchInput: {
    flex: 1,
    fontFamily: 'IBMPlexSans_400Regular',
    fontSize: 14,
    color: colors.text,
    paddingVertical: 0,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: spacing.md,
    paddingBottom: 12,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.full,
    borderWidth: 1,
  },
  chipIdle: {
    backgroundColor: colors.surfaceLowest,
    borderColor: 'rgba(195,198,209,0.6)',
  },
  chipActive: {
    backgroundColor: colors.secondaryContainer,
    borderColor: colors.secondaryContainer,
  },
  chipText: {
    fontFamily: 'IBMPlexSans_500Medium',
    fontSize: 12,
    color: colors.textMuted,
  },
  chipTextActive: { color: colors.onPrimaryFixedVariant },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  list: { padding: spacing.md, paddingBottom: 32 },
  row: { gap: 12 },
  card: {
    flex: 1,
    backgroundColor: colors.surfaceLowest,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: 'rgba(195,198,209,0.45)',
    padding: 10,
    marginBottom: 12,
  },
  thumb: {
    height: 110,
    borderRadius: radii.sm,
    backgroundColor: colors.surfaceLow,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginBottom: 8,
  },
  thumbImage: { width: '100%', height: '100%' },
  cardName: {
    fontFamily: 'IBMPlexSans_600SemiBold',
    fontSize: 13,
    lineHeight: 18,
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
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  cardPrice: {
    fontFamily: 'IBMPlexSans_600SemiBold',
    fontSize: 14,
    color: colors.primaryContainer,
  },
  stockPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radii.full,
  },
  stockDot: { width: 6, height: 6, borderRadius: 3 },
  stockText: { fontFamily: 'IBMPlexSans_500Medium', fontSize: 11 },
  stockLow: { backgroundColor: colors.dangerBg },
  stockLowText: { color: colors.dangerText },
  stockMid: { backgroundColor: colors.warningBg },
  stockMidText: { color: colors.warningText },
  stockOk: { backgroundColor: colors.successBg },
  stockOkText: { color: colors.success },
  empty: { paddingTop: 48, alignItems: 'center', gap: 6, paddingHorizontal: 24 },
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
  pressed: { opacity: 0.92, transform: [{ scale: 0.98 }] },
});
