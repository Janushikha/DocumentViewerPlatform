import { Injectable } from '@nestjs/common';
import type {
  ClassifiableDocumentFormat,
  DocumentClassificationResponse,
} from '@org/shared-types';
import { evaluateRiskRules } from './risk-rules';

export interface DocumentClassificationInput {
  documentId: string;
  documentVersion: string;
  format: ClassifiableDocumentFormat;
  text: string;
}

@Injectable()
export class MockDocumentAiProvider {
  classify({
    documentId,
    documentVersion,
    text,
  }: DocumentClassificationInput): DocumentClassificationResponse {
    return {
      documentId,
      documentVersion,
      provider: 'mock',
      ...evaluateRiskRules(text),
      advisory: 'Advisory only. Verify findings against the original document.',
    };
  }
}
