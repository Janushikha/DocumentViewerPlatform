import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { DocumentsController } from './documents.controller';
import { DocumentClassificationService } from './document-classification.service';
import { LocalDocumentsService } from './local-documents.service';
import { MockDocumentAiProvider } from './mock-document-ai.provider';
import { OnlyOfficeService } from './onlyoffice.service';

@Module({
  imports: [JwtModule.register({})],
  controllers: [DocumentsController],
  providers: [
    LocalDocumentsService,
    OnlyOfficeService,
    MockDocumentAiProvider,
    DocumentClassificationService,
  ],
})
export class DocumentsModule {}
