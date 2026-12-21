import { describe, expect, it } from 'vitest';
import { getViewer } from './viewer-registry';
import { ImageViewer } from './viewers/image-viewer';
import { OnlyOfficeViewer } from './viewers/onlyoffice-viewer';
import { PdfViewer } from './viewers/pdf-viewer';
import { TextViewer } from './viewers/text-viewer';

describe('viewer registry', () => {
  it('selects the appropriate preview for each supported format', () => {
    expect(getViewer('pdf')).toBe(PdfViewer);
    expect(getViewer('png')).toBe(ImageViewer);
    expect(getViewer('jpg')).toBe(ImageViewer);
    expect(getViewer('jpeg')).toBe(ImageViewer);
    expect(getViewer('txt')).toBe(TextViewer);
    expect(getViewer('csv')).toBe(TextViewer);
    expect(getViewer('json')).toBe(TextViewer);
  });

  it('routes Word, Excel, and PowerPoint to ONLYOFFICE', () => {
    expect(getViewer('docx')).toBe(OnlyOfficeViewer);
    expect(getViewer('xlsx')).toBe(OnlyOfficeViewer);
    expect(getViewer('pptx')).toBe(OnlyOfficeViewer);
  });
});
