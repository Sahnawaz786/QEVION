import { HeadObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { randomUUID } from 'node:crypto';

export type R2Config = {
  endpoint: string;
  accessKeyId: string;
  secretAccessKey: string;
  /** Product photos use the public bucket */
  bucket: string;
  publicPhotoBaseUrl: string;
  presignTtlSeconds: number;
  maxUploadBytes: number;
};

let cachedConfig: R2Config | null = null;
let cachedClient: S3Client | null = null;

function env(...names: string[]): string | undefined {
  for (const name of names) {
    const value = process.env[name]?.trim();
    if (value) return value;
  }
  return undefined;
}

function requireEnv(...names: string[]): string {
  const value = env(...names);
  if (!value) {
    throw new Error(
      `Missing ${names.join(' or ')}. Expected R2_ENDPOINT, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_PUBLIC_BUCKET, PUBLIC_PHOTO_BASE_URL`,
    );
  }
  return value;
}

export function getR2Config(): R2Config {
  if (cachedConfig) return cachedConfig;

  const endpoint = requireEnv('R2_ENDPOINT').replace(/\/$/, '');
  const accessKeyId = requireEnv('R2_ACCESS_KEY_ID');
  const secretAccessKey = requireEnv('R2_SECRET_ACCESS_KEY');
  // Photos are public reads — prefer R2_PUBLIC_BUCKET
  const bucket = requireEnv('R2_PUBLIC_BUCKET', 'R2_PRIVATE_BUCKET');
  const publicPhotoBaseUrl = requireEnv('PUBLIC_PHOTO_BASE_URL').replace(/\/$/, '');

  const presignTtlSeconds = Number(process.env.PRESIGN_TTL_SECONDS ?? 300);
  const maxUploadBytes = Number(process.env.MAX_UPLOAD_BYTES ?? 1_000_000);

  if (!Number.isFinite(presignTtlSeconds) || presignTtlSeconds < 30 || presignTtlSeconds > 3600) {
    throw new Error('PRESIGN_TTL_SECONDS must be between 30 and 3600');
  }
  if (!Number.isFinite(maxUploadBytes) || maxUploadBytes < 10_000 || maxUploadBytes > 20 * 1024 * 1024) {
    throw new Error('MAX_UPLOAD_BYTES must be between 10000 and 20971520');
  }

  cachedConfig = {
    endpoint,
    accessKeyId,
    secretAccessKey,
    bucket,
    publicPhotoBaseUrl,
    presignTtlSeconds,
    maxUploadBytes,
  };
  return cachedConfig;
}

export function getR2Client(): S3Client {
  if (cachedClient) return cachedClient;
  const config = getR2Config();
  cachedClient = new S3Client({
    region: 'auto',
    endpoint: config.endpoint,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
  });
  return cachedClient;
}

const ALLOWED_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

export function extensionForContentType(contentType: string): string | null {
  return ALLOWED_TYPES[contentType] ?? null;
}

export function isAllowedContentType(contentType: string): boolean {
  return contentType in ALLOWED_TYPES;
}

export function publicUrlForKey(key: string): string {
  const { publicPhotoBaseUrl } = getR2Config();
  return `${publicPhotoBaseUrl}/${key}`;
}

export function keyFromPublicUrl(url: string): string | null {
  const { publicPhotoBaseUrl } = getR2Config();
  const prefix = `${publicPhotoBaseUrl}/`;
  if (!url.startsWith(prefix)) return null;
  return url.slice(prefix.length);
}

export function isOwnedProductKey(key: string, userId: string): boolean {
  return key.startsWith(`products/${userId}/`) && !key.includes('..');
}

export async function createPresignedUpload(params: {
  userId: string;
  contentType: string;
}): Promise<{ uploadUrl: string; key: string; publicUrl: string; expiresIn: number }> {
  const ext = extensionForContentType(params.contentType);
  if (!ext) {
    throw new Error('contentType must be image/jpeg, image/png, or image/webp');
  }

  const config = getR2Config();
  const client = getR2Client();
  const key = `products/${params.userId}/${randomUUID()}.${ext}`;

  const command = new PutObjectCommand({
    Bucket: config.bucket,
    Key: key,
    ContentType: params.contentType,
  });

  const uploadUrl = await getSignedUrl(client, command, {
    expiresIn: config.presignTtlSeconds,
  });

  return {
    uploadUrl,
    key,
    publicUrl: publicUrlForKey(key),
    expiresIn: config.presignTtlSeconds,
  };
}

export async function assertOwnedUploadWithinLimit(params: {
  userId: string;
  key: string;
}): Promise<void> {
  if (!isOwnedProductKey(params.key, params.userId)) {
    throw Object.assign(new Error('image key is not owned by this user'), { statusCode: 400 });
  }

  const config = getR2Config();
  const client = getR2Client();
  try {
    const head = await client.send(
      new HeadObjectCommand({
        Bucket: config.bucket,
        Key: params.key,
      }),
    );

    const size = head.ContentLength ?? 0;
    if (size <= 0) {
      throw Object.assign(new Error('Uploaded image not found in storage'), { statusCode: 400 });
    }
    if (size > config.maxUploadBytes) {
      throw Object.assign(
        new Error(`Image exceeds max size of ${config.maxUploadBytes} bytes`),
        { statusCode: 400 },
      );
    }
  } catch (error) {
    if (error && typeof error === 'object' && 'statusCode' in error) throw error;
    throw Object.assign(new Error('Uploaded image not found in storage'), { statusCode: 400 });
  }
}

export async function putObjectBuffer(params: {
  key: string;
  body: Buffer;
  contentType: string;
}): Promise<void> {
  const config = getR2Config();
  const client = getR2Client();
  await client.send(
    new PutObjectCommand({
      Bucket: config.bucket,
      Key: params.key,
      Body: params.body,
      ContentType: params.contentType,
    }),
  );
}
