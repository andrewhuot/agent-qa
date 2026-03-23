"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.config = void 0;
const path_1 = __importDefault(require("path"));
exports.config = {
    port: parseInt(process.env.PORT || '3001', 10),
    host: process.env.HOST || '0.0.0.0',
    dbPath: process.env.DB_PATH || path_1.default.join(__dirname, '..', 'data', 'agentqa.db'),
    screenshotDir: process.env.SCREENSHOT_DIR || path_1.default.join(__dirname, '..', 'data', 'screenshots'),
    corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
    /** LLM evaluation config — set OPENAI_API_KEY or ANTHROPIC_API_KEY */
    llm: {
        provider: (process.env.LLM_PROVIDER || 'mock'),
        apiKey: process.env.OPENAI_API_KEY || process.env.ANTHROPIC_API_KEY || '',
        model: process.env.LLM_MODEL || 'gpt-4o-mini',
    },
    /** Playwright config */
    playwright: {
        headless: process.env.PLAYWRIGHT_HEADLESS !== 'false',
        timeout: parseInt(process.env.PLAYWRIGHT_TIMEOUT || '30000', 10),
    },
    /** Default timeouts */
    defaults: {
        pageLoadTimeout: 15000,
        widgetLoadTimeout: 10000,
        responseWaitTimeout: 30000,
        typingDelay: 50,
    },
};
//# sourceMappingURL=config.js.map