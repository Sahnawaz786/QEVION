import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ErrorBanner } from '@/components/auth/AuthForm';
import { KeyboardScreen } from '@/components/KeyboardScreen';
import { colors, radii, spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { parseRupeesInput } from '@/lib/money';
import { productKeys } from '@/lib/queryClient';
import { uploadProductPhoto } from '@/lib/uploadPhoto';

function generateEan13() {
  let digits = '890';
  for (let i = 0; i < 9; i += 1) digits += Math.floor(Math.random() * 10);
  let sum = 0;
  for (let i = 0; i < 12; i += 1) {
    sum += Number(digits[i]) * (i % 2 === 0 ? 1 : 3);
  }
  const check = (10 - (sum % 10)) % 10;
  return `${digits}${check}`;
}

/** Stitch: Add Product (+ edit when `id` is passed) */
export default function NewProductScreen() {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  const params = useLocalSearchParams<{
    id?: string;
    barcode?: string;
    name?: string;
    brand?: string;
    category?: string;
    imageUrl?: string;
    notes?: string;
  }>();
  const editId = typeof params.id === 'string' && params.id.length > 0 ? params.id : null;
  const isEdit = !!editId;

  const initialBarcode =
    typeof params.barcode === 'string' && params.barcode.length > 0
      ? params.barcode
      : generateEan13();

  const [mode, setMode] = useState<'use' | 'generate'>(
    isEdit || (typeof params.barcode === 'string' && params.barcode.length > 0)
      ? 'use'
      : 'generate',
  );
  const [barcode, setBarcode] = useState(initialBarcode);
  const [name, setName] = useState(typeof params.name === 'string' ? params.name : '');
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('0');
  const [sku, setSku] = useState('');
  const [color, setColor] = useState('');
  const [brand, setBrand] = useState(typeof params.brand === 'string' ? params.brand : '');
  const [category, setCategory] = useState(
    typeof params.category === 'string' ? params.category : '',
  );
  const [notes, setNotes] = useState(typeof params.notes === 'string' ? params.notes : '');
  const [photoUri, setPhotoUri] = useState(
    typeof params.imageUrl === 'string' ? params.imageUrl : '',
  );
  /** When set and equal to photoUri, save can reuse this R2 URL without re-upload. */
  const [savedRemoteUrl, setSavedRemoteUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [loadingEdit, setLoadingEdit] = useState(isEdit);

  useEffect(() => {
    if (!token || !editId) return;
    let cancelled = false;
    void (async () => {
      setLoadingEdit(true);
      try {
        const result = await api.getProduct(token, editId);
        if (cancelled) return;
        const p = result.product;
        setBarcode(p.barcode);
        setName(p.name);
        setPrice((p.pricePaise / 100).toFixed(2));
        setStock(String(p.stockQty));
        setSku(p.sku ?? '');
        setColor(p.color ?? '');
        setBrand(p.brand ?? '');
        setCategory(p.category ?? '');
        setNotes(p.notes ?? '');
        setPhotoUri(p.imageUrl ?? '');
        setSavedRemoteUrl(
          p.imageUrl && /^https?:\/\//i.test(p.imageUrl) && !p.imageUrl.startsWith('data:')
            ? p.imageUrl
            : null,
        );
        setMode('use');
        setError(null);
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : 'Could not load product');
        }
      } finally {
        if (!cancelled) setLoadingEdit(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token, editId]);

  async function applyPickedAsset(asset: ImagePicker.ImagePickerAsset) {
    setPhotoUri(asset.uri);
    setSavedRemoteUrl(null);
  }

  async function pickFromCamera() {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      setError('Camera permission is required to take a product photo');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      quality: 0.7,
    });
    if (!result.canceled && result.assets[0]) {
      await applyPickedAsset(result.assets[0]);
      setError(null);
    }
  }

  async function pickFromGallery() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError('Gallery permission is required to upload a product photo');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.7,
    });
    if (!result.canceled && result.assets[0]) {
      await applyPickedAsset(result.assets[0]);
      setError(null);
    }
  }

  function onPickPhoto() {
    Alert.alert('Product photo', 'Capture a new photo or choose one from your gallery.', [
      { text: 'Camera', onPress: () => void pickFromCamera() },
      { text: 'Gallery', onPress: () => void pickFromGallery() },
      ...(photoUri
        ? [
            {
              text: 'Remove photo',
              style: 'destructive' as const,
              onPress: () => {
                setPhotoUri('');
                setSavedRemoteUrl(null);
              },
            },
          ]
        : []),
      { text: 'Cancel', style: 'cancel' },
    ]);
  }

  const bars = useMemo(() => {
    const weights: number[] = [2, 1, 2];
    for (let i = 0; i < barcode.length; i += 1) {
      const d = Number(barcode[i]) || 0;
      weights.push((d % 3) + 1, ((d + 1) % 2) + 1, ((d + 2) % 3) + 1);
      if (i === 5) weights.push(1, 2, 1, 2, 1);
    }
    weights.push(2, 1, 2);
    return weights;
  }, [barcode]);

  function onGenerate() {
    setMode('generate');
    setBarcode(generateEan13());
  }

  function onUseCode() {
    setMode('use');
  }

  async function onSave() {
    setError(null);
    if (!token) {
      setError('Sign in again to add products');
      return;
    }
    if (!name.trim()) {
      setError('Enter a product name');
      return;
    }
    if (!barcode.trim()) {
      setError('Enter a barcode');
      return;
    }
    const priceRupees = parseRupeesInput(price);
    if (priceRupees === null) {
      setError('Enter a valid price in ₹');
      return;
    }
    if (priceRupees > 10_000_000) {
      setError('Sell price must be ₹1 crore or less');
      return;
    }
    const stockQty = Number.parseInt(stock.trim() || '0', 10);
    if (!Number.isFinite(stockQty) || stockQty < 0) {
      setError('Stock must be 0 or more');
      return;
    }

    const authToken = token;
    setSaving(true);
    try {
      let imageUrl: string | null = null;
      let imageKey: string | null = null;

      const needsPhoto = !!photoUri.trim();
      const canReuseRemote =
        needsPhoto &&
        !!savedRemoteUrl &&
        photoUri === savedRemoteUrl &&
        /^https?:\/\//i.test(savedRemoteUrl) &&
        !savedRemoteUrl.startsWith('data:');

      async function resolvePhoto() {
        if (!needsPhoto) return { imageUrl: null as string | null, imageKey: null as string | null };
        if (canReuseRemote) {
          return { imageUrl: savedRemoteUrl, imageKey: null as string | null };
        }
        setUploadingPhoto(true);
        try {
          const uploaded = await uploadProductPhoto(authToken, photoUri.trim());
          return { imageUrl: uploaded.publicUrl, imageKey: uploaded.key };
        } finally {
          setUploadingPhoto(false);
        }
      }

      ({ imageUrl, imageKey } = await resolvePhoto());

      const body = {
        name: name.trim(),
        barcode: barcode.trim(),
        priceRupees,
        stockQty,
        brand: brand.trim() || null,
        category: category.trim() || null,
        sku: sku.trim() || null,
        color: color.trim() || null,
        notes: notes.trim() || null,
        imageUrl,
        imageKey,
      };

      async function saveProduct(payload: typeof body) {
        if (isEdit) {
          if (!editId) throw new Error('Missing product id');
          return api.updateProduct(authToken, editId, payload);
        }
        return api.createProduct(authToken, payload);
      }

      let result;
      try {
        result = await saveProduct(body);
      } catch (firstError) {
        const message = firstError instanceof Error ? firstError.message : '';
        const shouldRehost =
          canReuseRemote &&
          /PUBLIC_PHOTO_BASE_URL|data:|image key|Uploaded image/i.test(message);
        if (!shouldRehost) throw firstError;
        setUploadingPhoto(true);
        try {
          const uploaded = await uploadProductPhoto(authToken, photoUri.trim());
          result = await saveProduct({
            ...body,
            imageUrl: uploaded.publicUrl,
            imageKey: uploaded.key,
          });
        } finally {
          setUploadingPhoto(false);
        }
      }
      await queryClient.invalidateQueries({ queryKey: productKeys.lists() });
      router.replace({ pathname: '/product/[id]', params: { id: result.product.id } });
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : 'Could not save product. If the photo failed, try again.',
      );
    } finally {
      setUploadingPhoto(false);
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.topBar}>
        <View style={styles.topBarTitle}>
          {isEdit ? (
            <Pressable
              onPress={() => router.back()}
              accessibilityLabel="Back"
              hitSlop={8}
              style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
              <MaterialIcons name="arrow-back" size={22} color={colors.primary} />
            </Pressable>
          ) : (
            <MaterialIcons name="inventory-2" size={22} color={colors.primary} />
          )}
          <Text style={styles.title}>{isEdit ? 'Edit product' : 'Add product'}</Text>
        </View>
        {!isEdit ? (
          <Pressable
            accessibilityLabel="Flashlight"
            style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
            <MaterialIcons name="flashlight-on" size={22} color={colors.textMuted} />
          </Pressable>
        ) : (
          <View style={styles.iconButton} />
        )}
      </View>
      {loadingEdit ? (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.primaryContainer} />
        </View>
      ) : (
      <KeyboardScreen contentContainerStyle={styles.content} offset={8}>
          <ErrorBanner message={error} />

          <View style={styles.barcodeCard}>
            <View style={styles.barcodeHeader}>
              <Text style={styles.barcodeLabel}>EAN-13 Barcode</Text>
              <View style={styles.modeToggle}>
                <Pressable
                  onPress={onUseCode}
                  style={[styles.modeBtn, mode === 'use' && styles.modeBtnActive]}>
                  <Text style={[styles.modeText, mode === 'use' && styles.modeTextActive]}>
                    Use code
                  </Text>
                </Pressable>
                <Pressable
                  onPress={onGenerate}
                  style={[styles.modeBtn, mode === 'generate' && styles.modeBtnActive]}>
                  <Text style={[styles.modeText, mode === 'generate' && styles.modeTextActive]}>
                    Generate new
                  </Text>
                </Pressable>
              </View>
            </View>
            <View style={styles.barcodeGraphic}>
              <View style={styles.barsRow}>
                {bars.map((width, index) => (
                  <View
                    key={`${index}-${width}`}
                    style={{
                      width: width * 1.5,
                      height: 56,
                      backgroundColor: index % 2 === 0 ? colors.text : 'transparent',
                    }}
                  />
                ))}
              </View>
              <TextInput
                value={barcode}
                onChangeText={setBarcode}
                style={styles.barcodeValue}
                keyboardType="number-pad"
              />
            </View>
          </View>

          <View style={styles.formCard}>
            <Pressable
              onPress={onPickPhoto}
              style={({ pressed }) => [styles.photoRow, pressed && styles.pressed]}>
              {photoUri ? (
                <Image source={{ uri: photoUri }} style={styles.photoPreview} contentFit="cover" />
              ) : (
                <View style={styles.photoIcon}>
                  <MaterialIcons name="add-a-photo" size={22} color={colors.textMuted} />
                </View>
              )}
              <View style={styles.flex}>
                <Text style={styles.fieldLabel}>Product photo</Text>
                <Text style={styles.optional}>
                  {photoUri
                    ? uploadingPhoto
                      ? 'Uploading photo…'
                      : photoUri.startsWith('http')
                        ? 'Will upload to cloud on save — tap to change'
                        : 'Compressed on save — tap to change'
                    : 'Tap to capture or upload (optional)'}
                </Text>
              </View>
              <View style={styles.photoAdd}>
                <Text style={styles.photoAddText}>{photoUri ? 'Change' : 'Add'}</Text>
              </View>
            </Pressable>

            <View>
              <Text style={styles.fieldLabel}>
                Product name <Text style={styles.required}>*</Text>
              </Text>
              <TextInput
                value={name}
                onChangeText={setName}
                style={styles.input}
                placeholder="Product name"
                placeholderTextColor="rgba(67,71,79,0.6)"
              />
            </View>

            <View style={styles.pricingBox}>
              <Text style={styles.pricingTitle}>Pricing & Stock</Text>
              <View style={styles.grid2}>
                <View style={styles.flex}>
                  <Text style={styles.fieldLabel}>
                    Sell price (₹) <Text style={styles.required}>*</Text>
                  </Text>
                  <View style={styles.priceWrap}>
                    <Text style={styles.rupee}>₹</Text>
                    <TextInput
                      value={price}
                      onChangeText={setPrice}
                      style={styles.priceInput}
                      keyboardType="decimal-pad"
                      placeholder="0.00"
                      placeholderTextColor="rgba(67,71,79,0.6)"
                    />
                  </View>
                </View>
                <View style={styles.flex}>
                  <Text style={styles.fieldLabel}>Stock quantity</Text>
                  <View style={styles.stockRow}>
                    <Pressable
                      onPress={() =>
                        setStock(String(Math.max(0, (Number.parseInt(stock, 10) || 0) - 1)))
                      }
                      style={styles.stockBtn}>
                      <Text style={styles.stockBtnText}>−</Text>
                    </Pressable>
                    <TextInput
                      value={stock}
                      onChangeText={setStock}
                      style={styles.stockInput}
                      keyboardType="number-pad"
                    />
                    <Pressable
                      onPress={() => setStock(String((Number.parseInt(stock, 10) || 0) + 1))}
                      style={styles.stockBtn}>
                      <Text style={styles.stockBtnText}>+</Text>
                    </Pressable>
                  </View>
                </View>
              </View>
            </View>

            <View style={styles.grid2}>
              <View style={styles.flex}>
                <Text style={styles.mutedLabel}>SKU (optional)</Text>
                <TextInput value={sku} onChangeText={setSku} style={styles.input} />
              </View>
              <View style={styles.flex}>
                <Text style={styles.mutedLabel}>Color (optional)</Text>
                <TextInput value={color} onChangeText={setColor} style={styles.input} />
              </View>
            </View>

            <View style={styles.grid2}>
              <View style={styles.flex}>
                <Text style={styles.mutedLabel}>Brand (optional)</Text>
                <TextInput value={brand} onChangeText={setBrand} style={styles.input} />
              </View>
              <View style={styles.flex}>
                <Text style={styles.mutedLabel}>Category (optional)</Text>
                <TextInput value={category} onChangeText={setCategory} style={styles.input} />
              </View>
            </View>

            <View>
              <Text style={styles.mutedLabel}>Notes (optional)</Text>
              <TextInput
                value={notes}
                onChangeText={setNotes}
                style={[styles.input, styles.notes]}
                multiline
                placeholder="Shelf location, supplier batch, or pack details..."
                placeholderTextColor="rgba(67,71,79,0.6)"
              />
            </View>

            <Pressable
              onPress={() => void onSave()}
              disabled={saving}
              style={({ pressed }) => [
                styles.saveBtn,
                saving && styles.disabled,
                pressed && !saving && styles.pressed,
              ]}>
              <Text style={styles.saveLabel}>
                {uploadingPhoto
                  ? 'Uploading photo…'
                  : saving
                    ? 'Saving…'
                    : isEdit
                      ? 'Save changes'
                      : 'Save to catalog'}
              </Text>
            </Pressable>
          </View>
      </KeyboardScreen>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surfaceLow },
  flex: { flex: 1 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  topBar: {
    height: 56,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.surfaceLowest,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(195,198,209,0.35)',
  },
  topBarTitle: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: {
    color: colors.primary,
    fontSize: 18,
    lineHeight: 24,
    fontFamily: 'IBMPlexSans_600SemiBold',
    letterSpacing: -0.2,
  },
  iconButton: {
    width: 36,
    height: 36,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: { padding: spacing.md, paddingTop: 12, gap: spacing.md, paddingBottom: 24 },
  barcodeCard: {
    backgroundColor: colors.surfaceLowest,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: 'rgba(195,198,209,0.6)',
    padding: spacing.md,
    gap: 12,
  },
  barcodeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  barcodeLabel: {
    fontSize: 12,
    fontFamily: 'IBMPlexSans_500Medium',
    color: colors.textMuted,
  },
  modeToggle: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceLow,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: 'rgba(195,198,209,0.4)',
    padding: 2,
  },
  modeBtn: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 6 },
  modeBtnActive: { backgroundColor: colors.surfaceLowest },
  modeText: {
    fontSize: 12,
    fontFamily: 'IBMPlexSans_500Medium',
    color: colors.textMuted,
  },
  modeTextActive: { color: colors.primary },
  barcodeGraphic: {
    borderWidth: 1,
    borderColor: 'rgba(195,198,209,0.5)',
    borderRadius: radii.sm,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  barsRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    justifyContent: 'center',
    height: 56,
    gap: 1.5,
    maxWidth: 240,
  },
  barcodeValue: {
    marginTop: 6,
    fontFamily: 'IBMPlexMono_600SemiBold',
    fontSize: 14,
    letterSpacing: 2.5,
    color: colors.text,
    textAlign: 'center',
    minWidth: 180,
  },
  formCard: {
    backgroundColor: colors.surfaceLowest,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: 'rgba(195,198,209,0.6)',
    padding: spacing.md,
    gap: 14,
  },
  photoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surfaceLow,
    borderWidth: 1,
    borderColor: 'rgba(195,198,209,0.5)',
    borderRadius: radii.sm,
    padding: 10,
  },
  photoPreview: {
    width: 56,
    height: 56,
    borderRadius: 8,
    backgroundColor: colors.surfaceLow,
  },
  photoIcon: {
    width: 44,
    height: 44,
    borderRadius: radii.sm,
    backgroundColor: colors.surfaceLowest,
    borderWidth: 1,
    borderColor: 'rgba(195,198,209,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoAdd: {
    borderWidth: 1,
    borderColor: 'rgba(195,198,209,0.6)',
    borderRadius: radii.sm,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: colors.surfaceLowest,
  },
  photoAddText: {
    color: colors.primary,
    fontSize: 12,
    fontFamily: 'IBMPlexSans_500Medium',
  },
  fieldLabel: {
    fontSize: 12,
    fontFamily: 'IBMPlexSans_500Medium',
    color: colors.text,
    marginBottom: 4,
  },
  mutedLabel: {
    fontSize: 12,
    fontFamily: 'IBMPlexSans_500Medium',
    color: colors.textMuted,
    marginBottom: 4,
  },
  optional: {
    fontSize: 11,
    fontFamily: 'IBMPlexSans_500Medium',
    color: 'rgba(67,71,79,0.7)',
  },
  required: { color: colors.danger },
  input: {
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    borderRadius: radii.sm,
    backgroundColor: colors.surfaceLowest,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    fontFamily: 'IBMPlexSans_400Regular',
    color: colors.text,
  },
  notes: { minHeight: 84, textAlignVertical: 'top' },
  pricingBox: {
    backgroundColor: colors.surfaceLow,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: 'rgba(195,198,209,0.5)',
    padding: 12,
    gap: 10,
  },
  pricingTitle: {
    fontSize: 12,
    fontFamily: 'IBMPlexSans_600SemiBold',
    color: colors.primary,
  },
  grid2: { flexDirection: 'row', gap: 12 },
  priceWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    borderRadius: radii.sm,
    backgroundColor: colors.surfaceLowest,
    paddingLeft: 12,
  },
  rupee: {
    fontSize: 14,
    fontFamily: 'IBMPlexSans_400Regular',
    color: colors.textMuted,
    marginRight: 4,
  },
  priceInput: {
    flex: 1,
    paddingVertical: 10,
    paddingRight: 12,
    fontSize: 14,
    fontFamily: 'IBMPlexSans_400Regular',
    color: colors.text,
  },
  stockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    borderRadius: radii.sm,
    backgroundColor: colors.surfaceLowest,
    overflow: 'hidden',
  },
  stockBtn: { paddingHorizontal: 10, paddingVertical: 10 },
  stockBtnText: { fontSize: 16, color: colors.textMuted },
  stockInput: {
    flex: 1,
    textAlign: 'center',
    paddingVertical: 10,
    fontSize: 14,
    fontFamily: 'IBMPlexSans_400Regular',
    color: colors.text,
  },
  saveBtn: {
    marginTop: 8,
    backgroundColor: colors.primaryContainer,
    borderRadius: radii.sm,
    paddingVertical: 14,
    alignItems: 'center',
  },
  saveLabel: {
    color: colors.onPrimary,
    fontSize: 14,
    fontFamily: 'IBMPlexSans_500Medium',
  },
  pressed: { opacity: 0.94, transform: [{ scale: 0.98 }] },
  disabled: { opacity: 0.55 },
});
