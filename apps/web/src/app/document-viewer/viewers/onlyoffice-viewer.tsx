import { useCallback, useEffect, useRef, useState } from 'react';
import { DocumentEditor } from '@onlyoffice/document-editor-react';
import type { OnlyOfficeConfigResponse } from '@org/shared-types';
import { getOnlyOfficeConfig } from '../../services/documents-api';
import type { ViewerProps } from '../viewer-registry';
import styles from '../document-viewer.module.css';

export function OnlyOfficeViewer({ document, onLoad, onError }: ViewerProps) {
  const [preview, setPreview] = useState<OnlyOfficeConfigResponse | null>(null);
  const timeout = useRef<number | undefined>(undefined);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      controller.abort();
      onError('ONLYOFFICE took too long to open this document.');
    }, 30_000);
    timeout.current = timer;

    getOnlyOfficeConfig(document.id, controller.signal)
      .then((details) => {
        if (!controller.signal.aborted) {
          setPreview(details);
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          window.clearTimeout(timer);
          onError(
            error instanceof Error
              ? error.message
              : 'Could not load the Office preview.',
          );
        }
      });

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [document.id, onError]);

  const handleReady = useCallback(() => {
    window.clearTimeout(timeout.current);
    onLoad();
  }, [onLoad]);

  const handleError = useCallback(() => {
    window.clearTimeout(timeout.current);
    onError(
      'Could not open the Office preview. Check that ONLYOFFICE is running, then retry.',
    );
  }, [onError]);

  if (!preview) {
    return null;
  }

  return (
    <div className={styles.office}>
      <DocumentEditor
        id={`onlyoffice-${document.id}`}
        documentServerUrl={preview.documentServerUrl}
        onLoadComponentError={handleError}
        config={{
          ...preview.config,
          width: '100%',
          height: '100%',
          events: {
            onDocumentReady: handleReady,
            onError: handleError,
          },
        }}
      />
    </div>
  );
}
