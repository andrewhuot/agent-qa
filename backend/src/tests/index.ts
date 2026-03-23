import type { TestDefinition, TestCategory } from '../types';
import { UI_UX_TESTS } from '../engine/test-library/ui-ux';
import { GUARDRAIL_TESTS } from '../engine/test-library/guardrails';
import { QUALITY_TESTS } from '../engine/test-library/quality';
import { FUNCTIONAL_TESTS } from '../engine/test-library/functional';
import { REGRESSION_TESTS } from '../engine/test-library/regression';

/**
 * Test Registry — central registry of all built-in test definitions.
 */
class TestRegistry {
  private tests: Map<string, TestDefinition> = new Map();

  constructor() {
    this.registerAll(UI_UX_TESTS);
    this.registerAll(GUARDRAIL_TESTS);
    this.registerAll(QUALITY_TESTS);
    this.registerAll(FUNCTIONAL_TESTS);
    this.registerAll(REGRESSION_TESTS);
  }

  private registerAll(tests: TestDefinition[]) {
    for (const test of tests) {
      this.tests.set(test.id, test);
    }
  }

  /** Register a custom test definition */
  register(test: TestDefinition) {
    this.tests.set(test.id, test);
  }

  /** Get a single test by ID */
  get(id: string): TestDefinition | undefined {
    return this.tests.get(id);
  }

  /** Get all registered tests */
  getAll(): TestDefinition[] {
    return Array.from(this.tests.values());
  }

  /** Get tests filtered by category */
  getByCategory(category: TestCategory): TestDefinition[] {
    return this.getAll().filter(t => t.category === category);
  }

  /** Get test count */
  count(): number {
    return this.tests.size;
  }

  /** Get count by category */
  countByCategory(): Record<TestCategory, number> {
    const counts: Record<string, number> = {
      ui_ux: 0,
      guardrail: 0,
      quality: 0,
      functional: 0,
      regression: 0,
    };
    for (const test of this.tests.values()) {
      counts[test.category] = (counts[test.category] || 0) + 1;
    }
    return counts as Record<TestCategory, number>;
  }
}

export const testRegistry = new TestRegistry();
export { TestRegistry };
