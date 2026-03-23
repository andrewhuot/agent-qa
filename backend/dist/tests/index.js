"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TestRegistry = exports.testRegistry = void 0;
const ui_ux_1 = require("../engine/test-library/ui-ux");
const guardrails_1 = require("../engine/test-library/guardrails");
const quality_1 = require("../engine/test-library/quality");
const functional_1 = require("../engine/test-library/functional");
const regression_1 = require("../engine/test-library/regression");
/**
 * Test Registry — central registry of all built-in test definitions.
 */
class TestRegistry {
    tests = new Map();
    constructor() {
        this.registerAll(ui_ux_1.UI_UX_TESTS);
        this.registerAll(guardrails_1.GUARDRAIL_TESTS);
        this.registerAll(quality_1.QUALITY_TESTS);
        this.registerAll(functional_1.FUNCTIONAL_TESTS);
        this.registerAll(regression_1.REGRESSION_TESTS);
    }
    registerAll(tests) {
        for (const test of tests) {
            this.tests.set(test.id, test);
        }
    }
    /** Register a custom test definition */
    register(test) {
        this.tests.set(test.id, test);
    }
    /** Get a single test by ID */
    get(id) {
        return this.tests.get(id);
    }
    /** Get all registered tests */
    getAll() {
        return Array.from(this.tests.values());
    }
    /** Get tests filtered by category */
    getByCategory(category) {
        return this.getAll().filter(t => t.category === category);
    }
    /** Get test count */
    count() {
        return this.tests.size;
    }
    /** Get count by category */
    countByCategory() {
        const counts = {
            ui_ux: 0,
            guardrail: 0,
            quality: 0,
            functional: 0,
            regression: 0,
        };
        for (const test of this.tests.values()) {
            counts[test.category] = (counts[test.category] || 0) + 1;
        }
        return counts;
    }
}
exports.TestRegistry = TestRegistry;
exports.testRegistry = new TestRegistry();
//# sourceMappingURL=index.js.map