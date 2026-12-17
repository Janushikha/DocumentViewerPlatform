import type { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import type {
  DocumentListResponse,
  OnlyOfficeConfigResponse,
} from '@org/shared-types';
import { DocumentsModule } from './documents.module';

const testSecret = 'fixture-only-test-secret-for-office-preview';
const officeContentAudience = 'document-viewer-onlyoffice-file';

describe('Document API', () => {
  let app: INestApplication;
  let url: string;

  beforeAll(async () => {
    vi.stubEnv('ONLYOFFICE_JWT_SECRET', testSecret);
    vi.stubEnv('ONLYOFFICE_API_URL', 'http://api:3000');
    vi.stubEnv('ONLYOFFICE_PUBLIC_URL', 'http://localhost:8080');
    const module = await Test.createTestingModule({
      imports: [DocumentsModule],
    }).compile();
    app = module.createNestApplication({ logger: false });
    app.setGlobalPrefix('api');
    await app.listen(0, '127.0.0.1');
    url = `${await app.getUrl()}/api/documents`;
  });

  afterAll(async () => {
    await app?.close();
    vi.unstubAllEnvs();
  });

  it('lists the fixtures and returns metadata without server paths', async () => {
    const list = await fetch(url);
    expect(list.status).toBe(200);
    const { documents } = (await list.json()) as DocumentListResponse;
    expect(documents).toHaveLength(9);

    const result = await fetch(`${url}/sample-policy`);
    expect(result.status).toBe(200);
    expect(await result.json()).toEqual({
      id: 'sample-policy',
      title: 'Sample Policy',
      format: 'pdf',
      mimeType: 'application/pdf',
      category: 'pdf',
      policy: { access: 'read-only' },
    });
  });

  it.each([
    ['sample-policy', 'application/pdf'],
    ['sample-image', 'image/png'],
    ['sample-image-alt', 'image/png'],
    ['sample-notes', 'text/plain'],
    ['sample-records', 'text/csv'],
    ['sample-data', 'application/json'],
  ])('streams %s as %s', async (id, mimeType) => {
    const response = await fetch(`${url}/${id}/content`);
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe(mimeType);
    expect(response.headers.get('content-disposition')).toBe('inline');
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    const bytes = await response.arrayBuffer();
    expect(bytes.byteLength).toBeGreaterThan(0);
    expect(response.headers.get('content-length')).toBe(
      String(bytes.byteLength),
    );
  });

  it('returns the requested bytes for a PDF range', async () => {
    const endpoint = `${url}/sample-policy/content`;
    const full = await fetch(endpoint);
    const bytes = Buffer.from(await full.arrayBuffer());
    const response = await fetch(endpoint, {
      headers: { Range: 'bytes=0-4' },
    });

    expect(response.status).toBe(206);
    expect(response.headers.get('accept-ranges')).toBe('bytes');
    expect(response.headers.get('content-range')).toBe(
      `bytes 0-4/${bytes.length}`,
    );
    expect(response.headers.get('content-length')).toBe('5');
    expect(Buffer.from(await response.arrayBuffer())).toEqual(
      bytes.subarray(0, 5),
    );
  });

  it('returns a file size when the requested PDF range is unsatisfiable', async () => {
    const endpoint = `${url}/sample-policy/content`;
    const full = await fetch(endpoint);
    const size = (await full.arrayBuffer()).byteLength;
    const response = await fetch(endpoint, {
      headers: { Range: `bytes=${size}-` },
    });

    expect(response.status).toBe(416);
    expect(response.headers.get('content-range')).toBe(`bytes */${size}`);
    await response.arrayBuffer();
  });

  it.each(['unknown-document', 'folder/sample-policy'])(
    'rejects %s as a document ID',
    async (id) => {
      const endpoint = `${url}/${encodeURIComponent(id)}`;
      const metadata = await fetch(endpoint);
      const content = await fetch(`${endpoint}/content`);
      expect(metadata.status).toBe(404);
      expect(content.status).toBe(404);
      await Promise.all([metadata.text(), content.text()]);
    },
  );

  it('keeps Office files off the general content route', async () => {
    const metadata = await fetch(`${url}/sample-guide`);
    const content = await fetch(`${url}/sample-guide/content`);
    expect(metadata.status).toBe(200);
    expect(content.status).toBe(404);
    await Promise.all([metadata.text(), content.text()]);
  });

  it.each([
    ['sample-guide', 'docx', 'word'],
    ['sample-metrics', 'xlsx', 'cell'],
    ['sample-briefing', 'pptx', 'slide'],
  ])(
    'signs and streams a read-only %s Office preview',
    async (id, fileType, documentType) => {
      const response = await fetch(`${url}/${id}/onlyoffice-config`);
      expect(response.status).toBe(200);
      expect(response.headers.get('cache-control')).toBe('no-store');
      const { documentServerUrl, config } =
        (await response.json()) as OnlyOfficeConfigResponse;
      expect(documentServerUrl).toBe('http://localhost:8080');
      expect(config).toMatchObject({
        documentType,
        document: { fileType, permissions: { edit: false } },
        editorConfig: { mode: 'view' },
      });

      const { token, ...editorConfig } = config;
      const jwt = new JwtService();
      expect(
        jwt.verify(token, { secret: testSecret, algorithms: ['HS256'] }),
      ).toMatchObject(editorConfig);
      const link = new URL(config.document.url);
      expect(link.origin).toBe('http://api:3000');
      expect(link.pathname).toBe(`/api/documents/${id}/onlyoffice-content`);

      const content = await fetch(new URL(link.pathname + link.search, url));
      expect(content.status).toBe(200);
      expect(content.headers.get('cache-control')).toBe('no-store');
      expect(content.headers.get('content-type')).toMatch(
        /^application\/vnd\.openxmlformats-officedocument\./,
      );
      expect(
        Buffer.from(await content.arrayBuffer())
          .subarray(0, 2)
          .toString(),
      ).toBe('PK');
    },
  );

  it('rejects unsigned, expired, or wrongly scoped Office file links', async () => {
    const endpoint = `${url}/sample-guide/onlyoffice-content`;
    const jwt = new JwtService();
    const validClaims = {
      secret: testSecret,
      subject: 'sample-guide',
      audience: officeContentAudience,
    };
    const cases = [
      endpoint,
      `${endpoint}?token=invalid`,
      `${endpoint}?token=${jwt.sign({}, { ...validClaims, expiresIn: -1 })}`,
      `${endpoint}?token=${jwt.sign({}, { ...validClaims, subject: 'sample-metrics', expiresIn: '5m' })}`,
      `${endpoint}?token=${jwt.sign({}, { ...validClaims, audience: 'editor-config', expiresIn: '5m' })}`,
    ];

    for (const request of cases) {
      const response = await fetch(request);
      expect(response.status).toBe(401);
      await response.text();
    }
  });

  it.each(['sample-policy', 'unknown-document', 'folder/sample-guide'])(
    'rejects an Office configuration for %s',
    async (id) => {
      const response = await fetch(
        `${url}/${encodeURIComponent(id)}/onlyoffice-config`,
      );
      expect(response.status).toBe(404);
      await response.text();
    },
  );

  it('returns an unavailable state when Office previews have no secret', async () => {
    vi.stubEnv('ONLYOFFICE_JWT_SECRET', '');
    try {
      const response = await fetch(`${url}/sample-guide/onlyoffice-config`);
      expect(response.status).toBe(503);
      await response.text();
    } finally {
      vi.stubEnv('ONLYOFFICE_JWT_SECRET', testSecret);
    }
  });
});
