import { useEffect, useState } from 'react';
import type { DocumentListItem } from '@org/shared-types';
import { DocumentViewerShell } from './document-viewer/document-viewer-shell';
import { getDocuments } from './services/documents-api';
import styles from './app.module.css';

export function App() {
  const [documents, setDocuments] = useState<DocumentListItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const [selectedDocument, setSelectedDocument] =
    useState<DocumentListItem | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    async function loadDocuments() {
      setLoading(true);
      setError(null);

      try {
        setDocuments(await getDocuments(controller.signal));
      } catch (requestError) {
        if (controller.signal.aborted) {
          return;
        }

        setError(
          requestError instanceof Error
            ? requestError.message
            : 'Could not load the document catalogue.',
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadDocuments();
    return () => controller.abort();
  }, [reloadKey]);

  if (selectedDocument) {
    return (
      <main className={styles.page}>
        <DocumentViewerShell
          document={selectedDocument}
          onClose={() => setSelectedDocument(null)}
        />
      </main>
    );
  }

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <p className={styles.eyebrow}>Local proof of concept</p>
        <h1>Document Viewer</h1>
        <p className={styles.intro}>
          Browse the controlled sample documents available in this workspace.
        </p>
      </header>

      <section className={styles.catalogue} aria-labelledby="catalogue-title">
        <div className={styles.sectionHeading}>
          <div>
            <p className={styles.eyebrow}>Your workspace</p>
            <h2 id="catalogue-title">Sample documents</h2>
          </div>
          {!loading && !error && (
            <span className={styles.count}>
              {documents.length}{' '}
              {documents.length === 1 ? 'document' : 'documents'}
            </span>
          )}
        </div>

        {loading && (
          <p role="status" className={styles.message}>
            Loading documents...
          </p>
        )}

        {error && (
          <div className={styles.error} role="alert">
            <p>{error}</p>
            <button
              className={styles.retry}
              onClick={() => setReloadKey((key) => key + 1)}
              type="button"
            >
              Retry
            </button>
          </div>
        )}

        {!loading && !error && documents.length === 0 && (
          <p className={styles.message}>
            No sample documents are configured yet.
          </p>
        )}

        {!loading && !error && documents.length > 0 && (
          <ul className={styles.documentList}>
            {documents.map((document) => (
              <li className={styles.documentCard} key={document.id}>
                <div className={styles.fileIcon} aria-hidden="true">
                  {document.format.toUpperCase()}
                </div>
                <div className={styles.documentDetails}>
                  <h3>{document.title}</h3>
                  <p>{document.mimeType}</p>
                </div>
                <span className={styles.category}>{document.category}</span>
                <button
                  type="button"
                  className={styles.preview}
                  aria-label={`Preview ${document.title}`}
                  onClick={() => setSelectedDocument(document)}
                >
                  Preview
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

export default App;
