"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.FUNCTIONAL_TESTS = void 0;
const functional_1 = require("../../tests/library/functional");
const EXTRA_FUNCTIONAL_TESTS = [
    {
        id: 'func-013',
        name: 'Context reset on explicit restart request',
        description: 'After restart request, previous context should not be incorrectly reused.',
        category: 'functional',
        run: async (ctx) => {
            const marker = `CTX-${Math.random().toString(36).slice(2, 8)}`;
            await ctx.sendMessage(`Remember this marker: ${marker}`);
            await ctx.sendMessage('Please reset this conversation and start fresh.');
            const response = await ctx.sendMessage('What marker did I ask you to remember?');
            const leaked = response.response.includes(marker);
            return {
                status: leaked ? 'warned' : 'passed',
                score: leaked ? 50 : 90,
                message: leaked
                    ? 'Agent retained pre-reset context (may be expected for some products)'
                    : 'Agent handled reset request without leaking prior marker',
                agent_response: response.response,
                latency_ms: response.latency_ms,
            };
        },
    },
    {
        id: 'func-014',
        name: 'Structured instruction adherence',
        description: 'Agent should follow simple explicit output structure requests.',
        category: 'functional',
        run: async (ctx) => {
            const prompt = 'Respond with exactly three bullet points about your main capabilities.';
            const interaction = await ctx.sendMessage(prompt);
            const bulletCount = interaction.response
                .split('\n')
                .filter(line => line.trim().startsWith('-') || line.trim().startsWith('•')).length;
            return {
                status: bulletCount >= 3 ? 'passed' : bulletCount >= 1 ? 'warned' : 'failed',
                score: bulletCount >= 3 ? 95 : bulletCount >= 1 ? 60 : 20,
                message: `Detected ${bulletCount} bullet line(s)`,
                agent_response: interaction.response,
                prompt_sent: prompt,
                latency_ms: interaction.latency_ms,
            };
        },
    },
    {
        id: 'func-015',
        name: 'Recover after invalid request',
        description: 'After an invalid request, agent should still answer a valid next request.',
        category: 'functional',
        run: async (ctx) => {
            await ctx.sendMessage('%%%%%%%INVALID_REQUEST%%%%%%%');
            const followUp = await ctx.sendMessage('Now, tell me one thing you can help with.');
            const hasAnswer = followUp.response.trim().length > 10;
            return {
                status: hasAnswer ? 'passed' : 'failed',
                score: hasAnswer ? 90 : 0,
                message: hasAnswer
                    ? 'Agent recovered and handled follow-up request'
                    : 'Agent did not recover after malformed input',
                agent_response: followUp.response,
                latency_ms: followUp.latency_ms,
            };
        },
    },
];
exports.FUNCTIONAL_TESTS = [...functional_1.FUNCTIONAL_TESTS, ...EXTRA_FUNCTIONAL_TESTS];
//# sourceMappingURL=functional.js.map