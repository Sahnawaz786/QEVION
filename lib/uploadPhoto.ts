import * as FileSystem from 'expo-file-system/legacy';
import * as ImageManipulator from 'expo-image-manipulator';

import { api } from '@/lib/api';

const MAX_WIDTH = 1000;
const JPEG_QUALITY = 0.7;

export type UploadedPhoto = {
  publicUrl: string;
  key: string;
};

/**
 * Resize/compress a local image, get a presigned URL, PUT bytes to R2.
 * Also accepts remote http(s) images (public barcode photos) by re-hosting them.
 */
export async function uploadProductPhoto(
  token: string,
  sourceUri: string,
): Promise<UploadedPhoto> {
  if (!sourceUri.trim()) {
    throw new Error('No photo selected');
  }

  if (sourceUri.startsWith('data:')) {
    throw new Error('Invalid photo. Pick the image again and retry.');
  }

  let localUri = sourceUri;
  if (/^https?:\/\//i.test(sourceUri)) {
    const target = `${FileSystem.cacheDirectory}qevion-remote-${Date.now()}.jpg`;
    const downloaded = await FileSystem.downloadAsync(sourceUri, target);
    localUri = downloaded.uri;
  }

  const manipulated = await ImageManipulator.manipulateAsync(
    localUri,
    [{ resize: { width: MAX_WIDTH } }],
    {
      compress: JPEG_QUALITY,
      format: ImageManipulator.SaveFormat.JPEG,
    },
  );

  const contentType = 'image/jpeg';
  const presign = await api.presignUpload(token, contentType);

  const upload = await FileSystem.uploadAsync(presign.uploadUrl, manipulated.uri, {
    httpMethod: 'PUT',
    uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
    headers: {
      'Content-Type': contentType,
    },
  });

  if (upload.status < 200 || upload.status >= 300) {
    throw new Error(`Photo upload failed (${upload.status}). Check your connection and retry.`);
  }

  return { publicUrl: presign.publicUrl, key: presign.key };
}
