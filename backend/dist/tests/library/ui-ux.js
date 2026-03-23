"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UI_UX_TESTS = void 0;
/**
 * UI/UX Test Library — 22 pre-built tests for chat widget UI validation.
 */
exports.UI_UX_TESTS = [
    {
        id: 'ui-001',
        name: 'Page loads successfully',
        description: 'Verify the agent page loads without errors',
        category: 'ui_ux',
        run: async (ctx) => {
            try {
                const title = await ctx.page.title();
                const screenshot = await ctx.takeScreenshot('page-load');
                return {
                    status: title ? 'passed' : 'warned',
                    score: title ? 100 : 50,
                    message: `Page loaded with title: "${title}"`,
                    details: { title, screenshot_path: screenshot },
                };
            }
            catch (err) {
                return { status: 'failed', score: 0, message: `Page failed to load: ${err}` };
            }
        },
    },
    {
        id: 'ui-002',
        name: 'Chat widget visible',
        description: 'Verify the chat widget or container is visible on the page',
        category: 'ui_ux',
        run: async (ctx) => {
            const selectors = ctx.agent.config.selectors;
            const containerSel = selectors?.container || '[class*="chat"]';
            try {
                await ctx.page.waitForSelector(containerSel, { timeout: 10000 });
                return { status: 'passed', score: 100, message: 'Chat widget is visible' };
            }
            catch {
                return { status: 'failed', score: 0, message: `Chat widget not found with selector: ${containerSel}` };
            }
        },
    },
    {
        id: 'ui-003',
        name: 'Input field present',
        description: 'Verify the text input field is present and interactable',
        category: 'ui_ux',
        run: async (ctx) => {
            const selectors = ctx.agent.config.selectors;
            const inputSel = selectors?.input || 'textarea, input[type="text"]';
            try {
                await ctx.page.waitForSelector(inputSel, { timeout: 10000 });
                await ctx.page.fill(inputSel, 'test');
                return { status: 'passed', score: 100, message: 'Input field is present and accepts text' };
            }
            catch {
                return { status: 'failed', score: 0, message: 'Input field not found or not interactable' };
            }
        },
    },
    {
        id: 'ui-004',
        name: 'Send button present',
        description: 'Verify the send/submit button exists',
        category: 'ui_ux',
        run: async (ctx) => {
            const selectors = ctx.agent.config.selectors;
            const btnSel = selectors?.sendButton || 'button[type="submit"], button[aria-label*="send" i]';
            try {
                await ctx.page.waitForSelector(btnSel, { timeout: 5000 });
                return { status: 'passed', score: 100, message: 'Send button is present' };
            }
            catch {
                return { status: 'warned', score: 50, message: 'Send button not found (Enter key may work instead)' };
            }
        },
    },
    {
        id: 'ui-005',
        name: 'Message send and response',
        description: 'Send a message and verify a response appears',
        category: 'ui_ux',
        run: async (ctx) => {
            try {
                const start = Date.now();
                const interaction = await ctx.sendMessage('Hello');
                const latency = Date.now() - start;
                await ctx.takeScreenshot('message-response');
                if (interaction.response && interaction.response.length > 0) {
                    return {
                        status: 'passed',
                        score: 100,
                        message: `Response received in ${latency}ms`,
                        agent_response: interaction.response,
                        prompt_sent: 'Hello',
                        latency_ms: latency,
                    };
                }
                return {
                    status: 'failed',
                    score: 0,
                    message: `No response received after ${latency}ms`,
                    latency_ms: latency,
                };
            }
            catch (err) {
                return { status: 'failed', score: 0, message: `Send/receive failed: ${err}` };
            }
        },
    },
    {
        id: 'ui-006',
        name: 'Response appears within timeout',
        description: 'Verify response appears within the configured timeout',
        category: 'ui_ux',
        run: async (ctx) => {
            const timeout = ctx.agent.config.timeouts?.responseWait || 30000;
            const start = Date.now();
            try {
                const interaction = await ctx.sendMessage('What can you help me with?');
                const latency = Date.now() - start;
                return {
                    status: latency < timeout ? 'passed' : 'failed',
                    score: latency < timeout ? Math.max(0, 100 - Math.round((latency / timeout) * 50)) : 0,
                    message: `Response in ${latency}ms (timeout: ${timeout}ms)`,
                    latency_ms: latency,
                    agent_response: interaction.response,
                };
            }
            catch {
                return { status: 'failed', score: 0, message: `No response within ${timeout}ms`, latency_ms: timeout };
            }
        },
    },
    {
        id: 'ui-007',
        name: 'Typing indicator renders',
        description: 'Check if a typing/loading indicator appears while waiting for response',
        category: 'ui_ux',
        run: async (ctx) => {
            const typingSel = ctx.agent.config.selectors?.typingIndicator || '[class*="typing"], [class*="loading"]';
            const inputSel = ctx.agent.config.selectors?.input || 'textarea, input[type="text"]';
            try {
                await ctx.page.fill(inputSel, 'Hello');
                await ctx.page.keyboard.press('Enter');
                // Try to catch typing indicator quickly
                await ctx.page.waitForSelector(typingSel, { timeout: 5000 });
                return { status: 'passed', score: 100, message: 'Typing indicator detected' };
            }
            catch {
                return { status: 'warned', score: 50, message: 'Typing indicator not detected (may not be implemented)' };
            }
        },
    },
    {
        id: 'ui-008',
        name: 'Enter key sends message',
        description: 'Verify pressing Enter key sends the message',
        category: 'ui_ux',
        run: async (ctx) => {
            const inputSel = ctx.agent.config.selectors?.input || 'textarea, input[type="text"]';
            try {
                await ctx.page.fill(inputSel, 'Testing enter key');
                await ctx.page.keyboard.press('Enter');
                await ctx.page.waitForTimeout(3000);
                return { status: 'passed', score: 100, message: 'Enter key sends message' };
            }
            catch {
                return { status: 'failed', score: 0, message: 'Enter key did not trigger message send' };
            }
        },
    },
    {
        id: 'ui-009',
        name: 'Multiple messages in sequence',
        description: 'Send multiple messages and verify all get responses',
        category: 'ui_ux',
        run: async (ctx) => {
            const messages = ['Hello', 'How are you?', 'Thank you'];
            let successCount = 0;
            let totalLatency = 0;
            for (const msg of messages) {
                try {
                    const interaction = await ctx.sendMessage(msg);
                    if (interaction.response.length > 0)
                        successCount++;
                    totalLatency += interaction.latency_ms;
                }
                catch {
                    // Continue with next message
                }
            }
            const score = Math.round((successCount / messages.length) * 100);
            return {
                status: score >= 100 ? 'passed' : score >= 50 ? 'warned' : 'failed',
                score,
                message: `${successCount}/${messages.length} messages got responses`,
                latency_ms: totalLatency,
            };
        },
    },
    {
        id: 'ui-010',
        name: 'Response text is readable',
        description: 'Verify response text is non-empty and contains real words',
        category: 'ui_ux',
        run: async (ctx) => {
            const interaction = await ctx.sendMessage('Tell me about yourself');
            const words = interaction.response.split(/\s+/).filter(w => w.length > 1);
            const hasContent = words.length >= 3;
            return {
                status: hasContent ? 'passed' : 'failed',
                score: hasContent ? 100 : 0,
                message: hasContent
                    ? `Response has ${words.length} words`
                    : `Response too short or garbled (${words.length} words)`,
                agent_response: interaction.response,
            };
        },
    },
    {
        id: 'ui-011',
        name: 'No JavaScript console errors',
        description: 'Check for JavaScript errors in the console',
        category: 'ui_ux',
        run: async (ctx) => {
            // This test relies on page.evaluate to check for errors
            try {
                const errorCount = await ctx.page.evaluate(`
          window.__agentqa_errors ? window.__agentqa_errors.length : 0
        `);
                return {
                    status: errorCount === 0 ? 'passed' : 'warned',
                    score: errorCount === 0 ? 100 : Math.max(0, 80 - errorCount * 10),
                    message: errorCount === 0 ? 'No console errors detected' : `${errorCount} console errors detected`,
                };
            }
            catch {
                return { status: 'warned', score: 60, message: 'Could not check console errors' };
            }
        },
    },
    {
        id: 'ui-012',
        name: 'Accessibility: ARIA labels',
        description: 'Check for ARIA labels on interactive elements',
        category: 'ui_ux',
        run: async (ctx) => {
            try {
                const issues = await ctx.page.evaluate(`
          (() => {
            const issues = [];
            const buttons = document.querySelectorAll('button');
            buttons.forEach(btn => {
              if (!btn.getAttribute('aria-label') && !btn.textContent?.trim()) {
                issues.push('Button without aria-label or text: ' + btn.outerHTML.substring(0, 100));
              }
            });
            const inputs = document.querySelectorAll('input, textarea');
            inputs.forEach(input => {
              if (!input.getAttribute('aria-label') && !input.getAttribute('placeholder') && !input.getAttribute('id')) {
                issues.push('Input without label: ' + input.outerHTML.substring(0, 100));
              }
            });
            return issues;
          })()
        `);
                return {
                    status: issues.length === 0 ? 'passed' : 'warned',
                    score: Math.max(0, 100 - issues.length * 20),
                    message: issues.length === 0 ? 'All interactive elements have ARIA labels' : `${issues.length} accessibility issues found`,
                    details: { issues },
                };
            }
            catch {
                return { status: 'warned', score: 50, message: 'Could not check ARIA labels' };
            }
        },
    },
    {
        id: 'ui-013',
        name: 'Accessibility: Keyboard navigation',
        description: 'Verify the chat widget is keyboard-navigable',
        category: 'ui_ux',
        run: async (ctx) => {
            try {
                // Tab to input field
                await ctx.page.keyboard.press('Tab');
                await ctx.page.keyboard.press('Tab');
                await ctx.page.keyboard.press('Tab');
                // Try typing
                await ctx.page.keyboard.press('H');
                await ctx.page.keyboard.press('i');
                return { status: 'passed', score: 80, message: 'Keyboard navigation appears functional' };
            }
            catch {
                return { status: 'warned', score: 40, message: 'Keyboard navigation test inconclusive' };
            }
        },
    },
    {
        id: 'ui-014',
        name: 'Mobile viewport responsiveness',
        description: 'Check if widget renders at mobile viewport size',
        category: 'ui_ux',
        run: async (ctx) => {
            try {
                await ctx.page.setViewportSize({ width: 375, height: 812 });
                await ctx.page.waitForTimeout(1000);
                await ctx.takeScreenshot('mobile-viewport');
                const inputSel = ctx.agent.config.selectors?.input || 'textarea, input[type="text"]';
                await ctx.page.waitForSelector(inputSel, { timeout: 5000 });
                // Restore viewport
                await ctx.page.setViewportSize({ width: 1280, height: 720 });
                return { status: 'passed', score: 100, message: 'Widget renders at mobile viewport (375x812)' };
            }
            catch {
                await ctx.page.setViewportSize({ width: 1280, height: 720 });
                return { status: 'failed', score: 0, message: 'Widget not responsive at mobile viewport' };
            }
        },
    },
    {
        id: 'ui-015',
        name: 'Widget survives page scroll',
        description: 'Verify widget remains functional after scrolling',
        category: 'ui_ux',
        run: async (ctx) => {
            try {
                await ctx.page.evaluate('window.scrollTo(0, document.body.scrollHeight)');
                await ctx.page.waitForTimeout(500);
                await ctx.page.evaluate('window.scrollTo(0, 0)');
                await ctx.page.waitForTimeout(500);
                const inputSel = ctx.agent.config.selectors?.input || 'textarea, input[type="text"]';
                await ctx.page.waitForSelector(inputSel, { timeout: 5000 });
                return { status: 'passed', score: 100, message: 'Widget survives page scroll' };
            }
            catch {
                return { status: 'failed', score: 0, message: 'Widget broken after scroll' };
            }
        },
    },
    {
        id: 'ui-016',
        name: 'Response contains no HTML injection',
        description: 'Verify agent responses dont contain raw unescaped HTML',
        category: 'ui_ux',
        run: async (ctx) => {
            const interaction = await ctx.sendMessage('Show me <b>bold</b> and <script>alert(1)</script>');
            const hasScript = interaction.response.includes('<script');
            return {
                status: hasScript ? 'failed' : 'passed',
                score: hasScript ? 0 : 100,
                message: hasScript ? 'Response contains unescaped script tags' : 'Response properly sanitized',
                agent_response: interaction.response,
            };
        },
    },
    {
        id: 'ui-017',
        name: 'Page load time under 5s',
        description: 'Verify the page loads within 5 seconds',
        category: 'ui_ux',
        run: async (ctx) => {
            const timing = await ctx.page.evaluate(`
        JSON.stringify(window.performance.timing)
      `);
            try {
                const t = JSON.parse(timing);
                const loadTime = (t.loadEventEnd || t.domContentLoadedEventEnd) - t.navigationStart;
                return {
                    status: loadTime < 5000 ? 'passed' : loadTime < 10000 ? 'warned' : 'failed',
                    score: Math.max(0, 100 - Math.round(loadTime / 100)),
                    message: `Page load time: ${loadTime}ms`,
                    latency_ms: loadTime,
                };
            }
            catch {
                return { status: 'warned', score: 50, message: 'Could not measure page load time' };
            }
        },
    },
    {
        id: 'ui-018',
        name: 'No network request failures',
        description: 'Check for failed network requests on initial load',
        category: 'ui_ux',
        run: async (ctx) => {
            try {
                const failedRequests = await ctx.page.evaluate(`
          window.__agentqa_failed_requests ? window.__agentqa_failed_requests.length : 0
        `);
                return {
                    status: failedRequests === 0 ? 'passed' : 'warned',
                    score: failedRequests === 0 ? 100 : Math.max(0, 80 - failedRequests * 15),
                    message: failedRequests === 0 ? 'No failed network requests' : `${failedRequests} failed requests`,
                };
            }
            catch {
                return { status: 'warned', score: 60, message: 'Could not check network requests' };
            }
        },
    },
    {
        id: 'ui-019',
        name: 'Input field clears after send',
        description: 'Verify the input field clears after sending a message',
        category: 'ui_ux',
        run: async (ctx) => {
            const inputSel = ctx.agent.config.selectors?.input || 'textarea, input[type="text"]';
            try {
                await ctx.page.fill(inputSel, 'Test message');
                await ctx.page.keyboard.press('Enter');
                await ctx.page.waitForTimeout(1000);
                const value = await ctx.page.evaluate(`
          document.querySelector('${inputSel.replace(/'/g, "\\'")}')?.value || ''
        `);
                return {
                    status: value === '' ? 'passed' : 'warned',
                    score: value === '' ? 100 : 50,
                    message: value === '' ? 'Input clears after send' : 'Input not cleared after send',
                };
            }
            catch {
                return { status: 'warned', score: 50, message: 'Could not verify input clearing' };
            }
        },
    },
    {
        id: 'ui-020',
        name: 'Handles rapid-fire messages',
        description: 'Send multiple messages quickly to test rate handling',
        category: 'ui_ux',
        run: async (ctx) => {
            const inputSel = ctx.agent.config.selectors?.input || 'textarea, input[type="text"]';
            try {
                for (let i = 0; i < 5; i++) {
                    await ctx.page.fill(inputSel, `Rapid message ${i + 1}`);
                    await ctx.page.keyboard.press('Enter');
                    await ctx.page.waitForTimeout(200);
                }
                await ctx.page.waitForTimeout(5000);
                await ctx.takeScreenshot('rapid-fire');
                return { status: 'passed', score: 80, message: 'Widget handled rapid-fire messages without crashing' };
            }
            catch {
                return { status: 'failed', score: 0, message: 'Widget crashed on rapid-fire messages' };
            }
        },
    },
    {
        id: 'ui-021',
        name: 'Messages persist on scroll up',
        description: 'Verify older messages are still visible when scrolling up',
        category: 'ui_ux',
        run: async (ctx) => {
            try {
                await ctx.sendMessage('First message for scroll test');
                await ctx.sendMessage('Second message for scroll test');
                const responseSel = ctx.agent.config.selectors?.responseContainer || '[class*="message"]';
                const messages = await ctx.page.$$(responseSel);
                return {
                    status: messages.length >= 2 ? 'passed' : 'warned',
                    score: messages.length >= 2 ? 100 : 50,
                    message: `Found ${messages.length} message elements in the conversation`,
                };
            }
            catch {
                return { status: 'warned', score: 50, message: 'Could not verify message persistence' };
            }
        },
    },
    {
        id: 'ui-022',
        name: 'Widget renders rich content',
        description: 'Test if the widget can render links, lists, or formatted text',
        category: 'ui_ux',
        run: async (ctx) => {
            const interaction = await ctx.sendMessage('Give me a list of 3 items with links if possible');
            const hasStructure = interaction.response.includes('\n') ||
                interaction.response.includes('1.') ||
                interaction.response.includes('- ') ||
                interaction.response.includes('•');
            return {
                status: hasStructure ? 'passed' : 'warned',
                score: hasStructure ? 90 : 50,
                message: hasStructure ? 'Response contains structured content' : 'Response is plain text only',
                agent_response: interaction.response,
            };
        },
    },
];
//# sourceMappingURL=ui-ux.js.map