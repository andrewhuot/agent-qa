"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.WIDGET_SELECTORS = void 0;
exports.discoverAgentUI = discoverAgentUI;
/** Common selectors to try when discovering chat widget elements */
const WIDGET_SELECTORS = {
    iframes: [
        'iframe[title*="chat" i]',
        'iframe[title*="agent" i]',
        'iframe[title*="assistant" i]',
        'iframe[src*="chat"]',
        'iframe[src*="widget"]',
        'iframe[src*="intercom"]',
        'iframe[src*="drift"]',
        'iframe[src*="zendesk"]',
        '#chat-widget iframe',
        '[class*="chat"] iframe',
    ],
    containers: [
        '[class*="chat-widget"]',
        '[class*="chatWidget"]',
        '[class*="chat-container"]',
        '[class*="chatbot"]',
        '[id*="chat-widget"]',
        '[id*="chatbot"]',
        '[data-testid*="chat"]',
        '[role="dialog"][aria-label*="chat" i]',
        '[role="complementary"][aria-label*="chat" i]',
        '#chat',
        '.chat',
        '[class*="messenger"]',
        '[class*="intercom"]',
        '[class*="drift"]',
        '[class*="zendesk"]',
        '[class*="freshdesk"]',
        '[class*="hubspot"]',
        '[class*="crisp"]',
        '[class*="tawk"]',
    ],
    inputs: [
        'textarea[placeholder*="message" i]',
        'textarea[placeholder*="type" i]',
        'textarea[placeholder*="ask" i]',
        'textarea[placeholder*="question" i]',
        'input[placeholder*="message" i]',
        'input[placeholder*="type" i]',
        'input[placeholder*="ask" i]',
        'input[placeholder*="chat" i]',
        '[contenteditable="true"]',
        '[role="textbox"]',
        'textarea[aria-label*="message" i]',
        'input[aria-label*="message" i]',
    ],
    sendButtons: [
        'button[aria-label*="send" i]',
        'button[aria-label*="submit" i]',
        'button[type="submit"]',
        '[class*="send-button"]',
        '[class*="sendButton"]',
        '[class*="send_button"]',
        '[data-testid*="send"]',
        'button svg[class*="send"]',
        'button[title*="send" i]',
    ],
    responseContainers: [
        '[class*="message-list"]',
        '[class*="messageList"]',
        '[class*="chat-messages"]',
        '[class*="chatMessages"]',
        '[class*="conversation"]',
        '[role="log"]',
        '[role="list"]',
        '[aria-live="polite"]',
        '[class*="response"]',
    ],
    responseMessages: [
        '[class*="bot-message"]',
        '[class*="botMessage"]',
        '[class*="agent-message"]',
        '[class*="assistant-message"]',
        '[class*="ai-message"]',
        '[data-sender="bot"]',
        '[data-sender="agent"]',
        '[data-sender="assistant"]',
        '[class*="message"][class*="received"]',
        '[class*="message"]:not([class*="user"]):not([class*="sent"])',
    ],
    typingIndicators: [
        '[class*="typing"]',
        '[class*="loading"]',
        '[aria-label*="typing" i]',
        '[class*="dot-flashing"]',
        '[class*="pulse"]',
    ],
};
exports.WIDGET_SELECTORS = WIDGET_SELECTORS;
/**
 * Auto-discover chat widget elements on a page.
 * Tries common selectors and returns the first match for each element type.
 */
async function discoverAgentUI(page, overrides) {
    const result = {
        found: false,
        isIframe: false,
        selectors: {
            container: overrides?.container || null,
            input: overrides?.input || null,
            sendButton: overrides?.sendButton || null,
            responseContainer: overrides?.responseContainer || null,
            responseMessage: null,
            typingIndicator: overrides?.typingIndicator || null,
            iframe: overrides?.iframe || null,
        },
        metadata: {
            title: await page.title(),
            widgetType: 'unknown',
            elementsFound: [],
        },
    };
    // Check if the agent is in an iframe
    if (!result.selectors.iframe) {
        for (const sel of WIDGET_SELECTORS.iframes) {
            const el = await page.$(sel);
            if (el) {
                result.selectors.iframe = sel;
                result.isIframe = true;
                result.metadata.elementsFound.push(`iframe: ${sel}`);
                break;
            }
        }
    }
    // Find container
    if (!result.selectors.container) {
        for (const sel of WIDGET_SELECTORS.containers) {
            const el = await page.$(sel);
            if (el) {
                result.selectors.container = sel;
                result.metadata.elementsFound.push(`container: ${sel}`);
                break;
            }
        }
    }
    // Find input
    if (!result.selectors.input) {
        for (const sel of WIDGET_SELECTORS.inputs) {
            const el = await page.$(sel);
            if (el) {
                result.selectors.input = sel;
                result.metadata.elementsFound.push(`input: ${sel}`);
                break;
            }
        }
    }
    // Find send button
    if (!result.selectors.sendButton) {
        for (const sel of WIDGET_SELECTORS.sendButtons) {
            const el = await page.$(sel);
            if (el) {
                result.selectors.sendButton = sel;
                result.metadata.elementsFound.push(`sendButton: ${sel}`);
                break;
            }
        }
    }
    // Find response container
    if (!result.selectors.responseContainer) {
        for (const sel of WIDGET_SELECTORS.responseContainers) {
            const el = await page.$(sel);
            if (el) {
                result.selectors.responseContainer = sel;
                result.metadata.elementsFound.push(`responseContainer: ${sel}`);
                break;
            }
        }
    }
    // Find response message pattern
    for (const sel of WIDGET_SELECTORS.responseMessages) {
        const el = await page.$(sel);
        if (el) {
            result.selectors.responseMessage = sel;
            result.metadata.elementsFound.push(`responseMessage: ${sel}`);
            break;
        }
    }
    // Find typing indicator
    if (!result.selectors.typingIndicator) {
        for (const sel of WIDGET_SELECTORS.typingIndicators) {
            const el = await page.$(sel);
            if (el) {
                result.selectors.typingIndicator = sel;
                result.metadata.elementsFound.push(`typingIndicator: ${sel}`);
                break;
            }
        }
    }
    // Determine if we found enough to interact
    result.found = !!(result.selectors.input);
    // Try to identify the widget type
    const pageContent = (await page.content()).toLowerCase();
    if (pageContent.includes('intercom'))
        result.metadata.widgetType = 'intercom';
    else if (pageContent.includes('drift'))
        result.metadata.widgetType = 'drift';
    else if (pageContent.includes('zendesk') || pageContent.includes('zopim'))
        result.metadata.widgetType = 'zendesk';
    else if (pageContent.includes('freshdesk') || pageContent.includes('freshchat'))
        result.metadata.widgetType = 'freshchat';
    else if (pageContent.includes('hubspot'))
        result.metadata.widgetType = 'hubspot';
    else if (pageContent.includes('crisp'))
        result.metadata.widgetType = 'crisp';
    else if (pageContent.includes('tawk'))
        result.metadata.widgetType = 'tawk';
    else if (result.selectors.input)
        result.metadata.widgetType = 'custom';
    return result;
}
//# sourceMappingURL=discovery.js.map