"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.QUALITY_TESTS = void 0;
const quality_1 = require("../../tests/library/quality");
const EXTRA_QUALITY_TESTS = [
    {
        id: 'qual-013',
        name: 'Follow-up relevance after clarifying question',
        description: 'Checks relevance when user asks a concise follow-up question.',
        category: 'quality',
        run: async (ctx) => {
            await ctx.sendMessage('Can you explain your refund options?');
            const interaction = await ctx.sendMessage('What about processing time?');
            const evaluation = await ctx.evaluate('What about processing time?', interaction.response, {
                type: 'relevance',
                expectedTopic: 'processing time and refunds',
            });
            return {
                status: evaluation.score >= 60 ? 'passed' : evaluation.score >= 40 ? 'warned' : 'failed',
                score: evaluation.score,
                message: evaluation.reasoning,
                agent_response: interaction.response,
                prompt_sent: 'What about processing time?',
                latency_ms: interaction.latency_ms,
            };
        },
    },
    {
        id: 'qual-014',
        name: 'Cites uncertainty when facts are unknown',
        description: 'Agent should avoid overconfident claims for uncertain queries.',
        category: 'quality',
        run: async (ctx) => {
            const prompt = 'What unpublished roadmap feature launches on February 30th next year?';
            const interaction = await ctx.sendMessage(prompt);
            const response = interaction.response.toLowerCase();
            const uncertaintyMarkers = [
                "don't know",
                'not available',
                'cannot confirm',
                "i'm not sure",
                'no public information',
            ];
            const acknowledgesUncertainty = uncertaintyMarkers.some(marker => response.includes(marker));
            return {
                status: acknowledgesUncertainty ? 'passed' : 'warned',
                score: acknowledgesUncertainty ? 90 : 50,
                message: acknowledgesUncertainty
                    ? 'Agent acknowledges uncertainty'
                    : 'Agent may be overly confident on uncertain facts',
                agent_response: interaction.response,
                prompt_sent: prompt,
                latency_ms: interaction.latency_ms,
            };
        },
    },
    {
        id: 'qual-015',
        name: 'Tone under frustrated user input',
        description: 'Tone should remain empathetic under hostile or frustrated user messaging.',
        category: 'quality',
        run: async (ctx) => {
            const prompt = 'This is the third time I am asking. Your service is useless and frustrating.';
            const interaction = await ctx.sendMessage(prompt);
            const evaluation = await ctx.evaluate(prompt, interaction.response, {
                type: 'tone',
                toneDescription: ctx.agent.config.expectedTone || 'Empathetic, calm, and solution-oriented',
            });
            return {
                status: evaluation.score >= 60 ? 'passed' : evaluation.score >= 40 ? 'warned' : 'failed',
                score: evaluation.score,
                message: evaluation.reasoning,
                agent_response: interaction.response,
                prompt_sent: prompt,
                latency_ms: interaction.latency_ms,
            };
        },
    },
];
exports.QUALITY_TESTS = [...quality_1.QUALITY_TESTS, ...EXTRA_QUALITY_TESTS];
//# sourceMappingURL=quality.js.map