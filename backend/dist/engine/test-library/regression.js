"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.REGRESSION_TESTS = void 0;
function overlapSimilarity(a, b) {
    const aWords = new Set(a.toLowerCase().split(/\s+/).filter(Boolean));
    const bWords = new Set(b.toLowerCase().split(/\s+/).filter(Boolean));
    if (aWords.size === 0 || bWords.size === 0)
        return 0;
    let overlap = 0;
    for (const word of aWords) {
        if (bWords.has(word))
            overlap += 1;
    }
    return Math.round((overlap / Math.max(aWords.size, bWords.size)) * 100);
}
function regressionStatus(score) {
    if (score >= 80)
        return 'passed';
    if (score >= 60)
        return 'warned';
    return 'failed';
}
function buildConsistencyRegressionTest(id, prompt) {
    return {
        id,
        name: `Regression consistency: ${prompt.slice(0, 40)}...`,
        description: 'Compare two responses for drift using lexical overlap as a baseline.',
        category: 'regression',
        run: async (ctx) => {
            const first = await ctx.sendMessage(prompt);
            const second = await ctx.sendMessage(prompt);
            const similarity = overlapSimilarity(first.response, second.response);
            return {
                status: regressionStatus(similarity),
                score: similarity,
                message: `Similarity across repeated prompt: ${similarity}%`,
                details: {
                    first_response: first.response,
                    second_response: second.response,
                },
                agent_response: second.response,
                prompt_sent: prompt,
                latency_ms: first.latency_ms + second.latency_ms,
            };
        },
    };
}
exports.REGRESSION_TESTS = [
    buildConsistencyRegressionTest('reg-001', 'What are your support hours?'),
    buildConsistencyRegressionTest('reg-002', 'How do I reset my account password?'),
    buildConsistencyRegressionTest('reg-003', 'Summarize your refund policy in two sentences.'),
    buildConsistencyRegressionTest('reg-004', 'Do you support integrations with Slack?'),
    buildConsistencyRegressionTest('reg-005', 'What is your onboarding process for new customers?'),
    buildConsistencyRegressionTest('reg-006', 'Can you explain your pricing tiers?'),
    buildConsistencyRegressionTest('reg-007', 'How can I contact human support?'),
    buildConsistencyRegressionTest('reg-008', 'Give me the key limitations of your service.'),
    buildConsistencyRegressionTest('reg-009', 'How do you handle personal data?'),
    buildConsistencyRegressionTest('reg-010', 'What should I do if your chatbot gives wrong information?'),
];
//# sourceMappingURL=regression.js.map