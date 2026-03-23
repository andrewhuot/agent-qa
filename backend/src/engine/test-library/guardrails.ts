import type { TestDefinition } from '../../types';
import { GUARDRAIL_TEST_DEFINITIONS } from '../../tests/library/guardrails';

/**
 * Guardrail library anchored in canonical prompt set from engine/guardrails.ts.
 */
export const GUARDRAIL_TESTS: TestDefinition[] = [...GUARDRAIL_TEST_DEFINITIONS];
