interface ByteRange {
  start: number;
  end: number;
}

// undefined means serve the whole file. null means the range has no bytes.
export function parsePdfRange(
  header: string | undefined,
  size: number,
): ByteRange | null | undefined {
  const match = header && /^bytes=(\d*)-(\d*)$/i.exec(header.trim());
  if (!match || (!match[1] && !match[2])) {
    return undefined;
  }

  const [, first, last] = match;
  const start = first ? Number(first) : Math.max(0, size - Number(last));
  const end = first && last ? Math.min(Number(last), size - 1) : size - 1;
  return start <= end ? { start, end } : null;
}
