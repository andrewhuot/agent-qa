import type { PlaywrightPage, AgentConfig } from '../types';
/** Common selectors to try when discovering chat widget elements */
declare const WIDGET_SELECTORS: {
    iframes: string[];
    containers: string[];
    inputs: string[];
    sendButtons: string[];
    responseContainers: string[];
    responseMessages: string[];
    typingIndicators: string[];
};
export interface DiscoveryResult {
    found: boolean;
    isIframe: boolean;
    selectors: {
        container: string | null;
        input: string | null;
        sendButton: string | null;
        responseContainer: string | null;
        responseMessage: string | null;
        typingIndicator: string | null;
        iframe: string | null;
    };
    metadata: {
        title: string;
        widgetType: string;
        elementsFound: string[];
    };
}
/**
 * Auto-discover chat widget elements on a page.
 * Tries common selectors and returns the first match for each element type.
 */
export declare function discoverAgentUI(page: PlaywrightPage, overrides?: AgentConfig['selectors']): Promise<DiscoveryResult>;
export { WIDGET_SELECTORS };
//# sourceMappingURL=discovery.d.ts.map