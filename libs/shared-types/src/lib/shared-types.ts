export type DocumentFormat =
  | 'pdf'
  | 'docx'
  | 'xlsx'
  | 'pptx'
  | 'png'
  | 'jpg'
  | 'jpeg'
  | 'txt'
  | 'csv'
  | 'json';

export type DocumentCategory = 'pdf' | 'office' | 'image' | 'text' | 'data';

export interface DocumentListItem {
  id: string;
  title: string;
  format: DocumentFormat;
  mimeType: string;
  category: DocumentCategory;
}

export interface DocumentListResponse {
  documents: DocumentListItem[];
}

export interface DocumentMetadata extends DocumentListItem {
  policy: {
    access: 'read-only';
  };
}

export type OfficeDocumentFormat = Extract<
  DocumentFormat,
  'docx' | 'xlsx' | 'pptx'
>;

export interface OnlyOfficeConfigResponse {
  documentServerUrl: string;
  config: {
    documentType: 'word' | 'cell' | 'slide';
    document: {
      fileType: OfficeDocumentFormat;
      key: string;
      title: string;
      url: string;
      permissions: { edit: false };
    };
    editorConfig: { mode: 'view' };
    token: string;
  };
}

export type ClassifiableDocumentFormat = Extract<
  DocumentFormat,
  'txt' | 'csv' | 'json'
>;

export function isClassifiableFormat(
  format: DocumentFormat,
): format is ClassifiableDocumentFormat {
  return format === 'txt' || format === 'csv' || format === 'json';
}

export type DocumentRiskLevel = 'low' | 'medium' | 'high';
export type DocumentSensitivity = 'internal' | 'confidential' | 'restricted';
export type DocumentClassificationCategory =
  'general' | 'personal-data' | 'financial' | 'security' | 'mixed';
export type DocumentRiskLabel =
  | 'personal-identifier'
  | 'email-address'
  | 'phone-number'
  | 'card-like-value'
  | 'credential'
  | 'url'
  | 'prompt-injection';

export interface DocumentRiskFinding {
  label: DocumentRiskLabel;
  riskLevel: Exclude<DocumentRiskLevel, 'low'>;
  count: number;
  rationale: string;
}

export interface DocumentClassificationResponse {
  documentId: string;
  documentVersion: string;
  provider: 'mock';
  category: DocumentClassificationCategory;
  sensitivity: DocumentSensitivity;
  riskLevel: DocumentRiskLevel;
  confidence: number;
  labels: DocumentRiskLabel[];
  findings: DocumentRiskFinding[];
  rationale: string;
  advisory: string;
}

export const maximumAssistantQuestionLength = 300;

export interface DocumentExcerpt {
  line: number;
  text: string;
}

export interface DocumentInsightsResponse {
  documentId: string;
  documentVersion: string;
  summary: DocumentExcerpt[];
  actions: DocumentExcerpt[];
  dates: DocumentExcerpt[];
  risks: DocumentExcerpt[];
  advisory: string;
}

export interface DocumentAssistantResponse {
  documentId: string;
  answer: string | null;
  citations: DocumentExcerpt[];
  advisory: string;
}

export interface HealthResponse {
  status: 'ok';
}
