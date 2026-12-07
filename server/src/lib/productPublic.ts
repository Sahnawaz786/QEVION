import type { Product } from '@prisma/client';

/** Canonical product shape for REST + sync (BigInt syncSeq → string). */
export function publicProduct(product: Product) {
  return {
    id: product.id,
    name: product.name,
    barcode: product.barcode,
    pricePaise: product.pricePaise,
    priceRupees: product.pricePaise / 100,
    stockQty: product.stockQty,
    brand: product.brand,
    category: product.category,
    sku: product.sku,
    color: product.color,
    notes: product.notes,
    imageUrl: product.imageUrl,
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
    deletedAt: product.deletedAt,
    syncSeq: product.syncSeq.toString(),
  };
}

export const productListSelect = {
  id: true,
  name: true,
  barcode: true,
  pricePaise: true,
  stockQty: true,
  brand: true,
  category: true,
  imageUrl: true,
  createdAt: true,
} as const;

export function notDeleted() {
  return { deletedAt: null as null };
}
