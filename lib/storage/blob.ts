import { del, put } from "@vercel/blob";
import {
  ALLOWED_DOCUMENT_MIME_TYPES,
  MAX_DOCUMENT_SIZE_BYTES,
} from "@/lib/validation/schemas";
import { sanitizeFileName } from "@/lib/security/sanitize";

export function isBlobConfigured(): boolean {
  return Boolean(
    process.env.BLOB_READ_WRITE_TOKEN && process.env.BLOB_READ_WRITE_TOKEN.trim().length > 0
  );
}

export class StorageConfigError extends Error {
  status = 503;
  constructor(message: string) {
    super(message);
    this.name = "StorageConfigError";
  }
}

export class FileValidationError extends Error {
  status = 400;
  constructor(message: string) {
    super(message);
    this.name = "FileValidationError";
  }
}

export function validateUploadedFile(file: {
  name: string;
  type: string;
  size: number;
}): void {
  if (!file || file.size <= 0) {
    throw new FileValidationError("Uploaded file is empty.");
  }
  if (file.size > MAX_DOCUMENT_SIZE_BYTES) {
    throw new FileValidationError(
      `File exceeds maximum size of ${MAX_DOCUMENT_SIZE_BYTES / (1024 * 1024)} MB.`
    );
  }
  const allowed = ALLOWED_DOCUMENT_MIME_TYPES as readonly string[];
  if (!allowed.includes(file.type)) {
    throw new FileValidationError(
      "Unsupported file type. Allowed formats: PDF, JPG, PNG, and DOCX."
    );
  }
}

export async function uploadCompanyDocument(params: {
  companyId: string;
  fileName: string;
  mimeType: string;
  buffer: Buffer;
}): Promise<{ url: string; pathname: string }> {
  if (!isBlobConfigured()) {
    throw new StorageConfigError(
      "Vercel Blob storage is not configured. Set BLOB_READ_WRITE_TOKEN in environment variables."
    );
  }

  const safeName = sanitizeFileName(params.fileName);
  const key = `companies/${params.companyId}/documents/${Date.now()}-${crypto.randomUUID()}-${safeName}`;

  // Use private access when supported by the Vercel Blob store; fall back cleanly only if store requires public?
  // Per security requirements: "Store it securely in Vercel Blob. Use private access where supported."
  const blob = await put(key, params.buffer, {
    access: "private",
    contentType: params.mimeType,
    addRandomSuffix: false,
  });

  return {
    url: blob.url,
    pathname: blob.pathname,
  };
}

export async function fetchPrivateBlobBuffer(blobUrl: string): Promise<Buffer> {
  if (!isBlobConfigured()) {
    throw new StorageConfigError("BLOB_READ_WRITE_TOKEN is not configured.");
  }

  const res = await fetch(blobUrl, {
    headers: {
      Authorization: `Bearer ${process.env.BLOB_READ_WRITE_TOKEN}`,
    },
  });

  if (!res.ok) {
    throw new Error(`Failed to fetch blob content (HTTP ${res.status}).`);
  }

  const arr = await res.arrayBuffer();
  return Buffer.from(arr);
}

export async function deleteCompanyBlob(blobUrl: string): Promise<void> {
  if (!isBlobConfigured()) {
    throw new StorageConfigError("BLOB_READ_WRITE_TOKEN is not configured.");
  }
  await del(blobUrl);
}
