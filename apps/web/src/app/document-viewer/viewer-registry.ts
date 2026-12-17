import type { ComponentType } from 'react';
import type { DocumentFormat, DocumentMetadata } from '@org/shared-types';
import { ImageViewer } from './viewers/image-viewer';
import { PdfViewer } from './viewers/pdf-viewer';
import { TextViewer } from './viewers/text-viewer';

export interface ViewerProps {
  document: DocumentMetadata;
  url: string;
  onLoad: () => void;
  onError: (message: string) => void;
}

const viewers: Partial<Record<DocumentFormat, ComponentType<ViewerProps>>> = {
  pdf: PdfViewer,
  png: ImageViewer,
  jpg: ImageViewer,
  jpeg: ImageViewer,
  txt: TextViewer,
  csv: TextViewer,
  json: TextViewer,
};

export function getViewer(format: DocumentFormat) {
  return viewers[format];
}
