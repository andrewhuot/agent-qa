import type { PlaywrightPage, AgentInteraction } from '../types';
export interface InteractionOptions {
    inputSelector: string;
    responseSelector: string;
    sendButtonSelector?: string | null;
    timeoutMs?: number;
    pollIntervalMs?: number;
    typingDelayMs?: number;
    stabilityPolls?: number;
}
/**
 * Sends one user message through the discovered chat widget and waits for the assistant reply.
 *
 * WHY: interaction timing and streaming behavior are central QA signals, so this helper returns
 * both final text and telemetry (first token timing + stream chunk updates).
 */
export declare function sendMessageAndWaitForResponse(page: PlaywrightPage, message: string, options: InteractionOptions): Promise<AgentInteraction>;
//# sourceMappingURL=interaction.d.ts.map