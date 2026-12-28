import { createHash } from 'node:crypto';
import { constants, existsSync, lstatSync, readFileSync } from 'node:fs';
import { lstat, open, type FileHandle } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import {
  Injectable,
  NotFoundException,
  PayloadTooLargeException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type {
  ClassifiableDocumentFormat,
  DocumentCategory,
  DocumentFormat,
  DocumentListItem,
  DocumentListResponse,
  DocumentMetadata,
} from '@org/shared-types';

const maximumAnalysisBytes = 512 * 1024;
const classifiableFormats: readonly ClassifiableDocumentFormat[] = [
  'txt',
  'csv',
  'json',
];

interface FixtureManifestEntry extends DocumentListItem {
  fileName: string;
}

const mimeTypes: Record<DocumentFormat, string> = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  txt: 'text/plain',
  csv: 'text/csv',
  json: 'application/json',
};

const supportedCategories: readonly DocumentCategory[] = [
  'pdf',
  'office',
  'image',
  'text',
  'data',
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFixtureManifestEntry(value: unknown): value is FixtureManifestEntry {
  if (!isRecord(value)) {
    return false;
  }

  const { id, title, format, mimeType, category, fileName } = value;
  return (
    typeof id === 'string' &&
    /^[a-z0-9][a-z0-9-]*$/.test(id) &&
    typeof title === 'string' &&
    typeof format === 'string' &&
    Object.hasOwn(mimeTypes, format) &&
    mimeType === mimeTypes[format as DocumentFormat] &&
    typeof category === 'string' &&
    supportedCategories.some(
      (supportedCategory) => supportedCategory === category,
    ) &&
    typeof fileName === 'string' &&
    /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(fileName)
  );
}

function toListItem({
  id,
  title,
  format,
  mimeType,
  category,
}: FixtureManifestEntry): DocumentListItem {
  return { id, title, format, mimeType, category };
}

function isClassifiableFormat(
  format: DocumentFormat,
): format is ClassifiableDocumentFormat {
  return classifiableFormats.some((candidate) => candidate === format);
}

function resolveFixtureDirectory(): string {
  const configuredDirectory = process.env.FIXTURES_DIR;
  const candidates = configuredDirectory
    ? [resolve(configuredDirectory)]
    : [
        resolve(process.cwd(), 'fixtures'),
        resolve(__dirname, '../../../../../fixtures'),
        resolve(__dirname, '../../../../fixtures'),
      ];
  const fixtureDirectory = candidates.find((candidate) =>
    existsSync(join(candidate, 'manifest.json')),
  );

  if (!fixtureDirectory) {
    throw new Error(
      `Fixture manifest not found. Set FIXTURES_DIR or add fixtures/manifest.json. Checked: ${candidates.join(', ')}`,
    );
  }

  return fixtureDirectory;
}

@Injectable()
export class LocalDocumentsService {
  private readonly entries: FixtureManifestEntry[];
  private readonly documentsDirectory: string;

  constructor() {
    const fixtureDirectory = resolveFixtureDirectory();
    this.documentsDirectory = join(fixtureDirectory, 'documents');
    const manifestPath = join(fixtureDirectory, 'manifest.json');
    const rawManifest: unknown = JSON.parse(readFileSync(manifestPath, 'utf8'));

    if (!Array.isArray(rawManifest)) {
      throw new Error(
        `Fixture manifest must contain an array: ${manifestPath}`,
      );
    }

    const ids = new Set<string>();
    this.entries = rawManifest.map((entry: unknown, index: number) => {
      if (!isFixtureManifestEntry(entry)) {
        throw new Error(
          `Invalid fixture manifest entry at index ${index}: ${manifestPath}`,
        );
      }

      if (ids.has(entry.id)) {
        throw new Error(
          `Duplicate fixture ID "${entry.id}" in ${manifestPath}`,
        );
      }

      const documentPath = join(this.documentsDirectory, entry.fileName);
      if (!lstatSync(documentPath, { throwIfNoEntry: false })?.isFile()) {
        throw new Error(
          `Expected a regular fixture file for "${entry.id}": ${documentPath}`,
        );
      }

      ids.add(entry.id);
      return entry;
    });
  }

  listDocuments(): DocumentListResponse {
    return {
      documents: this.entries.map(toListItem),
    };
  }

  getMetadata(id: string): DocumentMetadata {
    return {
      ...toListItem(this.getEntry(id)),
      policy: { access: 'read-only' },
    };
  }

  async openContent(
    id: string,
    preview: 'non-office' | 'office' = 'non-office',
  ) {
    const entry = this.getEntry(id);
    if ((entry.category === 'office') !== (preview === 'office')) {
      throw new NotFoundException('Document preview is unavailable.');
    }

    const path = join(this.documentsDirectory, entry.fileName);
    let file: FileHandle | undefined;
    try {
      if (!(await lstat(path)).isFile()) {
        throw new Error('Expected a regular fixture file.');
      }
      file = await open(path, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0));
      const stats = await file.stat();
      if (!stats.isFile()) {
        throw new Error('Expected a regular fixture file.');
      }
      return {
        file,
        size: stats.size,
        modifiedAt: stats.mtimeMs,
        mimeType: entry.mimeType,
      };
    } catch {
      await file?.close();
      throw new NotFoundException('Document content is unavailable.');
    }
  }

  async readAnalysisSource(id: string) {
    const entry = this.getEntry(id);
    if (!isClassifiableFormat(entry.format)) {
      throw new UnprocessableEntityException(
        'Risk classification supports TXT, CSV, and JSON fixtures only.',
      );
    }

    const { file, size, modifiedAt } = await this.openContent(id);
    try {
      if (size > maximumAnalysisBytes) {
        throw new PayloadTooLargeException(
          'The document is too large for local risk classification.',
        );
      }

      return {
        document: toListItem(entry),
        format: entry.format,
        text: await file.readFile({ encoding: 'utf8' }),
        version: createHash('sha256')
          .update(JSON.stringify([id, size, modifiedAt]))
          .digest('hex'),
      };
    } finally {
      await file.close();
    }
  }

  private getEntry(id: string): FixtureManifestEntry {
    const entry = this.entries.find((candidate) => candidate.id === id);
    if (!entry) {
      throw new NotFoundException('Document not found.');
    }
    return entry;
  }
}
