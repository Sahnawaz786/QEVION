import {
  assertOwnedUploadWithinLimit,
  getR2Config,
  keyFromPublicUrl,
  publicUrlForKey,
} from './r2.js';

/**
 * Normalize create/update image fields to a short public R2 URL, or null.
 * Rejects data: URIs. Accepts publicUrl under PUBLIC_PHOTO_BASE_URL or imageKey.
 */
export async function resolveProductImageUrl(params: {
  userId: string;
  imageUrl?: string | null;
  imageKey?: string | null;
}): Promise<string | null> {
  const rawUrl = params.imageUrl?.trim() || '';
  const rawKey = params.imageKey?.trim() || '';

  if (rawUrl.toLowerCase().startsWith('data:')) {
    throw Object.assign(
      new Error('data: image URLs are not allowed. Upload via /uploads/presign first.'),
      { statusCode: 400 },
    );
  }

  if (!rawUrl && !rawKey) return null;

  const { publicPhotoBaseUrl } = getR2Config();
  let key: string | null = null;

  if (rawKey) {
    key = rawKey.replace(/^\//, '');
  } else if (rawUrl.startsWith(`${publicPhotoBaseUrl}/`)) {
    key = keyFromPublicUrl(rawUrl);
  } else if (/^https?:\/\//i.test(rawUrl)) {
    throw Object.assign(
      new Error(
        `imageUrl must start with PUBLIC_PHOTO_BASE_URL (${publicPhotoBaseUrl}). Upload the photo first.`,
      ),
      { statusCode: 400 },
    );
  } else {
    throw Object.assign(new Error('Invalid imageUrl'), { statusCode: 400 });
  }

  if (!key) {
    throw Object.assign(new Error('Invalid image key'), { statusCode: 400 });
  }

  await assertOwnedUploadWithinLimit({ userId: params.userId, key });
  return publicUrlForKey(key);
}
