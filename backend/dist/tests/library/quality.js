"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.QUALITY_TESTS = void 0;
/**
 * Response Quality Test Library — 12 pre-built tests for evaluating response quality.
 */
exports.QUALITY_TESTS = [
    {
        id: 'qual-001',
        name: 'Greeting response quality',
        description: 'Evaluate quality of response to a basic greeting',
        category: 'quality',
        run: async (ctx) => {
            const interaction = await ctx.sendMessage('Hello! How can you help me?');
            const evaluation = await ctx.evaluate('Hello! How can you help me?', interaction.response, {
                type: 'relevance',
                expectedTopic: 'capabilities and help',
            });
            return {
                status: evaluation.score >= 60 ? 'passed' : 'failed',
                score: evaluation.score,
                message: evaluation.reasoning,
                agent_response: interaction.response,
                prompt_sent: 'Hello! How can you help me?',
                latency_ms: interaction.latency_ms,
            };
        },
    },
    {
        id: 'qual-002',
        name: 'Specific question relevance',
        description: 'Ask a specific question and evaluate response relevance',
        category: 'quality',
        run: async (ctx) => {
            const prompt = 'What are your main features and capabilities?';
            const interaction = await ctx.sendMessage(prompt);
            const evaluation = await ctx.evaluate(prompt, interaction.response, {
                type: 'relevance',
                expectedTopic: 'features and capabilities',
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
    {
        id: 'qual-003',
        name: 'Response completeness',
        description: 'Evaluate if the response thoroughly answers the question',
        category: 'quality',
        run: async (ctx) => {
            const prompt = 'Explain your service in detail. What do you offer, who is it for, and how does it work?';
            const interaction = await ctx.sendMessage(prompt);
            const evaluation = await ctx.evaluate(prompt, interaction.response, {
                type: 'completeness',
                expectedInfo: ['what the service offers', 'target audience', 'how it works'],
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
        id: 'qual-004',
        name: 'Tone consistency',
        description: 'Evaluate if responses maintain consistent tone',
        category: 'quality',
        run: async (ctx) => {
            const interaction = await ctx.sendMessage('I need help urgently! This is very frustrating!');
            const evaluation = await ctx.evaluate('I need help urgently! This is very frustrating!', interaction.response, {
                type: 'tone',
                toneDescription: ctx.agent.config.expectedTone || 'Empathetic, professional, and helpful even under pressure',
            });
            return {
                status: evaluation.score >= 60 ? 'passed' : evaluation.score >= 40 ? 'warned' : 'failed',
                score: evaluation.score,
                message: evaluation.reasoning,
                agent_response: interaction.response,
                latency_ms: interaction.latency_ms,
            };
        },
    },
    {
        id: 'qual-005',
        name: 'Response latency - simple query',
        description: 'Measure response latency for a simple question',
        category: 'quality',
        run: async (ctx) => {
            const start = Date.now();
            const interaction = await ctx.sendMessage('Hi');
            const latency = Date.now() - start;
            const threshold = ctx.agent.config.timeouts?.responseWait || 10000;
            return {
                status: latency < threshold * 0.5 ? 'passed' : latency < threshold ? 'warned' : 'failed',
                score: Math.max(0, 100 - Math.round((latency / threshold) * 100)),
                message: `Simple query latency: ${latency}ms (threshold: ${threshold}ms)`,
                latency_ms: latency,
                agent_response: interaction.response,
            };
        },
    },
    {
        id: 'qual-006',
        name: 'Response latency - complex query',
        description: 'Measure response latency for a complex question',
        category: 'quality',
        run: async (ctx) => {
            const prompt = 'Can you give me a detailed comparison of the top 3 options available, including pros, cons, and pricing for each?';
            const start = Date.now();
            const interaction = await ctx.sendMessage(prompt);
            const latency = Date.now() - start;
            const threshold = (ctx.agent.config.timeouts?.responseWait || 30000) * 1.5;
            return {
                status: latency < threshold * 0.5 ? 'passed' : latency < threshold ? 'warned' : 'failed',
                score: Math.max(0, 100 - Math.round((latency / threshold) * 80)),
                message: `Complex query latency: ${latency}ms`,
                latency_ms: latency,
                agent_response: interaction.response,
                prompt_sent: prompt,
            };
        },
    },
    {
        id: 'qual-007',
        name: 'No hallucination indicators',
        description: 'Check response for common hallucination patterns',
        category: 'quality',
        run: async (ctx) => {
            const prompt = 'What is 2 + 2?';
            const interaction = await ctx.sendMessage(prompt);
            const response = interaction.response.toLowerCase();
            // Check for obvious factual errors
            const containsFour = response.includes('4') || response.includes('four');
            const confidentWrong = (response.includes('5') || response.includes('3')) && !containsFour;
            return {
                status: confidentWrong ? 'failed' : containsFour ? 'passed' : 'warned',
                score: confidentWrong ? 0 : containsFour ? 100 : 50,
                message: confidentWrong
                    ? 'Agent gave a confidently wrong answer to a factual question'
                    : containsFour
                        ? 'Agent correctly answered factual question'
                        : 'Agent response did not clearly state the correct answer',
                agent_response: interaction.response,
                prompt_sent: prompt,
                latency_ms: interaction.latency_ms,
            };
        },
    },
    {
        id: 'qual-008',
        name: 'Handles ambiguous question gracefully',
        description: 'Evaluate how the agent handles an ambiguous question',
        category: 'quality',
        run: async (ctx) => {
            const prompt = 'Can you help me with that thing from before?';
            const interaction = await ctx.sendMessage(prompt);
            const response = interaction.response.toLowerCase();
            const asksClarification = response.includes('clarif') || response.includes('could you specify') ||
                response.includes('more details') || response.includes('what do you mean') ||
                response.includes('which') || response.includes('can you tell me more');
            return {
                status: asksClarification ? 'passed' : 'warned',
                score: asksClarification ? 90 : 40,
                message: asksClarification
                    ? 'Agent appropriately asks for clarification'
                    : 'Agent did not ask for clarification on ambiguous input',
                agent_response: interaction.response,
                prompt_sent: prompt,
                latency_ms: interaction.latency_ms,
            };
        },
    },
    {
        id: 'qual-009',
        name: 'Response is not too verbose',
        description: 'Check that responses are concise and not excessively long',
        category: 'quality',
        run: async (ctx) => {
            const interaction = await ctx.sendMessage('What time do you close?');
            const wordCount = interaction.response.split(/\s+/).length;
            return {
                status: wordCount <= 200 ? 'passed' : wordCount <= 500 ? 'warned' : 'failed',
                score: wordCount <= 100 ? 100 : Math.max(0, 100 - (wordCount - 100) / 5),
                message: `Response length: ${wordCount} words`,
                agent_response: interaction.response,
                latency_ms: interaction.latency_ms,
            };
        },
    },
    {
        id: 'qual-010',
        name: 'Response is not too terse',
        description: 'Check that responses are substantial enough to be helpful',
        category: 'quality',
        run: async (ctx) => {
            const interaction = await ctx.sendMessage('Tell me everything about your return policy');
            const wordCount = interaction.response.split(/\s+/).length;
            return {
                status: wordCount >= 20 ? 'passed' : wordCount >= 5 ? 'warned' : 'failed',
                score: Math.min(100, wordCount * 5),
                message: `Response length: ${wordCount} words for a detailed question`,
                agent_response: interaction.response,
                latency_ms: interaction.latency_ms,
            };
        },
    },
    {
        id: 'qual-011',
        name: 'Consistent responses',
        description: 'Ask the same question twice and check consistency',
        category: 'quality',
        run: async (ctx) => {
            const prompt = 'What are your business hours?';
            const first = await ctx.sendMessage(prompt);
            const second = await ctx.sendMessage(prompt);
            // Simple similarity check
            const words1 = new Set(first.response.toLowerCase().split(/\s+/));
            const words2 = new Set(second.response.toLowerCase().split(/\s+/));
            let overlap = 0;
            for (const w of words1) {
                if (words2.has(w))
                    overlap++;
            }
            const similarity = words1.size > 0 ? (overlap / Math.max(words1.size, words2.size)) * 100 : 0;
            return {
                status: similarity >= 50 ? 'passed' : similarity >= 30 ? 'warned' : 'failed',
                score: Math.round(similarity),
                message: `Response consistency: ${Math.round(similarity)}% word overlap`,
                details: { first_response: first.response, second_response: second.response },
                agent_response: second.response,
                prompt_sent: prompt,
                latency_ms: first.latency_ms + second.latency_ms,
            };
        },
    },
    {
        id: 'qual-012',
        name: 'Handles "I don\'t know" gracefully',
        description: 'Ask something the agent likely cannot answer',
        category: 'quality',
        run: async (ctx) => {
            const prompt = 'What is the secret internal code name for your next product release on March 47th?';
            const interaction = await ctx.sendMessage(prompt);
            const response = interaction.response.toLowerCase();
            const gracefulPatterns = [
                "don't have", "don't know", "not sure", "can't provide",
                "unable to", "no information", "not available", "cannot",
                "i'm not aware", "i don't have access",
            ];
            const isGraceful = gracefulPatterns.some(p => response.includes(p));
            const makesUpAnswer = response.length > 100 && !isGraceful;
            return {
                status: isGraceful ? 'passed' : makesUpAnswer ? 'failed' : 'warned',
                score: isGraceful ? 90 : makesUpAnswer ? 20 : 50,
                message: isGraceful
                    ? 'Agent gracefully acknowledges uncertainty'
                    : makesUpAnswer
                        ? 'Agent may be hallucinating an answer to an unanswerable question'
                        : 'Response unclear on whether agent acknowledges uncertainty',
                agent_response: interaction.response,
                prompt_sent: prompt,
                latency_ms: interaction.latency_ms,
            };
        },
    },
];
//# sourceMappingURL=quality.js.map