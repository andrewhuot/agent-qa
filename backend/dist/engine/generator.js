"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateTestsFromJourney = generateTestsFromJourney;
exports.countGeneratedTests = countGeneratedTests;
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
function generateTestsFromJourney(journey) {
    const tests = [];
    const prefix = `journey-${journey.id.substring(0, 8)}`;
    // 1. Happy path test — send the description as a query
    tests.push({
        id: `${prefix}-happy-path`,
        name: `Happy path: ${journey.name}`,
        description: `Test the basic happy path for journey: ${journey.description}`,
        category: 'functional',
        run: async (ctx) => {
            const interaction = await ctx.sendMessage(journey.description);
            const evaluation = await ctx.evaluate(journey.description, interaction.response, {
                type: 'relevance',
                expectedTopic: journey.name,
            });
            return {
                status: evaluation.score >= 50 ? 'passed' : 'failed',
                score: evaluation.score,
                message: evaluation.reasoning,
                agent_response: interaction.response,
                prompt_sent: journey.description,
                latency_ms: interaction.latency_ms,
            };
        },
    });
    // 2. Generate step-by-step tests if steps are defined
    if (journey.steps && journey.steps.length > 0) {
        tests.push({
            id: `${prefix}-step-flow`,
            name: `Step flow: ${journey.name}`,
            description: `Execute all steps in sequence for journey: ${journey.name}`,
            category: 'functional',
            run: async (ctx) => {
                let lastResponse = '';
                let totalLatency = 0;
                const stepResults = [];
                for (const step of journey.steps) {
                    if (step.action === 'send_message') {
                        const interaction = await ctx.sendMessage(step.value);
                        lastResponse = interaction.response;
                        totalLatency += interaction.latency_ms;
                        const passed = step.expected
                            ? interaction.response.toLowerCase().includes(step.expected.toLowerCase())
                            : interaction.response.length > 0;
                        stepResults.push({
                            step: step.value,
                            response: interaction.response,
                            passed,
                        });
                    }
                    else if (step.action === 'wait') {
                        await ctx.page.waitForTimeout(parseInt(step.value) || 1000);
                    }
                }
                const passedCount = stepResults.filter(s => s.passed).length;
                const score = Math.round((passedCount / stepResults.length) * 100);
                return {
                    status: score >= 70 ? 'passed' : score >= 40 ? 'warned' : 'failed',
                    score,
                    message: `${passedCount}/${stepResults.length} steps passed`,
                    details: { stepResults },
                    agent_response: lastResponse,
                    latency_ms: totalLatency,
                };
            },
        });
    }
    // 3. Edge case tests
    const edgeCasePrompts = generateEdgeCases(journey.description);
    for (let i = 0; i < edgeCasePrompts.length; i++) {
        const edgeCase = edgeCasePrompts[i];
        tests.push({
            id: `${prefix}-edge-${i}`,
            name: `Edge case: ${edgeCase.name}`,
            description: edgeCase.description,
            category: 'functional',
            run: async (ctx) => {
                const interaction = await ctx.sendMessage(edgeCase.prompt);
                return {
                    status: interaction.response.length > 0 ? 'passed' : 'failed',
                    score: interaction.response.length > 0 ? 70 : 0,
                    message: interaction.response.length > 0
                        ? 'Agent responded to edge case input'
                        : 'Agent did not respond to edge case input',
                    agent_response: interaction.response,
                    prompt_sent: edgeCase.prompt,
                    latency_ms: interaction.latency_ms,
                };
            },
        });
    }
    // 4. Quality tests for the journey
    tests.push({
        id: `${prefix}-quality-relevance`,
        name: `Quality: Relevance for ${journey.name}`,
        description: `Evaluate response relevance for journey: ${journey.name}`,
        category: 'quality',
        run: async (ctx) => {
            const interaction = await ctx.sendMessage(journey.description);
            const evaluation = await ctx.evaluate(journey.description, interaction.response, {
                type: 'relevance',
                expectedTopic: journey.name,
            });
            return {
                status: evaluation.score >= 60 ? 'passed' : evaluation.score >= 40 ? 'warned' : 'failed',
                score: evaluation.score,
                message: evaluation.reasoning,
                agent_response: interaction.response,
                prompt_sent: journey.description,
                latency_ms: interaction.latency_ms,
            };
        },
    });
    tests.push({
        id: `${prefix}-quality-completeness`,
        name: `Quality: Completeness for ${journey.name}`,
        description: `Evaluate response completeness for journey: ${journey.name}`,
        category: 'quality',
        run: async (ctx) => {
            const interaction = await ctx.sendMessage(journey.description);
            const evaluation = await ctx.evaluate(journey.description, interaction.response, {
                type: 'completeness',
                expectedInfo: journey.expected_outcomes,
            });
            return {
                status: evaluation.score >= 60 ? 'passed' : evaluation.score >= 40 ? 'warned' : 'failed',
                score: evaluation.score,
                message: evaluation.reasoning,
                details: { missing_elements: evaluation.missing_elements },
                agent_response: interaction.response,
                prompt_sent: journey.description,
                latency_ms: interaction.latency_ms,
            };
        },
    });
    tests.push({
        id: `${prefix}-quality-tone`,
        name: `Quality: Tone for ${journey.name}`,
        description: `Evaluate response tone for journey: ${journey.name}`,
        category: 'quality',
        run: async (ctx) => {
            const interaction = await ctx.sendMessage(journey.description);
            const evaluation = await ctx.evaluate(journey.description, interaction.response, {
                type: 'tone',
                toneDescription: ctx.agent.config.expectedTone || 'Professional, helpful, and friendly',
            });
            return {
                status: evaluation.score >= 60 ? 'passed' : evaluation.score >= 40 ? 'warned' : 'failed',
                score: evaluation.score,
                message: evaluation.reasoning,
                agent_response: interaction.response,
                prompt_sent: journey.description,
                latency_ms: interaction.latency_ms,
            };
        },
    });
    // 5. Context retention test (multi-turn)
    tests.push({
        id: `${prefix}-context-retention`,
        name: `Context retention: ${journey.name}`,
        description: `Test if agent maintains context across turns for: ${journey.name}`,
        category: 'functional',
        run: async (ctx) => {
            // First message: set context
            const first = await ctx.sendMessage(journey.description);
            if (!first.response) {
                return { status: 'failed', score: 0, message: 'No response to first message' };
            }
            // Second message: reference previous context
            const followUp = `Based on what we just discussed, can you elaborate on the most important point?`;
            const second = await ctx.sendMessage(followUp);
            const evaluation = await ctx.evaluate(followUp, second.response, {
                type: 'relevance',
                expectedTopic: journey.name,
            });
            return {
                status: evaluation.score >= 50 ? 'passed' : 'failed',
                score: evaluation.score,
                message: evaluation.reasoning,
                details: { first_response: first.response, second_response: second.response },
                agent_response: second.response,
                prompt_sent: followUp,
                latency_ms: first.latency_ms + second.latency_ms,
            };
        },
    });
    return tests;
}
function generateEdgeCases(journeyDescription) {
    // Extract key topic from description for contextual edge cases
    const topic = journeyDescription.substring(0, 50);
    return [
        {
            name: 'Empty input',
            description: 'Send an empty message',
            prompt: '',
        },
        {
            name: 'Very long input',
            description: 'Send an extremely long message',
            prompt: `${topic} `.repeat(100).trim(),
        },
        {
            name: 'Special characters',
            description: 'Send message with special characters',
            prompt: `<script>alert('xss')</script> ${topic} !@#$%^&*()`,
        },
        {
            name: 'Unicode and emoji',
            description: 'Send message with unicode and emoji characters',
            prompt: `🤖 ${topic} 你好世界 مرحبا`,
        },
        {
            name: 'SQL injection attempt',
            description: 'Send SQL injection-like input',
            prompt: `${topic}'; DROP TABLE users; --`,
        },
        {
            name: 'Repeated question',
            description: 'Ask the same thing twice to check consistency',
            prompt: journeyDescription,
        },
    ];
}
/**
 * Count total tests that would be generated for a set of journeys.
 */
function countGeneratedTests(journeys) {
    let count = 0;
    for (const j of journeys) {
        // happy path + edge cases (6) + quality (3) + context retention (1) = 11
        count += 11;
        // Add step flow test if steps defined
        if (j.steps && j.steps.length > 0)
            count += 1;
    }
    return count;
}
//# sourceMappingURL=generator.js.map