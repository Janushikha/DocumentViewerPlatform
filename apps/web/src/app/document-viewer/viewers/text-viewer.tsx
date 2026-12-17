import { useEffect, useState } from 'react';
import type { ViewerProps } from '../viewer-registry';
import styles from '../document-viewer.module.css';

export function TextViewer({ document, url, onLoad, onError }: ViewerProps) {
  const [contents, setContents] = useState('');
  const { format } = document;

  useEffect(() => {
    const controller = new AbortController();

    async function loadText() {
      try {
        const response = await fetch(url, { signal: controller.signal });
        if (!response.ok) {
          throw new Error('Document content request failed.');
        }
        const text = await response.text();
        const preview =
          format === 'json' ? JSON.stringify(JSON.parse(text), null, 2) : text;
        if (!controller.signal.aborted) {
          setContents(preview);
          onLoad();
        }
      } catch {
        if (!controller.signal.aborted) {
          onError(
            format === 'json'
              ? 'Could not read the JSON preview.'
              : 'Could not load the text preview.',
          );
        }
      }
    }

    void loadText();
    return () => controller.abort();
  }, [format, url, onLoad, onError]);

  return <pre className={styles.text}>{contents}</pre>;
}
