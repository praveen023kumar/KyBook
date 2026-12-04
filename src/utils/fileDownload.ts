import { Capacitor, registerPlugin } from '@capacitor/core';

interface DeviceFileSaverPlugin {
  stageStart(): Promise<void>;
  stageChunk(options: { data: string }): Promise<void>;
  commitStagedFile(options: {
    filename: string;
    mimeType: string;
  }): Promise<{ saved: boolean; cancelled?: boolean; uri?: string }>;
}

const DeviceFileSaver = registerPlugin<DeviceFileSaverPlugin>('DeviceFileSaver');

function uint8ArrayToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    parts.push(String.fromCharCode(...slice));
  }
  return btoa(parts.join(''));
}

async function toBytes(input: Uint8Array | Blob | string): Promise<Uint8Array> {
  if (typeof input === 'string') {
    return new TextEncoder().encode(input);
  }
  if (input instanceof Blob) {
    return new Uint8Array(await input.arrayBuffer());
  }
  return input;
}

export const BACKUP_FILE_ACCEPT = Capacitor.isNativePlatform()
  ? '*/*'
  : '.kybook,.sqlite,.sqlite3,.db';

/**
 * Saves a file to the user's device across Android (native Storage Access Framework)
 * and web browsers.
 */
export async function saveFileToDevice(
  input: Uint8Array | Blob | string,
  filename: string,
  mimeType = 'application/octet-stream'
): Promise<'saved' | 'cancelled'> {
  if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android') {
    const bytes = await toBytes(input);
    await DeviceFileSaver.stageStart();

    // Stage bytes in 192KB chunks before launching the file picker so the
    // savedInstanceState Bundle for startActivityForResult stays tiny.
    const stageChunkBytes = 192 * 1024;
    for (let offset = 0; offset < bytes.length; offset += stageChunkBytes) {
      const slice = bytes.subarray(offset, offset + stageChunkBytes);
      await DeviceFileSaver.stageChunk({ data: uint8ArrayToBase64(slice) });
    }

    const result = await DeviceFileSaver.commitStagedFile({
      filename,
      mimeType,
    });
    return result.saved ? 'saved' : 'cancelled';
  }

  let blob: Blob;
  if (input instanceof Blob) {
    blob = input;
  } else if (typeof input === 'string') {
    blob = new Blob([input], { type: mimeType });
  } else {
    blob = new Blob([new Uint8Array(input)], { type: mimeType });
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'saved';
}
