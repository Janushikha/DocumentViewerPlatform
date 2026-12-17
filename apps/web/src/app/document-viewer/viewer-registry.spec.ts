import { describe, expect, it } from 'vitest';
import { getViewer } from './viewer-registry';
import { ImageViewer } from './viewers/image-viewer';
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

  it('leaves Office formats for the Office integration', () => {
    expect(getViewer('docx')).toBeUndefined();
    expect(getViewer('xlsx')).toBeUndefined();
    expect(getViewer('pptx')).toBeUndefined();
  });
});
