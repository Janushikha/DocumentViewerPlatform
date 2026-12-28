import type {
  DocumentCategory,
  DocumentAssistantResponse,
  DocumentClassificationResponse,
  DocumentFormat,
  DocumentExcerpt,
  DocumentInsightsResponse,
  DocumentListItem,
  DocumentListResponse,
  DocumentMetadata,
  DocumentRiskFinding,
  DocumentRiskLabel,
  OnlyOfficeConfigResponse,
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

function isDocumentMetadata(value: unknown): value is DocumentMetadata {
  if (!isDocumentListItem(value) || !('policy' in value)) {
    return false;
  }
  const policy = value.policy;
  return (
    typeof policy === 'object' &&
    policy !== null &&
    'access' in policy &&
    policy.access === 'read-only'
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const riskLabels: readonly DocumentRiskLabel[] = [
  'personal-identifier',
  'email-address',
  'phone-number',
  'card-like-value',
  'credential',
  'url',
  'prompt-injection',
];

function isRiskLabel(value: unknown): value is DocumentRiskLabel {
  return riskLabels.some((label) => label === value);
}

function isRiskFinding(value: unknown): value is DocumentRiskFinding {
  return (
    isRecord(value) &&
    isRiskLabel(value.label) &&
    (value.riskLevel === 'medium' || value.riskLevel === 'high') &&
    typeof value.count === 'number' &&
    Number.isInteger(value.count) &&
    value.count > 0 &&
    typeof value.rationale === 'string'
  );
}

function isClassification(
  value: unknown,
  id: string,
): value is DocumentClassificationResponse {
  return (
    isRecord(value) &&
    value.documentId === id &&
    typeof value.documentVersion === 'string' &&
    value.provider === 'mock' &&
    ['general', 'personal-data', 'financial', 'security', 'mixed'].some(
      (category) => category === value.category,
    ) &&
    ['internal', 'confidential', 'restricted'].some(
      (sensitivity) => sensitivity === value.sensitivity,
    ) &&
    ['low', 'medium', 'high'].some((level) => level === value.riskLevel) &&
    typeof value.confidence === 'number' &&
    value.confidence >= 0 &&
    value.confidence <= 1 &&
    Array.isArray(value.labels) &&
    value.labels.every(isRiskLabel) &&
    Array.isArray(value.findings) &&
    value.findings.every(isRiskFinding) &&
    typeof value.rationale === 'string' &&
    typeof value.advisory === 'string'
  );
}

function isOnlyOfficeConfig(value: unknown): value is OnlyOfficeConfigResponse {
  if (
    !isRecord(value) ||
    typeof value.documentServerUrl !== 'string' ||
    !isRecord(value.config)
  ) {
    return false;
  }
  const { documentType, document, editorConfig, token } = value.config;
  return (
    (documentType === 'word' ||
      documentType === 'cell' ||
      documentType === 'slide') &&
    isRecord(document) &&
    (document.fileType === 'docx' ||
      document.fileType === 'xlsx' ||
      document.fileType === 'pptx') &&
    typeof document.key === 'string' &&
    typeof document.title === 'string' &&
    typeof document.url === 'string' &&
    isRecord(document.permissions) &&
    document.permissions.edit === false &&
    isRecord(editorConfig) &&
    editorConfig.mode === 'view' &&
    typeof token === 'string' &&
    token.length > 0
  );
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

function documentUrl(id: string): string {
  return `${apiBaseUrl}/api/documents/${encodeURIComponent(id)}`;
}

export function getDocumentContentUrl(id: string): string {
  return `${documentUrl(id)}/content`;
}

export async function classifyDocument(
  id: string,
  signal: AbortSignal,
): Promise<DocumentClassificationResponse> {
  const response = await fetch(`${documentUrl(id)}/classify`, {
    method: 'POST',
    signal,
  });
  if (!response.ok) {
    throw new Error(`Classification failed (${response.status}). Try again.`);
  }

  const result: unknown = await response.json();
  if (!isClassification(result, id)) {
    throw new Error('The API returned an invalid classification result.');
  }
  return result;
}

function isExcerptList(value: unknown): value is DocumentExcerpt[] {
  return (
    Array.isArray(value) &&
    value.every(
      (excerpt) =>
        isRecord(excerpt) &&
        typeof excerpt.line === 'number' &&
        Number.isInteger(excerpt.line) &&
        excerpt.line > 0 &&
        typeof excerpt.text === 'string',
    )
  );
}

export async function generateDocumentInsights(
  id: string,
  signal: AbortSignal,
): Promise<DocumentInsightsResponse> {
  const response = await fetch(`${documentUrl(id)}/insights/generate`, {
    method: 'POST',
    signal,
  });
  if (!response.ok) {
    throw new Error(`Summary failed (${response.status}). Try again.`);
  }

  const result: unknown = await response.json();
  if (
    !isRecord(result) ||
    result.documentId !== id ||
    typeof result.documentVersion !== 'string' ||
    !isExcerptList(result.summary) ||
    !isExcerptList(result.actions) ||
    !isExcerptList(result.dates) ||
    !isExcerptList(result.risks) ||
    typeof result.advisory !== 'string'
  ) {
    throw new Error('The API returned an invalid summary.');
  }
  return {
    documentId: id,
    documentVersion: result.documentVersion,
    summary: result.summary,
    actions: result.actions,
    dates: result.dates,
    risks: result.risks,
    advisory: result.advisory,
  };
}

export async function askDocumentQuestion(
  id: string,
  question: string,
  signal: AbortSignal,
): Promise<DocumentAssistantResponse> {
  const response = await fetch(`${documentUrl(id)}/assistant`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question }),
    signal,
  });
  if (!response.ok) {
    throw new Error(`Question failed (${response.status}). Try again.`);
  }

  const result: unknown = await response.json();
  if (
    !isRecord(result) ||
    result.documentId !== id ||
    (result.answer !== null && typeof result.answer !== 'string') ||
    !isExcerptList(result.citations) ||
    typeof result.advisory !== 'string'
  ) {
    throw new Error('The API returned an invalid answer.');
  }
  return {
    documentId: id,
    answer: result.answer,
    citations: result.citations,
    advisory: result.advisory,
  };
}

export async function getDocumentMetadata(
  id: string,
  signal: AbortSignal,
): Promise<DocumentMetadata> {
  const response = await fetch(documentUrl(id), { signal });
  if (!response.ok) {
    throw new Error(`Document details request failed (${response.status}).`);
  }

  const payload: unknown = await response.json();
  if (!isDocumentMetadata(payload) || payload.id !== id) {
    throw new Error('The API returned invalid document details.');
  }
  return payload;
}

export async function getOnlyOfficeConfig(
  id: string,
  signal: AbortSignal,
): Promise<OnlyOfficeConfigResponse> {
  const response = await fetch(`${documentUrl(id)}/onlyoffice-config`, {
    signal,
  });
  if (response.status === 503) {
    throw new Error('Office previews need the ONLYOFFICE Docker setup.');
  }
  if (!response.ok) {
    throw new Error(`Office preview request failed (${response.status}).`);
  }
  const payload: unknown = await response.json();
  if (!isOnlyOfficeConfig(payload)) {
    throw new Error(
      'The API returned an invalid Office preview configuration.',
    );
  }
  return payload;
}
