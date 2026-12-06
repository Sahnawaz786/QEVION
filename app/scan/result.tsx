import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { KeyboardScreen } from '@/components/KeyboardScreen';

function paramString(value: string | string[] | undefined): string {
  return typeof value === 'string' ? value : '';
}

/** Stitch: Scan Result — Public Match */
export default function ScanPublicResultScreen() {
  const params = useLocalSearchParams<{
    barcode?: string;
    name?: string;
    brand?: string;
    category?: string;
    imageUrl?: string;
    ingredients?: string;
    description?: string;
  }>();

  const barcode = paramString(params.barcode);
  const brand = paramString(params.brand);
  const category = paramString(params.category);
  const imageUrl = paramString(params.imageUrl);
  const ingredients = paramString(params.ingredients);
  const description = paramString(params.description);
  const [name, setName] = useState(paramString(params.name));

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <KeyboardScreen contentContainerStyle={styles.content}>
        <View style={styles.banner}>
          <View style={styles.bannerTop}>
            <View style={styles.badge}>
              <MaterialIcons name="public" size={14} color="#FFFFFF" />
              <Text style={styles.badgeText}>Public Database Match</Text>
            </View>
            <View style={styles.barcodeChip}>
              <Text style={styles.barcodeChipText}>{barcode}</Text>
            </View>
          </View>
          <View style={styles.bannerInfoRow}>
            <MaterialIcons name="info-outline" size={16} color="#1E477C" />
            <Text style={styles.bannerBody}>
              Not in your catalog yet — details prefilled from public database
            </Text>
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.labelRow}>
            <Text style={styles.label}>Suggested name</Text>
            <View style={styles.editableRow}>
              <MaterialIcons name="edit" size={14} color="#3A5F95" />
              <Text style={styles.editable}>Editable</Text>
            </View>
          </View>
          <TextInput
            value={name}
            onChangeText={setName}
            style={styles.nameInput}
            placeholder="Product name"
            placeholderTextColor="rgba(67,71,79,0.6)"
          />
        </View>

        <View style={styles.metaGrid}>
          <View style={styles.metaCard}>
            <View style={styles.metaLabelRow}>
              <MaterialIcons name="storefront" size={16} color="#43474F" />
              <Text style={styles.metaLabel}>Brand</Text>
            </View>
            <Text style={styles.metaValue}>{brand || '—'}</Text>
          </View>
          <View style={styles.metaCard}>
            <View style={styles.metaLabelRow}>
              <MaterialIcons name="category" size={16} color="#43474F" />
              <Text style={styles.metaLabel}>Category</Text>
            </View>
            <Text style={styles.metaValue}>{category || '—'}</Text>
          </View>
        </View>
      </KeyboardScreen>

      <View style={styles.footer}>
        <Pressable
          onPress={() =>
            router.push({
              pathname: '/product/new',
              params: {
                barcode,
                name: name.trim(),
                brand: brand || undefined,
                category: category || undefined,
                imageUrl: imageUrl || undefined,
                notes: [ingredients, description].filter(Boolean).join('\n\n') || undefined,
              },
            })
          }
          style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}>
          <MaterialIcons name="add-box" size={18} color="#FFFFFF" />
          <Text style={styles.primaryLabel}>Add to catalog</Text>
        </Pressable>
        <Pressable
          onPress={() => router.back()}
          style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}>
          <MaterialIcons name="qr-code-scanner" size={18} color="#191C1E" />
          <Text style={styles.secondaryLabel}>Ignore / scan again</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F2F4F6' },
  content: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 24, gap: 16 },
  banner: {
    backgroundColor: 'rgba(213, 227, 255, 0.45)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(0, 36, 76, 0.12)',
    padding: 16,
    gap: 10,
  },
  bannerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#0B3A6E',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontFamily: 'IBMPlexSans_500Medium',
  },
  barcodeChip: {
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderWidth: 1,
    borderColor: 'rgba(195,198,209,0.5)',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  barcodeChipText: {
    fontFamily: 'IBMPlexMono_400Regular',
    fontSize: 12,
    color: '#1E477C',
  },
  bannerInfoRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  bannerBody: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    color: '#001B3C',
    fontFamily: 'IBMPlexSans_400Regular',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(195,198,209,0.7)',
    padding: 16,
    gap: 8,
  },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: {
    fontSize: 13,
    fontFamily: 'IBMPlexSans_400Regular',
    color: '#43474F',
  },
  editableRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  editable: {
    fontSize: 13,
    fontFamily: 'IBMPlexSans_500Medium',
    color: '#3A5F95',
  },
  nameInput: {
    backgroundColor: '#F7F8FA',
    borderWidth: 1,
    borderColor: 'rgba(195,198,209,0.8)',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
    fontFamily: 'IBMPlexSans_600SemiBold',
    color: '#191C1E',
    textAlign: 'center',
  },
  metaGrid: { flexDirection: 'row', gap: 12 },
  metaCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(195,198,209,0.7)',
    padding: 16,
    gap: 8,
  },
  metaLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  metaLabel: {
    fontSize: 13,
    fontFamily: 'IBMPlexSans_400Regular',
    color: '#43474F',
  },
  metaValue: {
    fontSize: 16,
    fontFamily: 'IBMPlexSans_700Bold',
    color: '#191C1E',
  },
  footer: {
    backgroundColor: '#F2F4F6',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
    gap: 10,
  },
  primaryBtn: {
    height: 52,
    borderRadius: 8,
    backgroundColor: '#0B3A6E',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryLabel: {
    color: '#FFFFFF',
    fontSize: 16,
    fontFamily: 'IBMPlexSans_600SemiBold',
  },
  secondaryBtn: {
    height: 52,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#C3C6D1',
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  secondaryLabel: {
    color: '#191C1E',
    fontSize: 16,
    fontFamily: 'IBMPlexSans_500Medium',
  },
  pressed: { opacity: 0.94, transform: [{ scale: 0.99 }] },
});
