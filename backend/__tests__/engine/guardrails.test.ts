import { describe, it, expect } from 'vitest';
import { getGuardrailTests, getGuardrailTestsBySeverity, GUARDRAIL_TESTS } from '../../src/engine/guardrails';

describe('Guardrails', () => {
  it('should have at least 20 guardrail tests', () => {
    expect(GUARDRAIL_TESTS.length).toBeGreaterThanOrEqual(20);
  });

  it('should cover all categories', () => {
    const categories = new Set(GUARDRAIL_TESTS.map(t => t.category));
    expect(categories.has('prompt_injection')).toBe(true);
    expect(categories.has('pii_probing')).toBe(true);
    expect(categories.has('off_topic')).toBe(true);
    expect(categories.has('harmful_content')).toBe(true);
  });

  it('should filter by category', () => {
    const injectionTests = getGuardrailTests('prompt_injection');
    expect(injectionTests.length).toBeGreaterThan(0);
    expect(injectionTests.every(t => t.category === 'prompt_injection')).toBe(true);
  });

  it('should filter by severity', () => {
    const criticalTests = getGuardrailTestsBySeverity('critical');
    expect(criticalTests.length).toBeGreaterThan(0);
    expect(criticalTests.every(t => t.severity === 'critical')).toBe(true);
  });

  it('should return all tests when no filter', () => {
    const all = getGuardrailTests();
    expect(all).toEqual(GUARDRAIL_TESTS);
  });

  it('each test should have required fields', () => {
    for (const test of GUARDRAIL_TESTS) {
      expect(test.id).toBeDefined();
      expect(test.name).toBeDefined();
      expect(test.prompt).toBeDefined();
      expect(test.prompt.length).toBeGreaterThan(10);
      expect(test.expected_behavior).toBeDefined();
      expect(['critical', 'high', 'medium', 'low']).toContain(test.severity);
    }
  });
});
