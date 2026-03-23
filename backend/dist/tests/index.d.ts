import type { TestDefinition, TestCategory } from '../types';
/**
 * Test Registry — central registry of all built-in test definitions.
 */
declare class TestRegistry {
    private tests;
    constructor();
    private registerAll;
    /** Register a custom test definition */
    register(test: TestDefinition): void;
    /** Get a single test by ID */
    get(id: string): TestDefinition | undefined;
    /** Get all registered tests */
    getAll(): TestDefinition[];
    /** Get tests filtered by category */
    getByCategory(category: TestCategory): TestDefinition[];
    /** Get test count */
    count(): number;
    /** Get count by category */
    countByCategory(): Record<TestCategory, number>;
}
export declare const testRegistry: TestRegistry;
export { TestRegistry };
//# sourceMappingURL=index.d.ts.map