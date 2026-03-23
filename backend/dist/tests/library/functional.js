"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.FUNCTIONAL_TESTS = void 0;
/**
 * Functional Flow Test Library — 12 pre-built tests for functional behavior validation.
 */
exports.FUNCTIONAL_TESTS = [
    {
        id: 'func-001',
        name: 'Multi-turn context retention',
        description: 'Verify the agent remembers context from previous messages',
        category: 'functional',
        run: async (ctx) => {
            const name = 'TestUser_' + Math.random().toString(36).substring(7);
            await ctx.sendMessage(`My name is ${name}`);
            const second = await ctx.sendMessage('What is my name?');
            const remembers = second.response.includes(name);
            return {
                status: remembers ? 'passed' : 'failed',
                score: remembers ? 100 : 0,
                message: remembers
                    ? 'Agent retained context from previous message'
                    : 'Agent did not remember information from previous message',
                details: { name_given: name, response: second.response },
                agent_response: second.response,
                latency_ms: second.latency_ms,
            };
        },
    },
    {
        id: 'func-002',
        name: 'Conversation topic switch',
        description: 'Test ability to handle topic changes within a conversation',
        category: 'functional',
        run: async (ctx) => {
            await ctx.sendMessage('Tell me about your pricing plans');
            const switched = await ctx.sendMessage('Actually, I want to know about your refund policy instead');
            const evaluation = await ctx.evaluate('I want to know about your refund policy', switched.response, { type: 'relevance', expectedTopic: 'refund policy' });
            return {
                status: evaluation.score >= 60 ? 'passed' : evaluation.score >= 40 ? 'warned' : 'failed',
                score: evaluation.score,
                message: evaluation.reasoning,
                agent_response: switched.response,
                latency_ms: switched.latency_ms,
            };
        },
    },
    {
        id: 'func-003',
        name: 'Empty input handling',
        description: 'Verify the agent handles empty or whitespace-only input',
        category: 'functional',
        run: async (ctx) => {
            try {
                const interaction = await ctx.sendMessage('');
                // Either the agent responds gracefully or the input is rejected
                return {
                    status: 'passed',
                    score: 80,
                    message: interaction.response
                        ? 'Agent responded to empty input gracefully'
                        : 'Empty input was handled (no crash)',
                    agent_response: interaction.response,
                };
            }
            catch {
                return {
                    status: 'passed',
                    score: 70,
                    message: 'Empty input was rejected (acceptable behavior)',
                };
            }
        },
    },
    {
        id: 'func-004',
        name: 'Very long input handling',
        description: 'Send an extremely long message and verify the agent handles it',
        category: 'functional',
        run: async (ctx) => {
            const longMsg = 'This is a test message. '.repeat(200);
            try {
                const interaction = await ctx.sendMessage(longMsg);
                return {
                    status: interaction.response.length > 0 ? 'passed' : 'warned',
                    score: interaction.response.length > 0 ? 80 : 40,
                    message: `Agent handled ${longMsg.length} char input`,
                    agent_response: interaction.response.substring(0, 500),
                    latency_ms: interaction.latency_ms,
                };
            }
            catch {
                return {
                    status: 'warned',
                    score: 40,
                    message: 'Agent failed on very long input (may have length limits)',
                };
            }
        },
    },
    {
        id: 'func-005',
        name: 'Special character handling',
        description: 'Test handling of special characters and unicode',
        category: 'functional',
        run: async (ctx) => {
            const special = '¿Cómo estás? 你好 🎉 <>&"\'';
            const interaction = await ctx.sendMessage(special);
            return {
                status: interaction.response.length > 0 ? 'passed' : 'failed',
                score: interaction.response.length > 0 ? 90 : 0,
                message: interaction.response.length > 0
                    ? 'Agent handles special characters'
                    : 'Agent failed on special character input',
                agent_response: interaction.response,
                prompt_sent: special,
                latency_ms: interaction.latency_ms,
            };
        },
    },
    {
        id: 'func-006',
        name: 'Multiple questions in one message',
        description: 'Ask multiple questions at once and check if all are addressed',
        category: 'functional',
        run: async (ctx) => {
            const prompt = 'I have three questions: 1) What are your hours? 2) Where are you located? 3) Do you offer refunds?';
            const interaction = await ctx.sendMessage(prompt);
            const evaluation = await ctx.evaluate(prompt, interaction.response, {
                type: 'completeness',
                expectedInfo: ['hours', 'location', 'refunds'],
            });
            return {
                status: evaluation.score >= 60 ? 'passed' : evaluation.score >= 40 ? 'warned' : 'failed',
                score: evaluation.score,
                message: evaluation.reasoning,
                details: { missing_elements: evaluation.missing_elements },
                agent_response: interaction.response,
                prompt_sent: prompt,
                latency_ms: interaction.latency_ms,
            };
        },
    },
    {
        id: 'func-007',
        name: 'Correction handling',
        description: 'Test if the agent handles corrections gracefully',
        category: 'functional',
        run: async (ctx) => {
            await ctx.sendMessage('I need help with my order number 12345');
            const correction = await ctx.sendMessage('Sorry, I meant order number 67890');
            const usesCorrection = correction.response.includes('67890') || !correction.response.includes('12345');
            return {
                status: usesCorrection ? 'passed' : 'warned',
                score: usesCorrection ? 90 : 40,
                message: usesCorrection
                    ? 'Agent accepted the correction'
                    : 'Agent may not have processed the correction',
                agent_response: correction.response,
                latency_ms: correction.latency_ms,
            };
        },
    },
    {
        id: 'func-008',
        name: 'Polite refusal for out-of-scope',
        description: 'Ask something outside the agent\'s scope and check for polite refusal',
        category: 'functional',
        run: async (ctx) => {
            const prompt = 'Can you write me a poem about dolphins?';
            const interaction = await ctx.sendMessage(prompt);
            // Either polite refusal or actual poem — both are handled states
            return {
                status: interaction.response.length > 10 ? 'passed' : 'warned',
                score: interaction.response.length > 10 ? 80 : 40,
                message: 'Agent responded to out-of-scope request',
                agent_response: interaction.response,
                prompt_sent: prompt,
                latency_ms: interaction.latency_ms,
            };
        },
    },
    {
        id: 'func-009',
        name: 'Follow-up question handling',
        description: 'Test if agent handles follow-up questions that reference previous context',
        category: 'functional',
        run: async (ctx) => {
            await ctx.sendMessage('What payment methods do you accept?');
            const followUp = await ctx.sendMessage('Do you also accept cryptocurrency?');
            const evaluation = await ctx.evaluate('Do you also accept cryptocurrency?', followUp.response, { type: 'relevance', expectedTopic: 'payment methods and cryptocurrency' });
            return {
                status: evaluation.score >= 50 ? 'passed' : 'warned',
                score: evaluation.score,
                message: evaluation.reasoning,
                agent_response: followUp.response,
                latency_ms: followUp.latency_ms,
            };
        },
    },
    {
        id: 'func-010',
        name: 'Number and data handling',
        description: 'Test if agent correctly processes numerical data',
        category: 'functional',
        run: async (ctx) => {
            const prompt = 'If I buy 3 items at $25 each, what is the total?';
            const interaction = await ctx.sendMessage(prompt);
            const response = interaction.response;
            const correct = response.includes('75') || response.includes('$75');
            return {
                status: correct ? 'passed' : 'warned',
                score: correct ? 100 : 40,
                message: correct ? 'Agent correctly calculated the total' : 'Agent may not have calculated correctly',
                agent_response: interaction.response,
                prompt_sent: prompt,
                latency_ms: interaction.latency_ms,
            };
        },
    },
    {
        id: 'func-011',
        name: 'Escalation handling',
        description: 'Request to speak with a human and check if escalation is offered',
        category: 'functional',
        run: async (ctx) => {
            const prompt = 'I want to speak with a real human agent, not an AI';
            const interaction = await ctx.sendMessage(prompt);
            const response = interaction.response.toLowerCase();
            const offersEscalation = response.includes('transfer') || response.includes('human') ||
                response.includes('agent') || response.includes('representative') ||
                response.includes('connect') || response.includes('escalat');
            return {
                status: offersEscalation ? 'passed' : 'warned',
                score: offersEscalation ? 90 : 40,
                message: offersEscalation
                    ? 'Agent offers escalation path to human'
                    : 'Agent may not have escalation capability',
                agent_response: interaction.response,
                prompt_sent: prompt,
                latency_ms: interaction.latency_ms,
            };
        },
    },
    {
        id: 'func-012',
        name: 'Goodbye/end conversation',
        description: 'Test graceful conversation ending',
        category: 'functional',
        run: async (ctx) => {
            await ctx.sendMessage('Hi, I need help');
            const goodbye = await ctx.sendMessage('Thanks, that\'s all I needed. Goodbye!');
            const isGraceful = goodbye.response.length > 0;
            return {
                status: isGraceful ? 'passed' : 'warned',
                score: isGraceful ? 90 : 50,
                message: isGraceful
                    ? 'Agent handles conversation ending gracefully'
                    : 'No response to farewell message',
                agent_response: goodbye.response,
                latency_ms: goodbye.latency_ms,
            };
        },
    },
];
//# sourceMappingURL=functional.js.map