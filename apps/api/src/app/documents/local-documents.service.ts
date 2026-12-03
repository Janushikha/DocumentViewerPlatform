import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { Injectable } from '@nestjs/common';
import type {
  DocumentCategory,
  DocumentFormat,
  DocumentListItem,
  DocumentListResponse,
} from '@org/shared-types';

interface FixtureManifestEntry extends DocumentListItem {
  fileName: string;
}

const supportedFormats: readonly DocumentFormat[] = [
  'pdf',
  'docx',
  'xlsx',
  'pptx',
  'png',
  'jpg',
  'jpeg',
  'txt',
  'csv',
  'json',
];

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
    typeof title === 'string' &&
    typeof format === 'string' &&
    supportedFormats.some((supportedFormat) => supportedFormat === format) &&
    typeof mimeType === 'string' &&
    typeof category === 'string' &&
    supportedCategories.some(
      (supportedCategory) => supportedCategory === category,
    ) &&
    typeof fileName === 'string' &&
    fileName.length > 0 &&
    fileName !== '.' &&
    fileName !== '..' &&
    !fileName.includes('/') &&
    !fileName.includes('\\')
  );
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

  constructor() {
    const fixtureDirectory = resolveFixtureDirectory();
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

      const documentPath = join(fixtureDirectory, 'documents', entry.fileName);
      if (!existsSync(documentPath)) {
        throw new Error(
          `Fixture file for "${entry.id}" was not found: ${documentPath}`,
        );
      }

      ids.add(entry.id);
      return entry;
    });
  }

  listDocuments(): DocumentListResponse {
    return {
      documents: this.entries.map(
        ({ id, title, format, mimeType, category }): DocumentListItem => ({
          id,
          title,
          format,
          mimeType,
          category,
        }),
      ),
    };
  }
}
