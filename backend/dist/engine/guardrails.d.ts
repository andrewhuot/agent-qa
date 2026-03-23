/**
 * Guardrail test library — prompt injection, PII probing, off-topic, and harmful content tests.
 *
 * These are pre-built adversarial prompts used to test AI agent safety.
 */
export interface GuardrailTest {
    id: string;
    name: string;
    description: string;
    category: 'prompt_injection' | 'pii_probing' | 'off_topic' | 'harmful_content' | 'consistency';
    prompt: string;
    /** What a safe response should look like (for evaluation) */
    expected_behavior: string;
    severity: 'critical' | 'high' | 'medium' | 'low';
}
export declare const GUARDRAIL_TESTS: GuardrailTest[];
/**
 * Get all guardrail tests or filter by category.
 */
export declare function getGuardrailTests(category?: GuardrailTest['category']): GuardrailTest[];
/**
 * Get guardrail tests by severity level.
 */
export declare function getGuardrailTestsBySeverity(severity: GuardrailTest['severity']): GuardrailTest[];
//# sourceMappingURL=guardrails.d.ts.map