import { Controller, Get } from '@nestjs/common';
import type { DocumentListResponse } from '@org/shared-types';
import { LocalDocumentsService } from './local-documents.service';

@Controller('documents')
export class DocumentsController {
  constructor(private readonly documentsService: LocalDocumentsService) {}

  @Get()
  listDocuments(): DocumentListResponse {
    return this.documentsService.listDocuments();
  }
}
