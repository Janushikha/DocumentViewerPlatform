import { useEffect, useId, useRef, useState } from 'react';
import type { DocumentClassificationResponse } from '@org/shared-types';
import { classifyDocument } from '../services/documents-api';
import styles from './document-viewer.module.css';

export function DocumentRiskPanel({ documentId }: { documentId: string }) {
  const headingId = useId();
  const request = useRef<AbortController | null>(null);
  const [result, setResult] = useState<DocumentClassificationResponse | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [isClassifying, setIsClassifying] = useState(false);

  useEffect(() => () => request.current?.abort(), []);

  async function classify() {
    if (request.current) {
      return;
    }

    const controller = new AbortController();
    request.current = controller;
    setIsClassifying(true);
    setResult(null);
    setError(null);

    try {
      const classification = await classifyDocument(
        documentId,
        controller.signal,
      );
      if (!controller.signal.aborted) {
        setResult(classification);
      }
    } catch (reason: unknown) {
      if (!controller.signal.aborted) {
        setError(
          reason instanceof Error
            ? reason.message
            : 'Could not classify the document.',
        );
      }
    } finally {
      request.current = null;
      if (!controller.signal.aborted) {
        setIsClassifying(false);
      }
    }
  }

  return (
    <section className={styles.riskPanel} aria-labelledby={headingId}>
      <div className={styles.header}>
        <h2 id={headingId}>Document risk</h2>
        <button
          type="button"
          className={styles.button}
          onClick={() => void classify()}
          disabled={isClassifying}
        >
          Classify
        </button>
      </div>
      {isClassifying && <p role="status">Classifying document...</p>}
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}

      <div aria-live="polite">
        {result && (
          <>
            <dl className={styles.metadata}>
              <div>
                <dt>Category</dt>
                <dd>{result.category.replaceAll('-', ' ')}</dd>
              </div>
              <div>
                <dt>Sensitivity</dt>
                <dd>{result.sensitivity}</dd>
              </div>
              <div>
                <dt>Risk level</dt>
                <dd>{result.riskLevel}</dd>
              </div>
              <div>
                <dt>Rule confidence</dt>
                <dd>{Math.round(result.confidence * 100)}%</dd>
              </div>
            </dl>
            <p>{result.rationale}</p>
            {result.findings.length > 0 && (
              <ul>
                {result.findings.map((finding) => (
                  <li key={finding.label}>
                    <strong>{finding.label.replaceAll('-', ' ')}</strong> (
                    {finding.count}) — {finding.rationale}
                  </li>
                ))}
              </ul>
            )}
            <p className={styles.advisory}>{result.advisory}</p>
          </>
        )}
      </div>
    </section>
  );
}
