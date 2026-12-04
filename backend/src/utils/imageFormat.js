const JPEG_SIGNATURE = [0xff, 0xd8, 0xff];
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function matchesSignature(buffer, signature) {
  if (buffer.length < signature.length) {
    return false;
  }
  return signature.every((byte, index) => buffer[index] === byte);
}

export function detectImageFormat(buffer) {
  if (matchesSignature(buffer, JPEG_SIGNATURE)) {
    return 'image/jpeg';
  }
  if (matchesSignature(buffer, PNG_SIGNATURE)) {
    return 'image/png';
  }
  return null;
}

export function extensionForMime(mimeType) {
  return mimeType === 'image/png' ? 'png' : 'jpg';
}
