import { normalizeBarcode } from './barcodeNormalize.js';

export type PublicBarcodeMatch = {
  barcode: string;
  name: string;
  brand: string | null;
  category: string | null;
  imageUrl: string | null;
  images: string[];
  ingredients: string | null;
  description: string | null;
  quantity: string | null;
  /** Online reference price when known (often USD from UPCitemdb). Not your shop price. */
  suggestedPrice: number | null;
  suggestedPriceCurrency: string | null;
  source: 'upcitemdb' | 'openfoodfacts' | 'merged';
};

type UpcItem = {
  title?: string;
  brand?: string;
  category?: string;
  description?: string;
  images?: string[];
  lowest_recorded_price?: number;
  highest_recorded_price?: number;
  currency?: string;
  offers?: { price?: number; currency?: string }[];
};

type OffProduct = {
  product_name?: string;
  product_name_en?: string;
  generic_name?: string;
  brands?: string;
  categories?: string;
  quantity?: string;
  ingredients_text?: string;
  ingredients_text_en?: string;
  image_front_url?: string;
  image_front_large_url?: string;
  image_front_small_url?: string;
  image_url?: string;
  image_ingredients_url?: string;
  image_nutrition_url?: string;
  image_packaging_url?: string;
  selected_images?: {
    front?: {
      display?: Record<string, string>;
      small?: Record<string, string>;
      thumb?: Record<string, string>;
    };
  };
};

function firstCategory(raw?: string): string | null {
  return (
    raw
      ?.split(',')
      .map((part) => part.trim())
      .filter(Boolean)[0] || null
  );
}

/** Prefer full-size Open Food Facts assets over .400 / thumb variants. */
function upgradeImageUrl(url: string): string {
  let next = url.trim();
  if (!next) return next;
  // OFF numbered sizes → full
  next = next.replace(/\.(100|200|400)\.(jpe?g|png|webp)(\?.*)?$/i, '.full.$2$3');
  next = next.replace(/\/(100|200|400)\.(jpe?g|png|webp)(\?.*)?$/i, '/full.$2$3');
  // Amazon-style size tokens → drop when possible
  next = next.replace(/\._[A-Z]{2}\d+_\./g, '.');
  return next;
}

function imageScore(url: string): number {
  const u = url.toLowerCase();
  let score = 0;
  if (u.includes('openfoodfacts')) score += 30;
  if (u.includes('.full.')) score += 40;
  if (u.includes('front')) score += 15;
  if (u.includes('large')) score += 20;
  if (/\.(100|200|thumb)/.test(u)) score -= 40;
  if (/\.400\./.test(u)) score -= 10;
  if (u.includes('ingredients') || u.includes('nutrition')) score -= 5;
  return score;
}

function uniqSortedImages(urls: (string | null | undefined)[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of urls) {
    if (!raw) continue;
    const url = upgradeImageUrl(raw);
    if (!url || seen.has(url)) continue;
    seen.add(url);
    out.push(url);
  }
  return out.sort((a, b) => imageScore(b) - imageScore(a));
}

function langValues(map?: Record<string, string>): string[] {
  if (!map) return [];
  return Object.values(map);
}

async function lookupUpcItemDb(barcode: string): Promise<Partial<PublicBarcodeMatch> | null> {
  const url = `https://api.upcitemdb.com/prod/trial/lookup?upc=${encodeURIComponent(barcode)}`;
  const response = await fetch(url, {
    headers: {
      Accept: 'application/json',
      'Accept-Encoding': 'gzip',
    },
  });
  if (!response.ok) return null;

  const data = (await response.json()) as {
    code?: string;
    items?: UpcItem[];
  };
  const item = data.items?.[0];
  if (!item?.title) return null;

  const offerPrice = item.offers?.find((o) => typeof o.price === 'number')?.price;
  const suggestedPrice =
    typeof item.lowest_recorded_price === 'number'
      ? item.lowest_recorded_price
      : typeof offerPrice === 'number'
        ? offerPrice
        : null;

  const images = uniqSortedImages(item.images ?? []);

  return {
    barcode,
    name: item.title.trim(),
    brand: item.brand?.trim() || null,
    category: item.category?.trim() || null,
    description: item.description?.trim() || null,
    imageUrl: images[0] ?? null,
    images,
    ingredients: null,
    quantity: null,
    suggestedPrice,
    suggestedPriceCurrency: suggestedPrice != null ? item.currency?.trim() || 'USD' : null,
    source: 'upcitemdb',
  };
}

