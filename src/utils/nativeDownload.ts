import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

/**
 * Saves & shares a file on Capacitor Android/iOS, or triggers a browser download on web.
 */
export async function saveOrShareFile(params: {
  filename: string;
  mimeType: string;
  blob: Blob;
}): Promise<void> {
  if (!Capacitor.isNativePlatform()) {
    const url = URL.createObjectURL(params.blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = params.filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    return;
  }

  const buffer = await params.blob.arrayBuffer();
  const base64Data = uint8ToBase64(new Uint8Array(buffer));

  const saved = await Filesystem.writeFile({
    path: params.filename,
    data: base64Data,
    directory: Directory.Cache,
  });

  await Share.share({
    title: params.filename,
    url: saved.uri,
    dialogTitle: `Save or Share ${params.filename}`,
  });
}
