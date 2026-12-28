import type { ServerResponse } from 'node:http';
import {
  Body,
  Controller,
  Get,
  Header,
  Headers,
  HttpException,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  Res,
  StreamableFile,
} from '@nestjs/common';
import type {
  DocumentAssistantResponse,
  DocumentInsightsResponse,
  DocumentListResponse,
  DocumentClassificationResponse,
  DocumentMetadata,
  OnlyOfficeConfigResponse,
} from '@org/shared-types';
import { DocumentAssistantService } from './document-assistant.service';
import { DocumentClassificationService } from './document-classification.service';
import { LocalDocumentsService } from './local-documents.service';
import { OnlyOfficeService } from './onlyoffice.service';
import { parsePdfRange } from './pdf-range';

@Controller('documents')
export class DocumentsController {
  constructor(
    private readonly documentsService: LocalDocumentsService,
    private readonly onlyOffice: OnlyOfficeService,
    private readonly classification: DocumentClassificationService,
    private readonly assistant: DocumentAssistantService,
  ) {}

  @Get()
  listDocuments(): DocumentListResponse {
    return this.documentsService.listDocuments();
  }

  @Get(':id')
  getMetadata(@Param('id') id: string): DocumentMetadata {
    return this.documentsService.getMetadata(id);
  }

  @Post(':id/classify')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  classifyDocument(
    @Param('id') id: string,
  ): Promise<DocumentClassificationResponse> {
    return this.classification.classify(id);
  }

  @Post(':id/insights/generate')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  generateInsights(@Param('id') id: string): Promise<DocumentInsightsResponse> {
    return this.assistant.generateInsights(id);
  }

  @Post(':id/assistant')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  answerQuestion(
    @Param('id') id: string,
    @Body('question') question: unknown,
  ): Promise<DocumentAssistantResponse> {
    return this.assistant.answerQuestion(id, question);
  }

  @Get(':id/onlyoffice-config')
  @Header('Cache-Control', 'no-store')
  getOnlyOfficeConfig(
    @Param('id') id: string,
  ): Promise<OnlyOfficeConfigResponse> {
    return this.onlyOffice.getConfig(id);
  }

  @Get(':id/onlyoffice-content')
  @Header('Cache-Control', 'no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  async getOnlyOfficeContent(
    @Param('id') id: string,
    @Query('token') token: unknown,
  ): Promise<StreamableFile> {
    const { file, size, mimeType } = await this.onlyOffice.openContent(
      id,
      token,
    );
    return new StreamableFile(file.createReadStream(), {
      type: mimeType,
      disposition: 'inline',
      length: size,
    });
  }

  @Get(':id/content')
  @Header('X-Content-Type-Options', 'nosniff')
  async getContent(
    @Param('id') id: string,
    @Headers('range') rangeHeader: string | undefined,
    @Res({ passthrough: true }) response: ServerResponse,
  ): Promise<StreamableFile> {
    const { file, size, mimeType } =
      await this.documentsService.openContent(id);
    const range =
      mimeType === 'application/pdf'
        ? parsePdfRange(rangeHeader, size)
        : undefined;

    if (mimeType === 'application/pdf') {
      response.setHeader('Accept-Ranges', 'bytes');
    }

    if (range === null) {
      await file.close();
      response.setHeader('Content-Range', `bytes */${size}`);
      throw new HttpException(
        'Requested PDF range is unsatisfiable.',
        HttpStatus.REQUESTED_RANGE_NOT_SATISFIABLE,
      );
    }

    if (range) {
      response.statusCode = HttpStatus.PARTIAL_CONTENT;
      response.setHeader(
        'Content-Range',
        `bytes ${range.start}-${range.end}/${size}`,
      );
    }

    return new StreamableFile(file.createReadStream(range), {
      type: mimeType,
      disposition: 'inline',
      length: range ? range.end - range.start + 1 : size,
    });
  }
}
