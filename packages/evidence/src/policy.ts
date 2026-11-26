// Evidence file policy.

export const MAX_EVIDENCE_BYTES = 10 * 1024 * 1024; // 10 MiB

/** MIME types accepted for evidence artifacts. */
export const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "text/plain",
  "text/csv",
  "application/json",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

export function isAllowedMimeType(mime: string): boolean {
  return ALLOWED_MIME_TYPES.has(mime.split(";")[0].trim().toLowerCase());
}

export function checkEvidenceFile(file: { sizeBytes: number; mimeType?: string }): { ok: boolean; reason?: string } {
  if (!Number.isFinite(file.sizeBytes) || file.sizeBytes <= 0) return { ok: false, reason: "empty file" };
  if (file.sizeBytes > MAX_EVIDENCE_BYTES) return { ok: false, reason: "file too large" };
  if (file.mimeType !== undefined && !isAllowedMimeType(file.mimeType)) return { ok: false, reason: "unsupported MIME type" };
  return { ok: true };
}
