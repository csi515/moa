export interface FileUploadConstraint {
  allowedMimes: readonly string[];
  maxBytes: number;
  unsupportedMimeMessage?: string;
  emptyFileMessage?: string;
  oversizeMessage?: string;
}

export const DOCUMENT_UPLOAD_ALLOWED_MIMES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
] as const;

export const DEFAULT_DOCUMENT_MAX_BYTES = 10 * 1024 * 1024;

export function formatMaxSizeMb(maxBytes: number): string {
  const mb = maxBytes / (1024 * 1024);
  return Number.isInteger(mb) ? `${mb}MB` : `${mb.toFixed(1)}MB`;
}

/**
 * Validate file MIME type and byte size against an explicit allowlist before upload.
 * Returns a localized error message when invalid, or `null` when valid.
 */
export function validateUploadFile(
  file: { type: string; size: number },
  constraint: FileUploadConstraint
): string | null {
  const mime = (file.type || '').trim().toLowerCase();
  if (!constraint.allowedMimes.includes(mime)) {
    return constraint.unsupportedMimeMessage ?? '허용되지 않은 파일 형식입니다.';
  }
  if (!Number.isFinite(file.size) || file.size <= 0) {
    return constraint.emptyFileMessage ?? '빈 파일은 업로드할 수 없습니다.';
  }
  if (file.size > constraint.maxBytes) {
    return (
      constraint.oversizeMessage ??
      `파일 크기는 최대 ${formatMaxSizeMb(constraint.maxBytes)}까지 업로드할 수 있습니다.`
    );
  }
  return null;
}

export function buildAcceptAttribute(allowedMimes: readonly string[]): string {
  return allowedMimes.join(',');
}
