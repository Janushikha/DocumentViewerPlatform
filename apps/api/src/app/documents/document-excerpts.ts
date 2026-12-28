import type { DocumentExcerpt } from '@org/shared-types';
import { containsPromptInjection } from './risk-rules';

const chunkLength = 480;

export function chunkDocument(text: string): DocumentExcerpt[] {
  const excerpts: DocumentExcerpt[] = [];
  for (const [index, original] of text.split(/\r?\n/).entries()) {
    const line = original.trim();
    if (!/[\p{L}\p{N}]/u.test(line) || containsPromptInjection(line)) {
      continue;
    }
    for (let offset = 0; offset < line.length; offset += chunkLength) {
      const excerpt = line.slice(offset, offset + chunkLength).trim();
      if (excerpt) {
        excerpts.push({ line: index + 1, text: excerpt });
      }
    }
  }
  return excerpts;
}

const commonWords = new Set([
  'a',
  'an',
  'and',
  'are',
  'can',
  'do',
  'does',
  'for',
  'from',
  'in',
  'is',
  'it',
  'me',
  'of',
  'on',
  'please',
  'tell',
  'the',
  'this',
  'to',
  'was',
  'what',
  'when',
  'where',
  'which',
  'who',
  'you',
  'document',
]);

function keywords(text: string): Set<string> {
  return new Set(
    (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [])
      .filter((word) => !commonWords.has(word))
      .map((word) => word.replace(/^(action|task|risk|date)s$/, '$1')),
  );
}

export function findRelevantExcerpts(
  excerpts: DocumentExcerpt[],
  question: string,
): DocumentExcerpt[] {
  const questionWords = keywords(question);
  const ranked = excerpts
    .map((excerpt) => {
      const words = keywords(excerpt.text);
      const score = [...questionWords].filter((word) => words.has(word)).length;
      return { excerpt, score };
    })
    .filter(({ score }) => score > 0)
    .sort((left, right) => right.score - left.score);
  const topScore = ranked[0]?.score;
  return ranked
    .filter(({ score }) => score === topScore)
    .slice(0, 2)
    .map(({ excerpt }) => excerpt);
}
