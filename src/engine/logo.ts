const DB = 'qr-morph-assets';

export function decodeEmbeddedLogo(dataUrl: string): File {
  const match = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(dataUrl);
  if (!match) throw new Error('Logo proyek harus berupa data gambar tertanam.');
  const bytes = Uint8Array.from(atob(match[2]), char => char.charCodeAt(0));
  return new File([bytes], `imported-logo.${match[1] === 'jpeg' ? 'jpg' : match[1]}`, {
    type: `image/${match[1]}`
  });
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => request.result.createObjectStore('logos');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
export async function saveLogo(id: string, blob: Blob): Promise<void> {
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction('logos', 'readwrite');
    tx.objectStore('logos').put(blob, id);
    tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error);
  });
  db.close();
}
export async function loadLogo(id: string): Promise<Blob | null> {
  const db = await openDB();
  const result = await new Promise<Blob | null>((resolve, reject) => {
    const tx = db.transaction('logos', 'readonly');
    const req = tx.objectStore('logos').get(id);
    req.onsuccess = () => resolve(req.result ?? null); req.onerror = () => reject(req.error);
  });
  db.close(); return result;
}
export async function validateLogo(file: File): Promise<Blob> {
  if (file.size > 5 * 1024 * 1024) throw new Error('Logo maksimal 5 MB.');
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const png = bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  const jpg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const webp = String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP';
  if (!png && !jpg && !webp) throw new Error('Gunakan PNG, JPG, atau WebP yang valid.');
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 2048 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale)); canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return await new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Logo tidak dapat diproses.')), 'image/png'));
}
