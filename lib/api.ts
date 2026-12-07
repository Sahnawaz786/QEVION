import Constants from 'expo-constants';

/**
 * Dev PC LAN IP (works for physical phone + emulator when API binds 0.0.0.0).
 * Contabo later: set EXPO_PUBLIC_API_URL=https://inventory.quivom.com
 */
const DEV_API_URL = 'http://192.168.1.11:3001';

const fromExtra = Constants.expoConfig?.extra?.apiUrl as string | undefined;
const fromEnv = process.env.EXPO_PUBLIC_API_URL;

export const API_URL = (fromEnv || fromExtra || DEV_API_URL).replace(/\/$/, '');

export type AuthUser = {
  id: string;
  email: string;
  shopName: string | null;
};

export type AuthResponse = {
  token: string;
  user: AuthUser;
};

export type Product = {
  id: string;
  name: string;
  barcode: string;
  pricePaise: number;
  priceRupees: number;
  stockQty: number;
  brand: string | null;
  category: string | null;
  sku: string | null;
  color: string | null;
  notes: string | null;
  imageUrl: string | null;
  createdAt: string;
  updatedAt: string;
};

/** Lean row from GET /products list */
export type ProductListItem = {
  id: string;
  name: string;
  barcode: string;
  pricePaise: number;
  priceRupees: number;
  stockQty: number;
  brand: string | null;
  category: string | null;
  imageUrl: string | null;
  createdAt: string;
};

export type ProductListResponse = {
  items: ProductListItem[];
  nextCursor: string | null;
};

export type PresignUploadResponse = {
  uploadUrl: string;
  key: string;
  publicUrl: string;
  expiresIn: number;
};

export type PublicBarcodeSuggestion = {
  barcode: string;
  name: string;
  brand: string | null;
  category: string | null;
  imageUrl: string | null;
  images: string[];
  ingredients: string | null;
  description: string | null;
  quantity: string | null;
  suggestedPrice: number | null;
  suggestedPriceCurrency: string | null;
  source: 'upcitemdb' | 'openfoodfacts' | 'merged';
};

export type BarcodeLookupResult =
  | { match: 'catalog'; product: Product }
  | { match: 'public'; suggestion: PublicBarcodeSuggestion }
  | { match: 'none'; barcode: string };

type ApiErrorBody = {
  error?: string;
  message?: string;
};

export type ProductWriteBody = {
  name: string;
  barcode: string;
  priceRupees: number;
  stockQty?: number;
  brand?: string | null;
  category?: string | null;
  sku?: string | null;
  color?: string | null;
  notes?: string | null;
  imageUrl?: string | null;
  imageKey?: string | null;
};

async function request<T>(
  path: string,
  options: RequestInit & { token?: string | null } = {},
): Promise<T> {
  const { token, headers, ...rest } = options;
  const url = `${API_URL}${path}`;
  const hasBody = rest.body != null;

  let response: Response;
  try {
    response = await fetch(url, {
      ...rest,
      headers: {
        Accept: 'application/json',
        ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
    });
  } catch {
    throw new Error(
      `Cannot reach API at ${API_URL}. Is the server running, and is your phone on the same Wi‑Fi?`,
    );
  }

  const data = (await response.json().catch(() => ({}))) as T & ApiErrorBody;
  if (!response.ok) {
    throw new Error(data.error || data.message || `Request failed (${response.status})`);
  }
  return data;
}

export const api = {
  sendRegistrationOtp(body: { email: string }) {
    return request<{ ok: true; message: string }>('/auth/send-registration-otp', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },
  verifyRegistrationOtp(body: { email: string; otp: string }) {
    return request<{ ok: true; message: string }>('/auth/verify-registration-otp', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },
  register(body: { email: string; password: string; shopName?: string; otp: string }) {
    return request<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },
  login(body: { email: string; password: string }) {
    return request<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },
  forgotPassword(body: { email: string }) {
    return request<{ ok: true; message: string }>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },
  resetPassword(body: { token: string; password: string }) {
    return request<{ ok: true; message: string }>('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },
  me(token: string) {
    return request<{ user: AuthUser }>('/auth/me', { token });
  },
  listProducts(token: string, params?: { limit?: number; cursor?: string | null }) {
    const search = new URLSearchParams();
    if (params?.limit != null) search.set('limit', String(params.limit));
    if (params?.cursor) search.set('cursor', params.cursor);
    const qs = search.toString();
    return request<ProductListResponse>(`/products${qs ? `?${qs}` : ''}`, { token });
  },
  getProduct(token: string, id: string) {
    return request<{ product: Product }>(`/products/${id}`, { token });
  },
  getProductByBarcode(token: string, barcode: string) {
    return request<{ product: Product }>(
      `/products/by-barcode/${encodeURIComponent(barcode)}`,
      { token },
    );
  },
  lookupBarcode(token: string, barcode: string) {
    return request<BarcodeLookupResult>(
      `/lookup/barcode/${encodeURIComponent(barcode)}`,
      { token },
    );
  },
  presignUpload(token: string, contentType: string) {
    return request<PresignUploadResponse>('/uploads/presign', {
      method: 'POST',
      token,
      body: JSON.stringify({ contentType }),
    });
  },
  createProduct(token: string, body: ProductWriteBody) {
    return request<{ product: Product }>('/products', {
      method: 'POST',
      token,
      body: JSON.stringify(body),
    });
  },
  updateProduct(token: string, id: string, body: Partial<ProductWriteBody>) {
    return request<{ product: Product }>(`/products/${id}`, {
      method: 'PATCH',
      token,
      body: JSON.stringify(body),
    });
  },
  deleteProduct(token: string, id: string) {
    return request<{ ok: true }>(`/products/${id}`, {
      method: 'DELETE',
      token,
    });
  },
  adjustStock(token: string, id: string, delta: number) {
    return request<{ product: Product }>(`/products/${id}/stock`, {
      method: 'POST',
      token,
      body: JSON.stringify({ delta }),
    });
  },
};
