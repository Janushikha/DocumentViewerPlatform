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

export interface HealthResponse {
  status: 'ok';
}
