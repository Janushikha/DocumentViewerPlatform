import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { DocumentListResponse } from '@org/shared-types';
import { DocumentsModule } from './documents.module';

describe('Document API', () => {
  let app: INestApplication;
  let url: string;

  beforeAll(async () => {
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

  it('lists Office metadata while withholding preview content', async () => {
    const metadata = await fetch(`${url}/sample-guide`);
    const content = await fetch(`${url}/sample-guide/content`);
    expect(metadata.status).toBe(200);
    expect(content.status).toBe(404);
    await Promise.all([metadata.text(), content.text()]);
  });
});
