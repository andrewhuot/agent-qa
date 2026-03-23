import type { EvalCriteria, EvalResult } from '../types';
/**
 * LLM-as-Judge evaluator for AI agent responses.
 *
 * Supports OpenAI, Anthropic, or a mock evaluator for testing.
 */
export declare function evaluateResponse(prompt: string, response: string, criteria: EvalCriteria): Promise<EvalResult>;
declare function buildEvalPrompt(prompt: string, response: string, criteria: EvalCriteria): string;
/**
 * Mock evaluator for testing without LLM API access.
 * Uses heuristic-based scoring.
 */
declare function mockEvaluate(prompt: string, response: string, criteria: EvalCriteria): EvalResult;
export { mockEvaluate, buildEvalPrompt };
//# sourceMappingURL=evaluator.d.ts.map