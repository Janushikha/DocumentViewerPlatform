import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { maximumAssistantQuestionLength } from '@org/shared-types';
import type {
  DocumentAssistantResponse,
  DocumentInsightsResponse,
} from '@org/shared-types';
import { LocalDocumentsService } from './local-documents.service';
import { MockDocumentAiProvider } from './mock-document-ai.provider';

@Injectable()
export class DocumentAssistantService {
  private readonly insights = new Map<string, DocumentInsightsResponse>();
  private readonly logger = new Logger(DocumentAssistantService.name);

  constructor(
    private readonly documents: LocalDocumentsService,
    private readonly provider: MockDocumentAiProvider,
  ) {}

  async generateInsights(id: string): Promise<DocumentInsightsResponse> {
    const source = await this.readDocument(id);
    const previous = this.insights.get(id);
    if (previous?.documentVersion === source.documentVersion) {
      return previous;
    }

    const result = this.provider.generateInsights(source);
    this.insights.set(id, result);
    this.logger.log(`Generated insights for document=${id}`);
    return result;
  }

  async answerQuestion(
    id: string,
    rawQuestion: unknown,
  ): Promise<DocumentAssistantResponse> {
    const question = typeof rawQuestion === 'string' ? rawQuestion.trim() : '';
    if (!question || question.length > maximumAssistantQuestionLength) {
      throw new BadRequestException(
        `Question must contain 1 to ${maximumAssistantQuestionLength} characters.`,
      );
    }

    const result = this.provider.answerQuestion(
      await this.readDocument(id),
      question,
    );
    this.logger.log(`Answered assistant request for document=${id}`);
    return result;
  }

  private async readDocument(id: string) {
    const { document, version, format, text } =
      await this.documents.readAnalysisSource(id);
    return { documentId: document.id, documentVersion: version, format, text };
  }
}
