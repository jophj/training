import { Capacitor } from '@capacitor/core';

export type SaveExportResult = 'shared' | 'downloaded' | 'cancelled';

/** Web download: a temporary anchor on a Blob object URL. Also reused for the web snapshot. */
export function downloadText(fileName: string, text: string, mimeType = 'application/json'): void {
  const url = URL.createObjectURL(new Blob([text], { type: mimeType }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  // Revoke after the click has been handed to the browser; an immediate revoke can cancel it.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function isShareCancelled(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /cancel/i.test(message);
}

/**
 * Hands the export to the user. Android (D-06): write to the cache folder, then open the share
 * sheet (Share only reads files from cache). PWA: a browser download. A share sheet the user
 * closes resolves 'cancelled' rather than failing. `mimeType` only types the web download Blob;
 * the Android share target reads the file extension.
 */
export async function saveExport(
  fileName: string,
  text: string,
  dialogTitle?: string,
  mimeType = 'application/json',
): Promise<SaveExportResult> {
  if (!Capacitor.isNativePlatform()) {
    downloadText(fileName, text, mimeType);
    return 'downloaded';
  }

  const [{ Filesystem, Directory, Encoding }, { Share }] = await Promise.all([
    import('@capacitor/filesystem'),
    import('@capacitor/share'),
  ]);
  const { uri } = await Filesystem.writeFile({
    path: fileName,
    data: text,
    directory: Directory.Cache,
    encoding: Encoding.UTF8,
  });
  try {
    await Share.share({ files: [uri], dialogTitle });
    return 'shared';
  } catch (error) {
    if (isShareCancelled(error)) {
      return 'cancelled';
    }
    throw error;
  }
}
