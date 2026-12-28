import { Injectable } from '@nestjs/common';
import type {
  ClassifiableDocumentFormat,
  DocumentAssistantResponse,
  DocumentClassificationResponse,
  DocumentInsightsResponse,
} from '@org/shared-types';
import { chunkDocument, findRelevantExcerpts } from './document-excerpts';
import { containsPromptInjection, evaluateRiskRules } from './risk-rules';

const assistantAdvisory =
  'AI-generated content. Verify against the original document.';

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

  generateInsights({
    documentId,
    documentVersion,
    text,
  }: DocumentClassificationInput): DocumentInsightsResponse {
    const excerpts = chunkDocument(text);
    return {
      documentId,
      documentVersion,
      summary: excerpts.slice(0, 3),
      actions: excerpts
        .filter(({ text }) => /^\s*(?:action|task):/i.test(text))
        .slice(0, 3),
      dates: excerpts
        .filter(({ text }) => /\b\d{4}-\d{2}-\d{2}\b/.test(text))
        .slice(0, 3),
      risks: excerpts.filter(({ text }) => /^\s*risk:/i.test(text)).slice(0, 3),
      advisory: assistantAdvisory,
    };
  }

  answerQuestion(
    { documentId, text }: DocumentClassificationInput,
    question: string,
  ): DocumentAssistantResponse {
    const citations = containsPromptInjection(question)
      ? []
      : findRelevantExcerpts(chunkDocument(text), question);
    return {
      documentId,
      answer: citations.length
        ? citations.map(({ text }) => text).join(' ')
        : null,
      citations,
      advisory: assistantAdvisory,
    };
  }
}
