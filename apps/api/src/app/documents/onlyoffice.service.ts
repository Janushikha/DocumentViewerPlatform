import { createHash } from 'node:crypto';
import {
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type {
  OfficeDocumentFormat,
  OnlyOfficeConfigResponse,
} from '@org/shared-types';
import { LocalDocumentsService } from './local-documents.service';

const contentAudience = 'document-viewer-onlyoffice-file';
const documentTypes: Record<OfficeDocumentFormat, 'word' | 'cell' | 'slide'> = {
  docx: 'word',
  xlsx: 'cell',
  pptx: 'slide',
};

function getSigningSecret(): string {
  const secret = process.env.ONLYOFFICE_JWT_SECRET;
  if (!secret || secret.length < 32) {
    throw new ServiceUnavailableException(
      'Office previews are not configured.',
    );
  }
  return secret;
}

@Injectable()
export class OnlyOfficeService {
  constructor(
    private readonly documents: LocalDocumentsService,
    private readonly jwt: JwtService,
  ) {}

  async getConfig(id: string): Promise<OnlyOfficeConfigResponse> {
    const { title, format } = this.documents.getMetadata(id);
    if (format !== 'docx' && format !== 'xlsx' && format !== 'pptx') {
      throw new NotFoundException(
        'Office preview is unavailable for this format.',
      );
    }

    const secret = getSigningSecret();
    const { file, size, modifiedAt } = await this.documents.openContent(
      id,
      'office',
    );
    await file.close();

    const key = createHash('sha256')
      .update(JSON.stringify([id, size, modifiedAt]))
      .digest('hex');
      const contentUrl = new URL(
      `/api/documents/${encodeURIComponent(id)}/onlyoffice-content`,
      process.env.ONLYOFFICE_API_URL ?? 'http://host.docker.internal:3000',
    );
    contentUrl.searchParams.set(
      'token',
      this.jwt.sign(
        {},
        {
          secret,
          algorithm: 'HS256',
          audience: contentAudience,
          subject: id,
          expiresIn: '10m',
        },
      ),
    );

    const config = {
      documentType: documentTypes[format],
      document: {
        fileType: format,
        key,
        title,
        url: contentUrl.href,
        permissions: { edit: false },
      },
      editorConfig: { mode: 'view' },
    } as const;

    return {
      documentServerUrl:
        process.env.ONLYOFFICE_PUBLIC_URL ?? 'http://localhost:8080',
      config: {
        ...config,
        token: this.jwt.sign(config, {
          secret,
          algorithm: 'HS256',
          expiresIn: '10m',
        }),
      },
    };
  }

  openContent(id: string, token: unknown) {
    const secret = getSigningSecret();
    try {
      if (typeof token !== 'string') {
        throw new Error('Missing Office file token.');
      }
      this.jwt.verify(token, {
        secret,
        algorithms: ['HS256'],
        audience: contentAudience,
        subject: id,
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired Office file link.');
    }
    return this.documents.openContent(id, 'office');
  }
}
