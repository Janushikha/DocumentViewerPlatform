import { parsePdfRange } from './pdf-range';

describe('parsePdfRange', () => {
  it('supports open-ended and suffix ranges', () => {
    expect(parsePdfRange('bytes=4-', 10)).toEqual({ start: 4, end: 9 });
    expect(parsePdfRange('bytes=-3', 10)).toEqual({ start: 7, end: 9 });
    expect(parsePdfRange('bytes=4-20', 10)).toEqual({ start: 4, end: 9 });
  });

  it('rejects ranges with no available bytes', () => {
    expect(parsePdfRange('bytes=10-', 10)).toBeNull();
    expect(parsePdfRange('bytes=-0', 10)).toBeNull();
    expect(parsePdfRange('bytes=5-4', 10)).toBeNull();
    expect(parsePdfRange('bytes=0-1', 0)).toBeNull();
  });

  it('ignores missing, malformed and multi-range headers', () => {
    expect(parsePdfRange(undefined, 10)).toBeUndefined();
    expect(parsePdfRange('bytes=one-two', 10)).toBeUndefined();
    expect(parsePdfRange('bytes=0-1,4-5', 10)).toBeUndefined();
  });
});
