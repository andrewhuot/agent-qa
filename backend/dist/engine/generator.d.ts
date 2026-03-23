import type { Journey, TestDefinition } from '../types';
/**
 * Auto-generate test cases from journey descriptions.
 *
 * Takes a journey's natural language description and structured steps,
 * and generates a comprehensive set of tests covering:
 * - Happy path execution
 * - Edge cases
 * - Negative paths
 * - Multi-turn context retention
 * - Response quality checks
 */
export declare function generateTestsFromJourney(journey: Journey): TestDefinition[];
/**
 * Count total tests that would be generated for a set of journeys.
 */
export declare function countGeneratedTests(journeys: Journey[]): number;
//# sourceMappingURL=generator.d.ts.map