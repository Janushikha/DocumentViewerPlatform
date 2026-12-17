import type { ServerResponse } from 'node:http';
import {
  Controller,
  Get,
  Header,
  Headers,
  HttpException,
  HttpStatus,
  Param,
  Res,
  StreamableFile,
} from '@nestjs/common';
import type { DocumentListResponse, DocumentMetadata } from '@org/shared-types';
import { LocalDocumentsService } from './local-documents.service';
import { parsePdfRange } from './pdf-range';

@Controller('documents')
export class DocumentsController {
  constructor(private readonly documentsService: LocalDocumentsService) {}

  @Get()
  listDocuments(): DocumentListResponse {
    return this.documentsService.listDocuments();
  }

  @Get(':id')
  getMetadata(@Param('id') id: string): DocumentMetadata {
    return this.documentsService.getMetadata(id);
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
