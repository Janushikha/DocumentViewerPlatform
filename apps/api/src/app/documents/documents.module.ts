import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { DocumentsController } from './documents.controller';
import { LocalDocumentsService } from './local-documents.service';
import { OnlyOfficeService } from './onlyoffice.service';

@Module({
  imports: [JwtModule.register({})],
  controllers: [DocumentsController],
  providers: [LocalDocumentsService, OnlyOfficeService],
})
export class DocumentsModule {}
