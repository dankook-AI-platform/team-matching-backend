const maxMegabytes = 10;
const maxImageBytes = maxMegabytes * 1024 * 1024;
const maxPixels = 20_000_000;
const minSide = 200;

export const imageAccept = 'image/png,image/jpeg,image/webp';
export const imageRequirements = 'PNG, JPEG, WebP · 최대 ' + maxMegabytes + 'MB';
export const missingImageMessage = '시간표 이미지를 선택해 주세요.';
export const previewErrorMessage = '이미지 미리보기를 만들 수 없습니다. 파일을 확인하거나 다른 이미지를 선택해 주세요.';

export async function inspectImageFile(file) {
  if (!file) return { error: missingImageMessage };
  if (!file.size) return { error: '이미지가 비어 있습니다.' };
  if (file.size > maxImageBytes) {
    return { error: '이미지는 ' + maxMegabytes + 'MB 이하만 올릴 수 있습니다.' };
  }

  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const matches = (signature, offset = 0) => signature.every((value, index) => bytes[offset + index] === value);

  // The backend checks the image bytes, so the filename and MIME hint are not authoritative.
  if (matches([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return { mimeType: 'image/png' };
  if (matches([0xff, 0xd8, 0xff])) return { mimeType: 'image/jpeg' };
  if (matches([0x52, 0x49, 0x46, 0x46]) && matches([0x57, 0x45, 0x42, 0x50], 8)) {
    return { mimeType: 'image/webp' };
  }

  return { error: '이미지 파일이 아니거나 지원하지 않는 형식입니다. PNG, JPEG, WebP 이미지를 선택해 주세요.' };
}

export function getImageDimensionError(width, height) {
  if (width * height > maxPixels) return '이미지 해상도가 너무 큽니다. 2,000만 픽셀 이하로 줄여 주세요.';
  if (Math.min(width, height) < minSide) return '이미지가 너무 작습니다. 가로와 세로가 모두 200px 이상인 이미지를 선택해 주세요.';
  return '';
}

export function formatFileSize(bytes) {
  if (bytes >= 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
  if (bytes >= 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return bytes + ' B';
}
