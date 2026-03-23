export declare const config: {
    port: number;
    host: string;
    dbPath: string;
    screenshotDir: string;
    corsOrigin: string;
    /** LLM evaluation config — set OPENAI_API_KEY or ANTHROPIC_API_KEY */
    llm: {
        provider: "openai" | "anthropic" | "mock";
        apiKey: string;
        model: string;
    };
    /** Playwright config */
    playwright: {
        headless: boolean;
        timeout: number;
    };
    /** Default timeouts */
    defaults: {
        pageLoadTimeout: number;
        widgetLoadTimeout: number;
        responseWaitTimeout: number;
        typingDelay: number;
    };
};
//# sourceMappingURL=config.d.ts.map