async function lookupOpenFoodFacts(barcode: string): Promise<Partial<PublicBarcodeMatch> | null> {
  const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(barcode)}`;
  const response = await fetch(url, {
    headers: {
      Accept: 'application/json',
      'User-Agent': 'QEVION/1.0 (shop inventory; https://github.com/local)',
    },
  });
  if (!response.ok) return null;

  const data = (await response.json()) as {
    status?: number;
    product?: OffProduct;
  };

  if (data.status !== 1 || !data.product) return null;
  const product = data.product;
  const name =
    product.product_name?.trim() ||
    product.product_name_en?.trim() ||
    product.generic_name?.trim();
  if (!name) return null;

  const front = product.selected_images?.front;
  const images = uniqSortedImages([
    product.image_front_large_url,
    ...langValues(front?.display),
    product.image_front_url,
    product.image_url,
    product.image_packaging_url,
    product.image_ingredients_url,
    product.image_nutrition_url,
    ...langValues(front?.small),
  ]);

  return {
    barcode,
    name,
    brand: product.brands?.split(',')[0]?.trim() || null,
    category: firstCategory(product.categories),
    description: null,
    imageUrl: images[0] ?? null,
    images,
    ingredients:
      product.ingredients_text?.trim() || product.ingredients_text_en?.trim() || null,
    quantity: product.quantity?.trim() || null,
    suggestedPrice: null,
    suggestedPriceCurrency: null,
    source: 'openfoodfacts',
  };
}

function mergeMatches(
  barcode: string,
  upc: Partial<PublicBarcodeMatch> | null,
  off: Partial<PublicBarcodeMatch> | null,
): PublicBarcodeMatch | null {
  if (!upc && !off) return null;

  // Prefer OFF product photos first, then UPC marketplace shots
  const images = uniqSortedImages([...(off?.images ?? []), ...(upc?.images ?? [])]);
  const name = off?.name || upc?.name;
  if (!name) return null;

  const both = Boolean(upc && off);
  return {
    barcode,
    name,
    brand: off?.brand || upc?.brand || null,
    category: off?.category || upc?.category || null,
    description: upc?.description || off?.description || null,
    imageUrl: images[0] ?? null,
    images,
    ingredients: off?.ingredients || upc?.ingredients || null,
    quantity: off?.quantity || upc?.quantity || null,
    suggestedPrice: upc?.suggestedPrice ?? off?.suggestedPrice ?? null,
    suggestedPriceCurrency:
      upc?.suggestedPriceCurrency ?? off?.suggestedPriceCurrency ?? null,
    source: both ? 'merged' : off ? 'openfoodfacts' : 'upcitemdb',
  };
}

/** UPCitemdb + Open Food Facts in parallel; merge richest fields. */
export async function lookupPublicBarcode(barcode: string): Promise<PublicBarcodeMatch | null> {
  const cleaned = normalizeBarcode(barcode);
  if (!cleaned) return null;

  const [upcResult, offResult] = await Promise.allSettled([
    lookupUpcItemDb(cleaned),
    lookupOpenFoodFacts(cleaned),
  ]);

  const upc = upcResult.status === 'fulfilled' ? upcResult.value : null;
  const off = offResult.status === 'fulfilled' ? offResult.value : null;
  return mergeMatches(cleaned, upc, off);
}
