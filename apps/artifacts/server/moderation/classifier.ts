import type { Finding, ScanInput } from "./rules.ts";

/**
 * Where a model-based classifier would plug in: it gets the same clipped input as the rules and returns findings in
 * the same shape, which are added to the rules' before the verdict. None is wired: running one spends money per scan
 * and sends user content to a provider, which the owner decides. Model output is untrusted: a classifier's findings
 * are clamped to `CLASSIFIER_MAX_SCORE` each so it can raise a flag to notify but never hold on its own.
 */
export interface Classifier {
  name: string;
  classify(input: ScanInput, signal: AbortSignal): Promise<Finding[]>;
}

export const CLASSIFIER_MAX_SCORE = 60;
