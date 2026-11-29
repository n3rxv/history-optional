/**
 * Length enforcement for keyword-answer mode.
 *
 * The band is checked on the generated text, not trusted to the prompt. One
 * regeneration is allowed when the answer falls outside it; nothing is ever
 * trimmed, because cutting a sentence to hit a number reads worse than a small
 * overage and can drop the very term the mode exists to keep.
 *
 * No model client here: the caller passes a function that performs the call, so
 * this stays testable and the route keeps its own provider choice.
 */
import { countWords, WORD_BANDS } from './keywordSheets';

export type KeywordAttempt = { text: string; words: number };

export type KeywordResult = KeywordAttempt & {
  attempts: number;
  inBand: boolean;
  band: { target: number; min: number; max: number };
};

function regenInstruction(words: number, target: number, max: number): string {
  const delta = words > max ? words - target : target - words;
  return `The answer you just wrote is ${words} words. The target is ${target} and the ceiling is ${max}. ` +
    `Rewrite it to ${target} words (${words > max ? 'cut' : 'add'} about ${Math.abs(delta)}), ` +
    `keeping every numbered point and every term, shortening only the explanations. ` +
    `Return only the rewritten answer.`;
}

/**
 * Generate once, and once more only if the first answer missed the band. The
 * second attempt is kept whatever its length: at that point another call costs
 * more than a few words of drift.
 */
export async function generateInBand(
  call: (extraInstruction?: string) => Promise<string>,
  marks: number,
): Promise<KeywordResult> {
  const band = WORD_BANDS[marks] ?? WORD_BANDS[10];

  const first = (await call()).trim();
  const firstWords = countWords(first);
  if (firstWords >= band.min && firstWords <= band.max) {
    return { text: first, words: firstWords, attempts: 1, inBand: true, band };
  }

  const second = (await call(regenInstruction(firstWords, band.target, band.max))).trim();
  const secondWords = countWords(second);
  // Keep the closer attempt if the rewrite overshot in the other direction.
  const useSecond = Math.abs(secondWords - band.target) <= Math.abs(firstWords - band.target);
  const text = useSecond ? second : first;
  const words = useSecond ? secondWords : firstWords;
  return {
    text,
    words,
    attempts: 2,
    inBand: words >= band.min && words <= band.max,
    band,
  };
}
