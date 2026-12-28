import { useEffect, useId, useRef, useState } from 'react';
import { maximumAssistantQuestionLength } from '@org/shared-types';
import type {
  DocumentAssistantResponse,
  DocumentExcerpt,
  DocumentInsightsResponse,
} from '@org/shared-types';
import {
  askDocumentQuestion,
  generateDocumentInsights,
} from '../services/documents-api';
import styles from './document-viewer.module.css';

type AssistantAction = { kind: 'summary' } | { kind: 'question'; text: string };

function ExcerptList({
  heading,
  excerpts,
}: {
  heading: string;
  excerpts: DocumentExcerpt[];
}) {
  return (
    <>
      <h3>{heading}</h3>
      {excerpts.length ? (
        <ul>
          {excerpts.map(({ line, text }, index) => (
            <li key={`${line}-${index}`}>
              {text} <span className={styles.advisory}>(line {line})</span>
            </li>
          ))}
        </ul>
      ) : (
        <p>No entries found.</p>
      )}
    </>
  );
}

export function DocumentAssistantPanel({ documentId }: { documentId: string }) {
  const headingId = useId();
  const questionId = useId();
  const request = useRef<AbortController | null>(null);
  const [insights, setInsights] = useState<DocumentInsightsResponse | null>(
    null,
  );
  const [answer, setAnswer] = useState<DocumentAssistantResponse | null>(null);
  const [question, setQuestion] = useState('');
  const [pending, setPending] = useState<AssistantAction['kind'] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => () => request.current?.abort(), []);

  async function run(action: AssistantAction) {
    if (request.current) {
      return;
    }

    const controller = new AbortController();
    request.current = controller;
    setPending(action.kind);
    setError(null);

    try {
      if (action.kind === 'summary') {
        const result = await generateDocumentInsights(
          documentId,
          controller.signal,
        );
        if (!controller.signal.aborted) {
          setInsights(result);
        }
      } else {
        setAnswer(null);
        const result = await askDocumentQuestion(
          documentId,
          action.text,
          controller.signal,
        );
        if (!controller.signal.aborted) {
          setAnswer(result);
        }
      }
    } catch (reason: unknown) {
      if (!controller.signal.aborted) {
        setError(
          reason instanceof Error
            ? reason.message
            : 'The assistant request failed.',
        );
      }
    } finally {
      request.current = null;
      if (!controller.signal.aborted) {
        setPending(null);
      }
    }
  }

  const advisory = answer?.advisory ?? insights?.advisory;
  const sourceLines = [...new Set(answer?.citations.map(({ line }) => line))];

  return (
    <section className={styles.assistantPanel} aria-labelledby={headingId}>
      <div className={styles.header}>
        <h2 id={headingId}>Document assistant</h2>
        <button
          type="button"
          className={styles.button}
          onClick={() => void run({ kind: 'summary' })}
          disabled={pending !== null}
        >
          Generate summary
        </button>
      </div>
      <div aria-live="polite">
        {insights && (
          <>
            <ExcerptList heading="Summary" excerpts={insights.summary} />
            <ExcerptList heading="Actions" excerpts={insights.actions} />
            <ExcerptList heading="Dates" excerpts={insights.dates} />
            <ExcerptList heading="Risks" excerpts={insights.risks} />
          </>
        )}
      </div>
      <form
        className={styles.assistantForm}
        onSubmit={(event) => {
          event.preventDefault();
          if (question.trim()) {
            void run({ kind: 'question', text: question.trim() });
          }
        }}
      >
        <label htmlFor={questionId}>Question about this document</label>
        <div>
          <input
            id={questionId}
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            maxLength={maximumAssistantQuestionLength}
            required
          />
          <button
            type="submit"
            className={styles.button}
            disabled={pending !== null || !question.trim()}
          >
            Ask
          </button>
        </div>
      </form>
      {pending && (
        <p role="status">
          {pending === 'summary'
            ? 'Generating summary...'
            : 'Finding an answer...'}
        </p>
      )}
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      <div aria-live="polite">
        {answer && (
          <>
            <h3>Answer</h3>
            <p>
              {answer.answer ??
                'No matching answer was found in this document.'}
            </p>
            {sourceLines.length > 0 && (
              <p className={styles.advisory}>
                Source {sourceLines.length === 1 ? 'line' : 'lines'}{' '}
                {sourceLines.join(', ')}
              </p>
            )}
          </>
        )}
      </div>
      {advisory && <p className={styles.advisory}>{advisory}</p>}
    </section>
  );
}
