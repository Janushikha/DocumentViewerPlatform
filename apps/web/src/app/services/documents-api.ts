import type {
  DocumentCategory,
  DocumentFormat,
  DocumentListItem,
  DocumentListResponse,
} from '@org/shared-types';

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000';

const formats: readonly DocumentFormat[] = [
  'pdf',
  'docx',
  'xlsx',
  'pptx',
  'png',
  'jpg',
  'jpeg',
  'txt',
  'csv',
  'json',
];

const categories: readonly DocumentCategory[] = [
  'pdf',
  'office',
  'image',
  'text',
  'data',
];

function isDocumentListItem(value: unknown): value is DocumentListItem {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const item = value as Record<string, unknown>;
  return (
    typeof item.id === 'string' &&
    typeof item.title === 'string' &&
    typeof item.mimeType === 'string' &&
    typeof item.format === 'string' &&
    formats.some((format) => format === item.format) &&
    typeof item.category === 'string' &&
    categories.some((category) => category === item.category)
  );
}

function isDocumentListResponse(value: unknown): value is DocumentListResponse {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const documents = (value as Record<string, unknown>).documents;
  return Array.isArray(documents) && documents.every(isDocumentListItem);
}

export async function getDocuments(
  signal?: AbortSignal,
): Promise<DocumentListItem[]> {
  const response = await fetch(`${apiBaseUrl}/api/documents`, { signal });

  if (!response.ok) {
    throw new Error(`Catalogue request failed (${response.status}).`);
  }

  const payload: unknown = await response.json();
  if (!isDocumentListResponse(payload)) {
    throw new Error('The API returned an invalid document catalogue.');
  }

  return payload.documents;
}
