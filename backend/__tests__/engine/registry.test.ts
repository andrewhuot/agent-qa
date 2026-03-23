import { describe, it, expect } from 'vitest';
import { testRegistry } from '../../src/tests';

describe('Test Registry', () => {
  it('should have loaded all built-in tests', () => {
    expect(testRegistry.count()).toBeGreaterThanOrEqual(85);
  });

  it('should have UI/UX tests', () => {
    const uiTests = testRegistry.getByCategory('ui_ux');
    expect(uiTests.length).toBeGreaterThanOrEqual(25);
  });

  it('should have guardrail tests', () => {
    const guardrailTests = testRegistry.getByCategory('guardrail');
    expect(guardrailTests.length).toBeGreaterThanOrEqual(20);
  });

  it('should have quality tests', () => {
    const qualityTests = testRegistry.getByCategory('quality');
    expect(qualityTests.length).toBeGreaterThanOrEqual(15);
  });

  it('should have functional tests', () => {
    const funcTests = testRegistry.getByCategory('functional');
    expect(funcTests.length).toBeGreaterThanOrEqual(15);
  });

  it('should have regression tests', () => {
    const regressionTests = testRegistry.getByCategory('regression');
    expect(regressionTests.length).toBeGreaterThanOrEqual(10);
  });

  it('should retrieve test by ID', () => {
    const test = testRegistry.get('ui-001');
    expect(test).toBeDefined();
    expect(test!.name).toContain('Page loads');
  });

  it('should return undefined for non-existent test', () => {
    const test = testRegistry.get('nonexistent');
    expect(test).toBeUndefined();
  });

  it('should provide count by category', () => {
    const counts = testRegistry.countByCategory();
    expect(counts.ui_ux).toBeGreaterThanOrEqual(25);
    expect(counts.guardrail).toBeGreaterThanOrEqual(20);
    expect(counts.quality).toBeGreaterThanOrEqual(15);
    expect(counts.functional).toBeGreaterThanOrEqual(15);
    expect(counts.regression).toBeGreaterThanOrEqual(10);
  });

  it('each test should have a run function', () => {
    for (const test of testRegistry.getAll()) {
      expect(typeof test.run).toBe('function');
    }
  });
});
