const maxBytes = 10_000_000;
const extensions = ['wav', 'mp3', 'm4a', 'ogg', 'webm', 'flac'];

export const audioAccept = extensions.map((extension) => `.${extension}`).join(',');

export function formatBytes(bytes: number): string {
  if (bytes < 1_000) return `${bytes} bytes`;
  if (bytes < 1_000_000) return `${Math.round(bytes / 1_000)} KB`;
  return `${(bytes / 1_000_000).toFixed(1)} MB`;
}

/** Checks the extension rather than File.type, which is often empty or a video type for audio recordings. */
export function audioFileProblem(file: File): string | null {
  const extension = /\.([^.]+)$/.exec(file.name)?.[1]?.toLowerCase() ?? '';
  if (!extensions.includes(extension)) {
    return `${file.name} is not a supported audio file. Choose a WAV, MP3, M4A, OGG, WebM, or FLAC file.`;
  }
  if (file.size === 0) return `${file.name} is empty. Choose another file.`;
  if (file.size > maxBytes) {
    return `${file.name} is too large (${(file.size / 1_000_000).toFixed(2)} MB). Choose a file up to 10 MB.`;
  }
  return null;
}

export async function readAudioFile(file: File): Promise<Uint8Array> {
  try {
    return new Uint8Array(await file.arrayBuffer());
  } catch {
    throw new Error('This file could not be read. Choose it again.');
  }
}
