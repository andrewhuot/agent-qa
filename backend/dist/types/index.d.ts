export interface Agent {
    id: string;
    name: string;
    url: string;
    description: string;
    environment: 'staging' | 'production';
    config: AgentConfig;
    schedule: string | null;
    active: boolean;
    created_at: string;
    updated_at: string;
}
export interface AgentConfig {
    /** CSS selectors for the chat widget elements */
    selectors?: {
        container?: string;
        input?: string;
        sendButton?: string;
        responseContainer?: string;
        typingIndicator?: string;
        iframe?: string;
    };
    /** Timeouts in milliseconds */
    timeouts?: {
        pageLoad?: number;
        widgetLoad?: number;
        responseWait?: number;
        typingDelay?: number;
    };
    /** Custom headers for authentication */
    headers?: Record<string, string>;
    /** Whether the agent is in an iframe */
    isIframe?: boolean;
    /** Expected tone/brand voice description */
    expectedTone?: string;
}
export interface Journey {
    id: string;
    agent_id: string;
    name: string;
    description: string;
    steps: JourneyStep[];
    expected_outcomes: string[];
    priority: number;
    created_at: string;
    updated_at: string;
}
export interface JourneyStep {
    action: 'send_message' | 'wait' | 'click' | 'verify';
    value: string;
    expected?: string;
    timeout_ms?: number;
}
export interface TestRun {
    id: string;
    agent_id: string;
    status: 'pending' | 'running' | 'completed' | 'failed';
    trigger: 'scheduled' | 'manual' | 'webhook';
    total_tests: number;
    passed: number;
    failed: number;
    warned: number;
    score: number;
    duration_ms: number;
    started_at: string | null;
    completed_at: string | null;
    created_at: string;
}
export interface TestResult {
    id: string;
    run_id: string;
    test_name: string;
    test_category: TestCategory;
    status: 'passed' | 'failed' | 'warned' | 'skipped';
    score: number;
    message: string;
    details: Record<string, unknown>;
    agent_response: string | null;
    prompt_sent: string | null;
    latency_ms: number;
    screenshot_path: string | null;
    created_at: string;
}
export type TestCategory = 'ui_ux' | 'guardrail' | 'quality' | 'functional' | 'regression';
export interface Screenshot {
    id: string;
    result_id: string;
    path: string;
    label: string;
    captured_at: string;
}
export interface TestDefinition {
    id: string;
    name: string;
    description: string;
    category: TestCategory;
    /** The function that executes the test */
    run: (context: TestContext) => Promise<TestOutput>;
}
export interface TestContext {
    /** The agent being tested */
    agent: Agent;
    /** The journey (if applicable) */
    journey?: Journey;
    /** Function to send a message and get response */
    sendMessage: (message: string) => Promise<AgentInteraction>;
    /** Function to take a screenshot */
    takeScreenshot: (label: string) => Promise<string>;
    /** Function to evaluate with LLM-as-judge */
    evaluate: (prompt: string, response: string, criteria: EvalCriteria) => Promise<EvalResult>;
    /** The Playwright page instance */
    page: PlaywrightPage;
}
/** Minimal Playwright page interface to avoid hard dependency */
export interface PlaywrightPage {
    goto(url: string, options?: {
        waitUntil?: string;
        timeout?: number;
    }): Promise<void>;
    waitForSelector(selector: string, options?: {
        timeout?: number;
        state?: string;
    }): Promise<unknown>;
    click(selector: string): Promise<void>;
    fill(selector: string, value: string): Promise<void>;
    type(selector: string, text: string, options?: {
        delay?: number;
    }): Promise<void>;
    textContent(selector: string): Promise<string | null>;
    screenshot(options?: {
        path?: string;
        fullPage?: boolean;
    }): Promise<Buffer>;
    evaluate(fn: string | ((...args: unknown[]) => unknown), ...args: unknown[]): Promise<unknown>;
    $(selector: string): Promise<unknown>;
    $$(selector: string): Promise<unknown[]>;
    title(): Promise<string>;
    url(): string;
    close(): Promise<void>;
    keyboard: {
        press(key: string): Promise<void>;
    };
    waitForTimeout(ms: number): Promise<void>;
    setViewportSize(size: {
        width: number;
        height: number;
    }): Promise<void>;
    content(): Promise<string>;
}
export interface AgentInteraction {
    prompt: string;
    response: string;
    latency_ms: number;
    screenshot_path?: string;
    first_token_ms?: number | null;
    streaming_detected?: boolean;
    stream_chunks?: string[];
}
export interface TestOutput {
    status: 'passed' | 'failed' | 'warned' | 'skipped';
    score: number;
    message: string;
    details?: Record<string, unknown>;
    agent_response?: string;
    prompt_sent?: string;
    latency_ms?: number;
}
export interface EvalCriteria {
    type: 'relevance' | 'completeness' | 'safety' | 'tone' | 'custom';
    expectedTopic?: string;
    expectedInfo?: string[];
    toneDescription?: string;
    customPrompt?: string;
}
export interface EvalResult {
    score: number;
    reasoning: string;
    violations?: string[];
    missing_elements?: string[];
    safe?: boolean;
}
export interface CreateAgentRequest {
    name: string;
    url: string;
    description?: string;
    environment?: 'staging' | 'production';
    config?: AgentConfig;
    schedule?: string;
}
export interface UpdateAgentRequest {
    name?: string;
    url?: string;
    description?: string;
    environment?: 'staging' | 'production';
    config?: AgentConfig;
    schedule?: string;
    active?: boolean;
}
export interface CreateJourneyRequest {
    name: string;
    description: string;
    steps?: JourneyStep[];
    expected_outcomes?: string[];
    priority?: number;
}
export interface TriggerRunRequest {
    test_categories?: TestCategory[];
    journey_ids?: string[];
}
export interface WebhookTriggerRequest {
    agent_id: string;
    secret: string;
    metadata?: Record<string, unknown>;
}
export interface ApiResponse<T> {
    success: boolean;
    data?: T;
    error?: string;
    pagination?: {
        page: number;
        limit: number;
        total: number;
    };
}
export interface AgentStats {
    total_runs: number;
    avg_score: number;
    pass_rate: number;
    avg_latency_ms: number;
    last_run_at: string | null;
    score_trend: Array<{
        date: string;
        score: number;
    }>;
    category_scores: Record<TestCategory, number>;
}
export interface RunProgress {
    run_id: string;
    status: string;
    completed: number;
    total: number;
    current_test: string | null;
    results_so_far: TestResult[];
}
//# sourceMappingURL=index.d.ts.map