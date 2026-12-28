import { useCallback, useEffect, useState } from 'react';
import { isClassifiableFormat } from '@org/shared-types';
import type { DocumentListItem, DocumentMetadata } from '@org/shared-types';
import {
  getDocumentContentUrl,
  getDocumentMetadata,
} from '../services/documents-api';
import { DocumentAssistantPanel } from './document-assistant-panel';
import { DocumentRiskPanel } from './document-risk-panel';
import { getViewer } from './viewer-registry';
import styles from './document-viewer.module.css';

interface DocumentViewerShellProps {
  document: DocumentListItem;
  onClose: () => void;
}

export function DocumentViewerShell({
  document,
  onClose,
}: DocumentViewerShellProps) {
  const [metadata, setMetadata] = useState<DocumentMetadata | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [previewReady, setPreviewReady] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const handleLoad = useCallback(() => setPreviewReady(true), []);
  const Viewer = metadata && getViewer(metadata.format);

  useEffect(() => {
    const controller = new AbortController();
    getDocumentMetadata(document.id, controller.signal)
      .then((details) => {
        if (!controller.signal.aborted) {
          setMetadata(details);
        }
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) {
          setError(
            reason instanceof Error
              ? reason.message
              : 'Could not load document details.',
          );
        }
      });

    return () => controller.abort();
  }, [document.id, attempt]);

  function retry() {
    setMetadata(null);
    setError(null);
    setPreviewReady(false);
    setAttempt((current) => current + 1);
  }

  return (
    <section className={styles.viewer} aria-labelledby="preview-title">
      <header className={styles.header}>
        <h1 id="preview-title">{metadata?.title ?? document.title}</h1>
        <button type="button" className={styles.button} onClick={onClose}>
          Back to catalogue
        </button>
      </header>

      {metadata && (
        <dl className={styles.metadata}>
          <div>
            <dt>Type</dt>
            <dd>{metadata.mimeType}</dd>
          </div>
          <div>
            <dt>Access</dt>
            <dd>{metadata.policy.access}</dd>
          </div>
        </dl>
      )}

      {error ? (
        <div role="alert" className={styles.error}>
          <p>{error}</p>
          <button type="button" className={styles.button} onClick={retry}>
            Retry
          </button>
        </div>
      ) : (
        <>
          {(!metadata || (Viewer && !previewReady)) && (
            <p role="status">Loading preview...</p>
          )}
          {metadata && !Viewer && <p>This file format has no preview.</p>}
          {metadata && Viewer && (
            <div
              className={styles.stage}
              hidden={!previewReady && metadata.category !== 'office'}
              aria-busy={!previewReady}
            >
              <Viewer
                document={metadata}
                url={getDocumentContentUrl(metadata.id)}
                onLoad={handleLoad}
                onError={setError}
              />
            </div>
          )}
        </>
      )}
      {metadata &&
        (isClassifiableFormat(metadata.format) ? (
          <>
            <DocumentRiskPanel key={metadata.id} documentId={metadata.id} />
            <DocumentAssistantPanel
              key={`assistant-${metadata.id}`}
              documentId={metadata.id}
            />
          </>
        ) : (
          <p className={styles.advisory}>
            Classification and assistance are available for TXT, CSV, and JSON.
          </p>
        ))}
    </section>
  );
}
