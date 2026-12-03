import { Module } from '@nestjs/common';
import { DocumentsController } from './documents.controller';
import { LocalDocumentsService } from './local-documents.service';

@Module({
  controllers: [DocumentsController],
  providers: [LocalDocumentsService],
})
export class DocumentsModule {}
