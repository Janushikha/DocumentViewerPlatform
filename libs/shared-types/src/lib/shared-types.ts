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

export interface HealthResponse {
  status: 'ok';
}
