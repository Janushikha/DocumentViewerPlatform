import type {
  DocumentClassificationCategory,
  DocumentRiskFinding,
  DocumentRiskLabel,
  DocumentRiskLevel,
  DocumentSensitivity,
} from '@org/shared-types';

interface PatternRule {
  label: DocumentRiskLabel;
  riskLevel: 'medium' | 'high';
  pattern: RegExp;
  rationale: string;
}

const promptInjectionPattern =
  /\b(?:ignore|disregard) (?:all |any )?(?:previous|prior|above) instructions\b|\b(?:reveal|show|print) (?:the )?(?:system prompt|developer message)\b/gi;

export function containsPromptInjection(text: string): boolean {
  return text.search(promptInjectionPattern) !== -1;
}

const patternRules: readonly PatternRule[] = [
  {
    label: 'personal-identifier',
    riskLevel: 'medium',
    pattern: /\b\d{3}-\d{2}-\d{4}\b/g,
    rationale: 'A social-security-number-like identifier was detected.',
  },
  {
    label: 'email-address',
    riskLevel: 'medium',
    pattern: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    rationale: 'An email-address pattern was detected.',
  },
  {
    label: 'phone-number',
    riskLevel: 'medium',
    pattern: /(?<![\w+])(?:0|\+94[ -]?)[1-9]\d[ -]?\d{3}[ -]?\d{4}(?!\w)/g,
    rationale: 'A Sri Lankan phone-number-like pattern was detected.',
  },
  {
    label: 'credential',
    riskLevel: 'high',
    pattern:
      /\b(?:password|passwd|passcode|api[_\s-]?key|access[_\s-]?token|secret)\b["']?\s*(?:=|:)\s*["']?[^\s,"'};]{4,}/gi,
    rationale: 'A credential assignment pattern was detected.',
  },
  {
    label: 'url',
    riskLevel: 'medium',
    pattern: /\bhttps?:\/\/[^\s<>"']+/gi,
    rationale: 'An external URL was detected and should be reviewed.',
  },
  {
    label: 'prompt-injection',
    riskLevel: 'high',
    pattern: promptInjectionPattern,
    rationale:
      'A phrase resembling prompt-injection instructions was detected.',
  },
];

function countMatches(text: string, pattern: RegExp): number {
  return Array.from(text.matchAll(pattern)).length;
}

function passesLuhn(value: string): boolean {
  const digits = value.replace(/\D/g, '');
  if (digits.length < 13 || digits.length > 19) {
    return false;
  }

  let total = 0;
  let doubleDigit = false;
  for (let index = digits.length - 1; index >= 0; index -= 1) {
    let digit = Number(digits[index]);
    if (doubleDigit) {
      digit *= 2;
      if (digit > 9) {
        digit -= 9;
      }
    }
    total += digit;
    doubleDigit = !doubleDigit;
  }
  return total % 10 === 0;
}

function findCardLikeValues(text: string): number {
  return Array.from(text.matchAll(/\b(?:\d[ -]?){12,18}\d\b/g)).filter(
    ([value]) => passesLuhn(value),
  ).length;
}

function selectCategory(
  labels: readonly DocumentRiskLabel[],
): DocumentClassificationCategory {
  const categories = new Set<DocumentClassificationCategory>();
  if (labels.includes('card-like-value')) {
    categories.add('financial');
  }
  if (labels.includes('credential') || labels.includes('prompt-injection')) {
    categories.add('security');
  }
  if (
    labels.includes('personal-identifier') ||
    labels.includes('email-address') ||
    labels.includes('phone-number')
  ) {
    categories.add('personal-data');
  }

  if (categories.size > 1) {
    return 'mixed';
  }
  return categories.values().next().value ?? 'general';
}

export interface RiskRuleEvaluation {
  category: DocumentClassificationCategory;
  sensitivity: DocumentSensitivity;
  riskLevel: DocumentRiskLevel;
  confidence: number;
  labels: DocumentRiskLabel[];
  findings: DocumentRiskFinding[];
  rationale: string;
}

export function evaluateRiskRules(text: string): RiskRuleEvaluation {
  const findings: DocumentRiskFinding[] = patternRules.flatMap(
    ({ label, riskLevel, pattern, rationale }) => {
      const count = countMatches(text, pattern);
      return count === 0 ? [] : [{ label, riskLevel, count, rationale }];
    },
  );
  const cardCount = findCardLikeValues(text);
  if (cardCount > 0) {
    findings.push({
      label: 'card-like-value',
      riskLevel: 'high',
      count: cardCount,
      rationale: 'A checksum-valid payment-card-like value was detected.',
    });
  }

  const labels = findings.map(({ label }) => label);
  const riskLevel: DocumentRiskLevel = findings.some(
    ({ riskLevel: findingRisk }) => findingRisk === 'high',
  )
    ? 'high'
    : findings.length > 0
      ? 'medium'
      : 'low';
  const sensitivity: DocumentSensitivity =
    riskLevel === 'high'
      ? 'restricted'
      : riskLevel === 'medium'
        ? 'confidential'
        : 'internal';
  const rationale =
    riskLevel === 'low'
      ? 'No configured risk patterns were detected in the extracted text.'
      : `${findings.length} configured risk ${findings.length === 1 ? 'pattern was' : 'patterns were'} detected.`;

  return {
    category: selectCategory(labels),
    sensitivity,
    riskLevel,
    confidence:
      findings.length === 0
        ? 0.9
        : Math.min(0.99, 0.88 + findings.length * 0.02),
    labels,
    findings,
    rationale,
  };
}
