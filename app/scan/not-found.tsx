import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, radii, spacing } from '@/constants/theme';

/** Stitch: Scan Result — Not Found */
export default function ScanNotFoundScreen() {
  const params = useLocalSearchParams<{ barcode?: string }>();
  const barcode = typeof params.barcode === 'string' ? params.barcode : '';

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.banner}>
          <View style={styles.bannerTop}>
            <View style={styles.notFoundPill}>
              <MaterialIcons name="search-off" size={16} color="#43474F" />
              <Text style={styles.notFoundPillText}>Not found</Text>
            </View>
            {barcode ? (
              <View style={styles.barcodeChipWrap}>
                <Text style={styles.barcodeChip}>{barcode}</Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.bannerBody}>
            This barcode is not in your catalog or public databases. Compare it with
            the digits printed under the bars — if they differ, go back and enter the
            code manually.
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>What you can do</Text>
          <View style={styles.listItem}>
            <View style={[styles.iconBox, styles.iconPrimary]}>
              <MaterialIcons name="add-box" size={18} color="#00244C" />
            </View>
            <View style={styles.listCopy}>
              <Text style={styles.listTitle}>Create a new product</Text>
              <Text style={styles.listBody}>
                Register this item and assign the scanned barcode.
              </Text>
            </View>
          </View>
          <View style={styles.divider} />
          <View style={styles.listItem}>
            <View style={[styles.iconBox, styles.iconSecondary]}>
              <MaterialIcons name="link" size={18} color="#586377" />
            </View>
            <View style={styles.listCopy}>
              <Text style={styles.listTitle}>Link to an existing item</Text>
              <Text style={styles.listBody}>
                Attach this barcode to a product already in your catalog.
              </Text>
            </View>
          </View>
          <View style={styles.divider} />
          <View style={styles.listItem}>
            <View style={[styles.iconBox, styles.iconMuted]}>
              <MaterialIcons name="qr-code-scanner" size={18} color="#43474F" />
            </View>
            <View style={styles.listCopy}>
              <Text style={styles.listTitle}>Re-scan</Text>
              <Text style={styles.listBody}>
                Try scanning again if the code was damaged or misread.
              </Text>
            </View>
          </View>
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <Pressable
          onPress={() =>
            router.push({
              pathname: '/product/new',
              params: { barcode },
            })
          }
          style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}>
          <MaterialIcons name="add-box" size={20} color="#FFFFFF" />
          <Text style={styles.primaryLabel}>Create product</Text>
        </Pressable>
        <Pressable
          onPress={() => router.back()}
          style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}>
          <MaterialIcons name="qr-code-scanner" size={20} color="#00244C" />
          <Text style={styles.secondaryLabel}>Scan again</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surfaceLow },
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xl },
  banner: {
    backgroundColor: colors.surfaceLowest,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: 'rgba(195,198,209,0.6)',
    padding: spacing.md,
    gap: 12,
  },
  bannerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  notFoundPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surfaceHigh,
    borderRadius: radii.full,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  notFoundPillText: {
    fontSize: 12,
    fontFamily: 'IBMPlexSans_500Medium',
    color: colors.textMuted,
  },
  barcodeChipWrap: {
    backgroundColor: colors.surfaceLow,
    borderWidth: 1,
    borderColor: 'rgba(195,198,209,0.6)',
    borderRadius: radii.full,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  barcodeChip: {
    fontFamily: 'IBMPlexMono_500Medium',
    fontSize: 14,
    color: colors.text,
    letterSpacing: 1,
  },
  bannerBody: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.textMuted,
    fontFamily: 'IBMPlexSans_400Regular',
  },
  card: {
    backgroundColor: colors.surfaceLowest,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: 'rgba(195,198,209,0.6)',
    padding: spacing.md,
    gap: 4,
  },
  cardTitle: {
    fontSize: 14,
    fontFamily: 'IBMPlexSans_600SemiBold',
    color: colors.primary,
    marginBottom: 4,
  },
  listItem: { flexDirection: 'row', gap: 12, paddingVertical: 12 },
  iconBox: {
    width: 32,
    height: 32,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  iconPrimary: { backgroundColor: 'rgba(213,227,255,0.5)' },
  iconSecondary: { backgroundColor: colors.secondaryContainer },
  iconMuted: { backgroundColor: colors.surfaceHigh },
  listCopy: { flex: 1, gap: 2 },
  listTitle: {
    fontSize: 14,
    fontFamily: 'IBMPlexSans_500Medium',
    color: colors.text,
  },
  listBody: {
    fontSize: 12,
    lineHeight: 16,
    fontFamily: 'IBMPlexSans_400Regular',
    color: colors.textMuted,
  },
  divider: { height: 1, backgroundColor: 'rgba(195,198,209,0.4)' },
  footer: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(195,198,209,0.6)',
    backgroundColor: 'rgba(255,255,255,0.95)',
    paddingHorizontal: spacing.md,
    paddingTop: 12,
    paddingBottom: 24,
    gap: 10,
  },
  primaryBtn: {
    height: 48,
    borderRadius: radii.sm,
    backgroundColor: colors.primaryContainer,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryLabel: {
    color: colors.onPrimary,
    fontSize: 14,
    fontFamily: 'IBMPlexSans_500Medium',
  },
  secondaryBtn: {
    height: 48,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    backgroundColor: colors.surfaceLowest,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  secondaryLabel: {
    color: colors.primary,
    fontSize: 14,
    fontFamily: 'IBMPlexSans_500Medium',
  },
  pressed: { opacity: 0.92, transform: [{ scale: 0.98 }] },
});
