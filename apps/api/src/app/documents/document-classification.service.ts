import { Injectable, Logger } from '@nestjs/common';
import type { DocumentClassificationResponse } from '@org/shared-types';
import { LocalDocumentsService } from './local-documents.service';
import { MockDocumentAiProvider } from './mock-document-ai.provider';

@Injectable()
export class DocumentClassificationService {
  private readonly cache = new Map<string, DocumentClassificationResponse>();
  private readonly logger = new Logger(DocumentClassificationService.name);

  constructor(
    private readonly documents: LocalDocumentsService,
    private readonly provider: MockDocumentAiProvider,
  ) {}

  async classify(id: string): Promise<DocumentClassificationResponse> {
    const source = await this.documents.readAnalysisSource(id);
    const cacheKey = `${id}:${source.version}`;
    const cached = this.cache.get(cacheKey);
    if (cached) {
      return cached;
    }

    const result = this.provider.classify({
      documentId: source.document.id,
      documentVersion: source.version,
      format: source.format,
      text: source.text,
    });
    this.cache.set(cacheKey, result);
    this.logger.log(
      `Risk classification completed document=${id} version=${source.version.slice(0, 12)} risk=${result.riskLevel}`,
    );
    return result;
  }
}
