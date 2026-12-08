// Uploaded image bytes only: the AI gateway must never fetch a caller's URL.
const MAX_IMAGE_BYTES = 12 * 1024 * 1024;
const MAX_BATCH_BYTES = 30 * 1024 * 1024;

function decodeImage(value: unknown): { url: string; bytes: number } {
  if (typeof value !== 'string' || value.length > MAX_IMAGE_BYTES * 4 / 3 + 100) {
    throw new Error('Upload an image file under 12 MB.');
  }
  const match = /^data:image\/(png|jpeg|jpg|webp|gif);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!match || match[2].length % 4 !== 0) {
    throw new Error('Upload a PNG, JPEG, WebP or GIF file instead of an image link.');
  }
  let decoded: string;
  try { decoded = atob(match[2]); } catch { throw new Error('Invalid image file.'); }
  const starts = (...bytes: number[]) => bytes.every((b, i) => decoded.charCodeAt(i) === b);
  const valid = match[1] === 'png' ? starts(137, 80, 78, 71, 13, 10, 26, 10)
    : match[1] === 'jpeg' || match[1] === 'jpg' ? starts(255, 216, 255)
    : match[1] === 'webp' ? decoded.startsWith('RIFF') && decoded.slice(8, 12) === 'WEBP'
    : decoded.startsWith('GIF87a') || decoded.startsWith('GIF89a');
  if (!valid || decoded.length > MAX_IMAGE_BYTES) throw new Error('Invalid image file.');
  return { url: value, bytes: decoded.length };
}

export function validatedImages(input: unknown): string[] {
  if (input === undefined) return [];
  if (!Array.isArray(input)) throw new Error('Images must be uploaded files.');
  let total = 0;
  return input.map(value => {
    const image = decodeImage(value);
    total += image.bytes;
    if (total > MAX_BATCH_BYTES) throw new Error('Upload fewer images at a time (30 MB maximum).');
    return image.url;
  });
}

export function validatedNamedImages(input: unknown): { id: string; url: string }[] {
  if (!Array.isArray(input)) throw new Error('Images must be uploaded files.');
  const records = input.map(value => {
    if (!value || typeof value !== 'object' || !('id' in value) || !('url' in value)
      || typeof value.id !== 'string' || value.id.length === 0 || value.id.length > 200) {
      throw new Error('Invalid image details.');
    }
    return { id: value.id, url: value.url };
  });
  const urls = validatedImages(records.map(value => value.url));
  return records.map((value, index) => ({ id: value.id, url: urls[index] }));
}