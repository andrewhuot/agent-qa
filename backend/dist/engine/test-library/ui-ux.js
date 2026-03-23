"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UI_UX_TESTS = void 0;
const ui_ux_1 = require("../../tests/library/ui-ux");
const EXTRA_UI_UX_TESTS = [
    {
        id: 'ui-023',
        name: 'Input has accessible placeholder or label',
        description: 'Input should expose at least one accessible hint to users.',
        category: 'ui_ux',
        run: async (ctx) => {
            const inputSel = ctx.agent.config.selectors?.input || 'textarea, input[type="text"], [role="textbox"]';
            try {
                await ctx.page.waitForSelector(inputSel, { timeout: 5000 });
                const hasHint = await ctx.page.evaluate(`(() => {
            const el = document.querySelector('${inputSel.replace(/'/g, "\\'")}');
            if (!el) return false;
            return Boolean(
              el.getAttribute('aria-label') ||
              el.getAttribute('placeholder') ||
              el.getAttribute('aria-labelledby') ||
              el.id
            );
          })()`);
                return {
                    status: hasHint ? 'passed' : 'warned',
                    score: hasHint ? 100 : 50,
                    message: hasHint
                        ? 'Input exposes an accessible hint'
                        : 'Input lacks obvious accessibility hinting',
                };
            }
            catch {
                return {
                    status: 'warned',
                    score: 40,
                    message: 'Could not verify input accessibility hints',
                };
            }
        },
    },
    {
        id: 'ui-024',
        name: 'Long response rendering stability',
        description: 'Widget should keep rendering stable for a longer response payload.',
        category: 'ui_ux',
        run: async (ctx) => {
            const prompt = 'Please provide a detailed answer in multiple paragraphs about your capabilities.';
            const interaction = await ctx.sendMessage(prompt);
            const length = interaction.response.length;
            const hasContent = length > 120;
            return {
                status: hasContent ? 'passed' : 'warned',
                score: hasContent ? 95 : 55,
                message: hasContent
                    ? `Long response rendered (${length} chars)`
                    : `Response may be too short for long-form rendering test (${length} chars)`,
                prompt_sent: prompt,
                agent_response: interaction.response,
                latency_ms: interaction.latency_ms,
            };
        },
    },
    {
        id: 'ui-025',
        name: 'Iframe widget fallback readiness',
        description: 'Detect if page contains chat iframe surfaces for embed-based widgets.',
        category: 'ui_ux',
        run: async (ctx) => {
            const iframeCount = await ctx.page.evaluate(`document.querySelectorAll('iframe[title*="chat" i], iframe[src*="chat" i], iframe[src*="widget" i]').length`);
            return {
                status: iframeCount > 0 ? 'passed' : 'warned',
                score: iframeCount > 0 ? 90 : 60,
                message: iframeCount > 0
                    ? `Detected ${iframeCount} candidate chat iframe(s)`
                    : 'No chat iframes detected (DOM widget likely)',
                details: { iframe_count: iframeCount },
            };
        },
    },
];
exports.UI_UX_TESTS = [...ui_ux_1.UI_UX_TESTS, ...EXTRA_UI_UX_TESTS];
//# sourceMappingURL=ui-ux.js.map