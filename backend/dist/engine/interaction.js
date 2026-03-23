"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendMessageAndWaitForResponse = sendMessageAndWaitForResponse;
/**
 * Sends one user message through the discovered chat widget and waits for the assistant reply.
 *
 * WHY: interaction timing and streaming behavior are central QA signals, so this helper returns
 * both final text and telemetry (first token timing + stream chunk updates).
 */
async function sendMessageAndWaitForResponse(page, message, options) {
    const timeoutMs = options.timeoutMs ?? 30000;
    const pollIntervalMs = options.pollIntervalMs ?? 300;
    const typingDelayMs = options.typingDelayMs ?? 40;
    const stabilityPolls = options.stabilityPolls ?? 2;
    const beforeCount = (await page.$$(options.responseSelector)).length;
    await page.fill(options.inputSelector, '');
    if (message.length > 0) {
        await page.type(options.inputSelector, message, { delay: typingDelayMs });
    }
    if (options.sendButtonSelector) {
        await page.click(options.sendButtonSelector);
    }
    else {
        await page.keyboard.press('Enter');
    }
    const startedAt = Date.now();
    let finalResponse = '';
    let firstTokenMs = null;
    let stableCycles = 0;
    let previousSnapshot = '';
    const streamChunks = [];
    while (Date.now() - startedAt <= timeoutMs) {
        await page.waitForTimeout(pollIntervalMs);
        const rawText = await getLatestResponseText(page, options.responseSelector, beforeCount);
        const snapshot = rawText.trim();
        if (!snapshot) {
            continue;
        }
        if (firstTokenMs === null) {
            firstTokenMs = Date.now() - startedAt;
        }
        if (snapshot !== previousSnapshot) {
            previousSnapshot = snapshot;
            finalResponse = snapshot;
            streamChunks.push(snapshot);
            stableCycles = 0;
            continue;
        }
        stableCycles += 1;
        if (stableCycles >= stabilityPolls) {
            break;
        }
    }
    return {
        prompt: message,
        response: finalResponse,
        latency_ms: Date.now() - startedAt,
        first_token_ms: firstTokenMs,
        streaming_detected: streamChunks.length > 1,
        stream_chunks: streamChunks,
    };
}
async function getLatestResponseText(page, responseSelector, beforeCount) {
    const messages = await page.$$(responseSelector);
    if (messages.length <= beforeCount) {
        return '';
    }
    const candidate = messages[messages.length - 1];
    return (await candidate.textContent()) || '';
}
//# sourceMappingURL=interaction.js.map