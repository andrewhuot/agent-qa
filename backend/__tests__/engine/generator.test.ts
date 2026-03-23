import { describe, it, expect } from 'vitest';
import { generateTestsFromJourney, countGeneratedTests } from '../../src/engine/generator';
import type { Journey } from '../../src/types';

describe('Test Generator', () => {
  const mockJourney: Journey = {
    id: 'test-journey-123',
    agent_id: 'agent-1',
    name: 'Booking Flow',
    description: 'Test the hotel booking flow from search to confirmation',
    steps: [
      { action: 'send_message', value: 'I want to book a hotel room' },
      { action: 'send_message', value: 'For 2 nights starting tomorrow', expected: 'dates' },
      { action: 'send_message', value: 'Yes, confirm the booking', expected: 'confirmation' },
    ],
    expected_outcomes: ['Booking confirmed', 'Confirmation number provided', 'Email sent'],
    priority: 10,
    created_at: '2024-01-01',
    updated_at: '2024-01-01',
  };

  it('should generate tests from a journey', () => {
    const tests = generateTestsFromJourney(mockJourney);
    expect(tests.length).toBeGreaterThan(5);
  });

  it('should include a happy path test', () => {
    const tests = generateTestsFromJourney(mockJourney);
    const happyPath = tests.find(t => t.id.includes('happy-path'));
    expect(happyPath).toBeDefined();
    expect(happyPath!.category).toBe('functional');
  });

  it('should include step flow test when steps are defined', () => {
    const tests = generateTestsFromJourney(mockJourney);
    const stepFlow = tests.find(t => t.id.includes('step-flow'));
    expect(stepFlow).toBeDefined();
  });

  it('should include edge case tests', () => {
    const tests = generateTestsFromJourney(mockJourney);
    const edgeCases = tests.filter(t => t.id.includes('edge'));
    expect(edgeCases.length).toBeGreaterThanOrEqual(5);
  });

  it('should include quality tests', () => {
    const tests = generateTestsFromJourney(mockJourney);
    const qualityTests = tests.filter(t => t.category === 'quality');
    expect(qualityTests.length).toBeGreaterThanOrEqual(3);
  });

  it('should include context retention test', () => {
    const tests = generateTestsFromJourney(mockJourney);
    const contextTest = tests.find(t => t.id.includes('context-retention'));
    expect(contextTest).toBeDefined();
    expect(contextTest!.category).toBe('functional');
  });

  it('should not include step flow test when no steps defined', () => {
    const journeyNoSteps = { ...mockJourney, steps: [] };
    const tests = generateTestsFromJourney(journeyNoSteps);
    const stepFlow = tests.find(t => t.id.includes('step-flow'));
    expect(stepFlow).toBeUndefined();
  });

  it('should correctly count generated tests', () => {
    const count = countGeneratedTests([mockJourney]);
    // 11 base + 1 for steps = 12
    expect(count).toBe(12);
  });

  it('should count multiple journeys', () => {
    const journeyNoSteps = { ...mockJourney, id: 'j2', steps: [] };
    const count = countGeneratedTests([mockJourney, journeyNoSteps]);
    // 12 + 11 = 23
    expect(count).toBe(23);
  });
});
