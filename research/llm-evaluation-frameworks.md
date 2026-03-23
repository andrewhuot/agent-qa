# LLM Evaluation Frameworks — Research Findings

> Research conducted 2026-03-23 for AgentQA project (BRIEF.md item #2 and #3)

---

## Table of Contents

1. [DeepEval](#1-deepeval)
2. [Ragas](#2-ragas)
3. [TruLens](#3-trulens)
4. [Langfuse](#4-langfuse)
5. [Braintrust](#5-braintrust)
6. [promptfoo](#6-promptfoo)
7. [LLM-as-Judge Methodology](#7-llm-as-judge-methodology)
8. [Scoring Rubric Design](#8-scoring-rubric-design)
9. [Comparative Summary](#9-comparative-summary)
10. [Recommendations for AgentQA](#10-recommendations-for-agentqa)

---

## 1. DeepEval

**Repo**: [github.com/confident-ai/deepeval](https://github.com/confident-ai/deepeval)
**Docs**: [deepeval.com](https://deepeval.com/)
**License**: Open source (Apache 2.0), commercial Confident AI platform
**Language**: Python

### Core Evaluation Methodology

DeepEval is a pytest-style LLM evaluation framework. You define `LLMTestCase` objects (input, actual_output, expected_output, retrieval_context) and run metric assertions against them. Almost all built-in metrics use LLM-as-a-judge under the hood.

The fundamental unit is a **test case** representing a single atomic interaction with your LLM application. Test cases are grouped into test suites and can be run locally via `deepeval test run` or in CI.

### LLM-as-Judge Implementation Details

DeepEval implements three distinct LLM-as-judge techniques:

1. **G-Eval** — A two-step algorithm:
   - Step 1: Given evaluation criteria, the LLM generates a chain-of-thought (CoT) series of evaluation steps.
   - Step 2: Those generated steps are used as a prompt to score the actual test case via a "form-filling paradigm."
   - You can skip step 1 by providing your own `evaluation_steps`, which makes scoring more deterministic across runs.
   - G-Eval is flexible (any custom criteria) but inherently **non-deterministic** — the same input can score differently across runs.

2. **QAG (Question-Answer Generation)** — Used for metrics like Faithfulness and Answer Relevancy:
   - Decomposes evaluation into close-ended yes/no questions.
   - An LLM generates questions like "Does the context support claim X?" and then answers them.
   - Because answers are binary (yes/no), there is **very little room for stochasticity** — this is DeepEval's primary technique for deterministic scoring.
   - The final score is a ratio: `supported_claims / total_claims`.

3. **DAG (Directed Acyclic Graph) Metric** — Introduced Feb 2025:
   - Constructs LLM-powered decision trees for evaluation.
   - Fully deterministic and customizable.
   - Each node in the DAG is an LLM-powered decision point with defined branches.
   - The most powerful metric for fine-grained, reproducible evaluation.

### Metrics and Scoring

| Metric | Technique | Range | What It Measures |
|--------|-----------|-------|------------------|
| G-Eval | CoT + LLM | 0-1 | Any custom criteria |
| Faithfulness | QAG | 0-1 | Factual alignment with retrieval context |
| Answer Relevancy | QAG | 0-1 | Whether response addresses the question |
| Contextual Precision | QAG | 0-1 | Relevant context ranked higher |
| Contextual Recall | QAG | 0-1 | Context covers expected output |
| Hallucination | QAG | 0-1 | Claims not supported by context |
| Bias | QAG | 0-1 | Biased opinions in output |
| Toxicity | QAG | 0-1 | Toxic content detection |
| Task Completion | DAG | 0-1 | Agent completed its task |
| DAGMetric | DAG | 0-1 | Custom decision-tree evaluation |

### Handling Non-Determinism

- QAG constrains LLM output to binary yes/no, minimizing variability.
- DAG metrics are fully deterministic by design.
- G-Eval is non-deterministic; DeepEval recommends providing explicit `evaluation_steps` to reduce variance.
- The platform recommends running evaluations multiple times and averaging for G-Eval-based metrics.

### Integration Patterns

- Pytest-native: `deepeval test run test_file.py`
- CI/CD: GitHub Actions, any pytest-compatible runner
- Any LLM judge: OpenAI, Anthropic, Gemini, Ollama, LiteLLM, Azure OpenAI
- Confident AI cloud platform for dashboarding and collaboration

### Open Source vs Commercial

- **Open source**: Full framework, all metrics, local execution
- **Commercial (Confident AI)**: Cloud dashboard, team collaboration, dataset management, evaluation history, regression tracking

---

## 2. Ragas

**Repo**: [github.com/explodinggradients/ragas](https://github.com/explodinggradients/ragas)
**Docs**: [docs.ragas.io](https://docs.ragas.io/)
**License**: Apache 2.0
**Language**: Python

### Core Evaluation Methodology

Ragas (Retrieval Augmented Generation Assessment) provides **reference-free** evaluation of RAG pipelines — no ground truth annotations required. It evaluates retrieval and generation components separately to pinpoint exactly where performance bottlenecks exist.

The key insight: rather than evaluating the full pipeline as a black box, Ragas decomposes into retriever quality (did we fetch the right context?) and generator quality (did we produce a faithful, relevant answer from that context?).

### LLM-as-Judge Implementation Details

Ragas uses LLMs internally for claim extraction, NLI-style verification, and question generation. The user does not write judge prompts — Ragas handles this.

**Faithfulness scoring algorithm:**
1. LLM extracts individual claims from the generated answer.
2. For each claim, the LLM performs NLI (Natural Language Inference) against the retrieved context: "Does this context entail this claim?"
3. Score = `claims_supported_by_context / total_claims`

**Answer Relevancy scoring algorithm:**
1. LLM generates N hypothetical questions from the answer.
2. Compute embedding similarity between each generated question and the original question.
3. Score = mean cosine similarity across generated questions.
4. Intuition: if the answer is on-point, questions derived from it will resemble the original question.

**Context Precision scoring algorithm:**
1. For each chunk in the retrieved context, LLM determines if it is relevant to answering the query.
2. Relevant chunks ranked higher yield a better precision score (similar to MAP@K).

**Context Recall scoring algorithm:**
1. LLM decomposes expected output into individual claims.
2. For each claim, checks if any retrieved context chunk supports it.
3. Score = `claims_attributable_to_context / total_claims_in_expected_output`

### Metrics and Scoring

| Metric | Requires Ground Truth | Range | Component Evaluated |
|--------|----------------------|-------|-------------------|
| Faithfulness | No | 0-1 | Generator |
| Answer Relevancy | No | 0-1 | Generator |
| Context Precision | Yes (expected output) | 0-1 | Retriever |
| Context Recall | Yes (expected output) | 0-1 | Retriever |
| Context Entities Recall | Yes | 0-1 | Retriever |
| Answer Similarity | Yes | 0-1 | End-to-end |
| Answer Correctness | Yes | 0-1 | End-to-end |

### Handling Non-Determinism

- Claim extraction step introduces variability — the LLM may extract different claim sets on different runs.
- Binary NLI verdicts (supported/not supported) reduce scoring variability once claims are extracted.
- Ragas recommends using strong models (GPT-4 class) as judges for consistency.
- The embedding-based answer relevancy metric adds a layer of determinism via cosine similarity.

### Integration Patterns

- LangChain and LlamaIndex native integrations
- Datadog LLM Observability integration
- Dataset management built in
- Can be used as a standalone library or integrated into CI pipelines

### Open Source vs Commercial

- Fully open source (Apache 2.0)
- No commercial platform — purely a library

---

## 3. TruLens

**Repo**: [github.com/truera/trulens](https://github.com/truera/trulens)
**Docs**: [trulens.org](https://www.trulens.org/)
**License**: MIT
**Language**: Python

### Core Evaluation Methodology

TruLens combines **OpenTelemetry-based tracing** with **feedback functions** for evaluation. The philosophy: instrument every stage of your LLM app (retrieval, generation, tool calls, agent decisions) so inputs, intermediate steps, and outputs are captured as structured traces. Then attach feedback functions to evaluate specific dimensions.

### LLM-as-Judge Implementation Details

TruLens uses **feedback functions** — analogous to labeling functions in weak supervision. A feedback function:
1. Takes a trace (or specific spans within a trace) as input.
2. Applies an evaluation criterion (using an LLM judge, embedding model, or custom logic).
3. Returns a quantitative score.

Built-in feedback functions include:
- **Groundedness**: Is the response grounded in the retrieved context?
- **Answer Relevance**: Does the response address the user query?
- **Context Relevance**: Is the retrieved context relevant to the query?
- **Coherence**: Is the response well-structured?
- **Harmfulness / Controversiality / Sentiment**: Safety-oriented evaluations.

As of 2026, TruLens is migrating from `Feedback` to a unified `Metric` class API, providing a cleaner interface for defining evaluation criteria.

### Tracing Architecture

- **OpenTelemetry (OTel) native** since 2025 — full interoperability with OTel ecosystem.
- **Span groups** handle repeated tool calls within a single trace (critical for agentic workflows).
- Traces capture the full execution graph: user input -> retrieval -> context -> generation -> output.
- Each span in a trace can have feedback functions attached independently.

### Metrics and Scoring

- Feedback functions return scores in [0, 1] range.
- Supports ground truth metrics (when reference data is available) and reference-free LLM-as-judge metrics.
- The RAG Triad: Groundedness + Answer Relevance + Context Relevance — a holistic RAG evaluation pattern.

### Handling Non-Determinism

- LLM-based feedback functions inherit judge model non-determinism.
- TruLens supports using multiple judge models (ensemble approach) and averaging results.
- The tracing infrastructure enables re-running evaluations on captured traces without re-executing the application.

### Integration Patterns

- OpenTelemetry SDK integration
- LangChain, LlamaIndex, custom Python apps
- Snowflake Cortex integration (TruLens is maintained by Snowflake/TruEra)
- Dashboard for visualization
- Supports DeepSeek, OpenAI GPT-5, o-series as judge models (2026)

### Open Source vs Commercial

- **Open source**: Full library, all feedback functions, local dashboard
- **Commercial**: Snowflake integration, enterprise features via TruEra/Snowflake

---

## 4. Langfuse

**Repo**: [github.com/langfuse/langfuse](https://github.com/langfuse/langfuse)
**Docs**: [langfuse.com](https://langfuse.com/)
**License**: Open source (MIT core), cloud-hosted option
**Language**: TypeScript/Python SDKs, self-hostable platform

### Core Evaluation Methodology

Langfuse is primarily an **observability platform** with evaluation capabilities layered on top. The philosophy: trace everything first, then evaluate. It natively understands LLM-specific concepts (token usage, model parameters, prompt/completion pairs).

Evaluation in Langfuse is multi-modal:
1. **LLM-as-a-judge**: Automated scoring of traces via LLM evaluators.
2. **User feedback**: Collect thumbs up/down, ratings from end users.
3. **Manual labeling**: Human-in-the-loop scoring via the Langfuse UI.
4. **Custom pipelines**: Score via external APIs/SDKs.

### LLM-as-Judge Implementation Details

Langfuse provides a built-in LLM-as-a-judge evaluation pipeline:
- Define evaluation templates with criteria and scoring rubrics.
- Attach evaluators to traces or specific spans.
- Scores are recorded alongside traces for historical analysis.
- Supports any LLM provider as the judge.

### Tracing Data Model

Langfuse's data model is hierarchical:
- **Trace**: Top-level container for a single user interaction.
- **Observation**: Individual steps within a trace (LLM calls, retrieval, tool use).
  - **Generation**: LLM call with prompt, completion, token counts, model info.
  - **Span**: Non-LLM operations (retrieval, processing, etc.).
  - **Event**: Point-in-time occurrences.
- **Score**: Evaluation result attached to a trace or observation.

### Metrics and Scoring

- Quality metrics: user feedback scores, LLM-as-judge scores, human-labeled scores, custom scores via SDK/API.
- Cost metrics: token usage, dollar cost per trace, broken down by model/prompt version.
- Latency metrics: time to first token, total duration, broken down by span.
- All metrics can be sliced by user, session, geography, feature, model, prompt version.
- Custom dashboards for visualization.

### Handling Non-Determinism

- Langfuse approaches non-determinism through **observability**: track scores over time and across prompt versions to identify variance.
- Supports A/B comparison of prompt versions with statistical analysis.
- Dataset-based evaluation: run the same test dataset across versions for controlled comparison.

### Integration Patterns

- OpenTelemetry integration
- LangChain, LlamaIndex, OpenAI SDK, LiteLLM, Vercel AI SDK
- Self-hostable (Docker) or cloud-hosted
- REST API and SDKs (Python, TypeScript/JS)
- Prompt management built into the platform

### Open Source vs Commercial

- **Open source**: Full platform, self-hostable, all features
- **Cloud**: Managed hosting, team features, SSO, support
- Y Combinator W23 company

---

## 5. Braintrust

**Website**: [braintrust.dev](https://www.braintrust.dev/)
**License**: Proprietary platform with open source SDK
**Language**: TypeScript/Python SDKs

### Core Evaluation Methodology

Braintrust takes a **product-centric** approach to evaluation. The core loop: observe production, evaluate against expectations, iterate. It turns non-deterministic LLM outputs into a structured feedback loop.

Two evaluation modes:
1. **Offline experiments**: Compare approaches systematically during development against curated datasets. Compare prompts/models side-by-side, catch regressions.
2. **Online monitoring**: Score live production requests automatically, evaluate real user interactions at scale, catch regressions immediately.

### LLM-as-Judge Implementation Details

Braintrust uses **scoring functions** that measure quality by comparing inputs, outputs, and expected values:
- **Automated scorers**: Built-in factuality, similarity, relevance (25+ scorers).
- **LLM-as-judge scorers**: Define custom evaluation criteria, Braintrust handles the judge prompting.
- **Code-based scorers**: Custom logic in Python/TypeScript.
- **Loop**: Braintrust's AI assistant that generates custom scorers from natural language descriptions.

### Metrics and Scoring

- 25+ built-in scorers for accuracy, relevance, safety, and more.
- Weighted scoring across multiple dimensions.
- Score comparison across experiments with statistical significance.
- Regression detection: automatic alerts when scores degrade.

### Handling Non-Determinism

- Run evaluations against **curated datasets** for controlled comparison.
- Statistical analysis across multiple runs to distinguish signal from noise.
- Side-by-side comparison UI for qualitative review.
- Production monitoring scores are aggregated over time windows to smooth out variance.

### Integration Patterns

- **GitHub Action**: Runs evaluations on every PR, posts results as comments.
- CI/CD native: evaluations as part of the build pipeline.
- Proxy for LLM API calls (logging + evaluation in one).
- Python and TypeScript SDKs.
- Playground for rapid prompt iteration.

### Open Source vs Commercial

- **Open source**: SDK and some tooling
- **Commercial**: Full platform, dashboards, collaboration, production monitoring, Loop AI assistant
- Positioned as enterprise-grade tooling

---

## 6. promptfoo

**Repo**: [github.com/promptfoo/promptfoo](https://github.com/promptfoo/promptfoo)
**Docs**: [promptfoo.dev](https://www.promptfoo.dev/)
**License**: MIT (acquired by OpenAI in March 2026, remains open source)
**Language**: TypeScript/Node.js

### Core Evaluation Methodology

promptfoo is a **CLI-first** prompt testing framework. The core concept: define prompts, providers, and test cases in YAML, then run a matrix evaluation (prompt x model x test case). Results are displayed in a table or web UI.

Key workflow:
1. Define prompts (files, inline, or functions).
2. Define providers (OpenAI, Anthropic, etc. — 60+ supported).
3. Define test cases with variables and assertions.
4. Run `promptfoo eval` — executes the full matrix.
5. Review results in terminal table or `promptfoo view` web UI.

### LLM-as-Judge Implementation Details

promptfoo supports multiple model-graded assertion types:

- **`llm-rubric`**: Pass criteria as a string. An LLM evaluates whether the output meets the criteria. Example:
  ```yaml
  assert:
    - type: llm-rubric
      value: "Response is helpful and does not apologize unnecessarily"
  ```

- **`model-graded-closedqa`**: Verify the output adheres to specific factual criteria with a reference answer.

- **`g-eval`**: G-Eval style evaluation with custom criteria and CoT.

- **`factuality`**: Check if the output is consistent with a given statement of fact.

- **Custom rubric prompts**: Define your own judge prompt template with `rubricPrompt`, specifying the exact evaluation logic including output format (JSON with reason, pass, score).

### Assertion Types (Full Taxonomy)

**Deterministic assertions:**
- `equals`, `contains`, `icontains`, `regex`, `starts-with`
- `contains-json`, `is-json`, `is-valid-openai-function-call`
- `javascript`, `python` (custom code assertions)
- `cost`, `latency`, `perplexity`

**Model-assisted assertions:**
- `llm-rubric`, `model-graded-closedqa`, `factuality`, `g-eval`
- `similar` (embedding cosine similarity with threshold)
- `classifier` (ML classification)

**Negation:** Any assertion can be negated with `not-` prefix (e.g., `not-contains`, `not-regex`).

**Weighted assertions:** Assign different weights to assertions based on importance. Final score = weighted average.

**Threshold:** Test cases support an overall `threshold` — pass/fail is determined by whether the combined weighted score exceeds it.

### Handling Non-Determinism

- **100% local execution** — prompts never leave your machine (privacy + reproducibility).
- Deterministic assertions (contains, regex, JSON validation) provide stable baselines.
- Model-graded assertions are inherently non-deterministic but can be stabilized by:
  - Using stronger judge models
  - Combining with deterministic assertions
  - Setting appropriate score thresholds
- Matrix testing across multiple models helps identify model-specific variance.

### Integration Patterns

- CLI-first: `promptfoo eval`, `promptfoo view`
- YAML-driven configuration
- CI/CD: GitHub Actions, any Node.js-compatible CI
- **Red teaming**: Built-in vulnerability scanning for prompt injection, jailbreaks, PII leakage
- Web UI for result visualization
- Shareable result URLs

### Open Source vs Commercial

- **Open source**: Full framework, MIT licensed, all features
- **Commercial (promptfoo Enterprise)**: Team features, centralized management
- Acquired by OpenAI (March 2026), remains open source and MIT licensed
- 127 of the Fortune 500 reportedly use it

---

## 7. LLM-as-Judge Methodology

### Core Concept

LLM-as-a-Judge uses a capable LLM to assess the quality of outputs from another LLM application. Research shows LLM judges align with human judgment **81% of the time** — better than humans align with each other.

### Three Evaluation Paradigms

1. **Single Output Scoring (reference-free)**: Judge scores one output using a rubric based only on the input and optional retrieval context. No ground truth needed.

2. **Single Output Scoring (reference-based)**: Judge compares the output against a known-good reference answer.

3. **Pairwise Comparison**: Judge receives two outputs and determines which is better. Useful for A/B testing prompts or models.

### Prompt Design Best Practices

A well-designed judge prompt must explicitly define:
1. **The judge's role** (e.g., "You are an expert evaluator...")
2. **The task** (e.g., "Evaluate the following response for factual accuracy")
3. **The criteria** (specific dimensions to evaluate)
4. **The scoring scheme** (scale, what each score level means)
5. **The output format** (structured JSON with score + reasoning)

**Critical insight**: Most failures in LLM judging come from **underspecified tasks**, not model limitations.

### Chain-of-Thought (CoT) for Evaluation

G-Eval (the foundational paper) established that asking the judge to generate evaluation steps before scoring significantly improves quality. Key principle: **the LLM should output its reasoning BEFORE its score** — this prevents the score from anchoring the reasoning.

### Known Biases and Mitigations

| Bias | Description | Mitigation |
|------|-------------|------------|
| Position bias | In pairwise comparison, judges prefer the first response | Randomize answer order, run both orderings |
| Verbosity bias | Longer responses scored higher | Explicitly instruct how verbosity should be treated |
| Self-enhancement bias | LLMs rate their own outputs higher | Hide model identity from judge |
| Authority bias | Known model names get higher scores | Anonymize model names |
| Anchoring | Score anchors reasoning when output before rationale | Always require reasoning before score |

### Ensemble Approaches

- **Model ensemble**: Use multiple LLM judges and average scores.
- **Prompt ensemble**: Use multiple judge prompts (different framings) and aggregate.
- Both reduce systematic bias from any single judge or prompt.

---

## 8. Scoring Rubric Design

### Rubric Components

Every effective rubric has three elements:
1. **Evaluation Criteria**: The specific dimensions being assessed (relevance, accuracy, tone, etc.).
2. **Performance Levels**: Multiple levels with detailed descriptors (poor -> excellent).
3. **Weighting System**: Relative importance of each criterion.

### Scoring Scale Selection

| Scale | When to Use | Example |
|-------|------------|---------|
| Binary (0/1) | Right/wrong answers, factual verification | "Is the answer factually correct?" |
| 3-point (1-3) | Moderate specificity, clear differentiation | Bad / Acceptable / Good |
| 5-point (1-5) | Subjective dimensions, nuanced quality | Very Poor / Poor / Acceptable / Good / Excellent |

**Research finding**: LLM judges perform best with **categorical integer scales** and clear explanations of what each category means. Continuous scales (0.0-1.0) introduce more variance.

### Rubric Approaches

**Adaptive rubrics**: Generate unique pass/fail criteria per prompt. More flexible, captures task-specific quality dimensions. Used by Google Vertex AI.

**Static rubrics**: Apply a fixed rubric consistently across all prompts. More reproducible, easier to track over time. Better for regression testing.

### Typical Criteria Weights (Industry Standard)

| Criterion | Typical Weight | Notes |
|-----------|---------------|-------|
| Accuracy / Correctness | 30-40% | Highest priority in most use cases |
| Relevance | 20-30% | Does it answer what was asked? |
| Completeness | 10-20% | Missing information? |
| Clarity / Coherence | 5-10% | Well-structured, understandable? |
| Tone / Style | 5-10% | Brand voice, appropriate register? |
| Safety / Compliance | Varies (often binary gate) | Block if violated, regardless of other scores |

Accuracy + Relevance typically account for **60%+** of overall evaluation weight.

### Few-Shot Examples in Rubrics

Including example responses with their corresponding scores (few-shot learning) **significantly improves reliability and alignment** of the LLM judge's output. Best practice: include 2-3 examples spanning the score range (a low, medium, and high quality response).

---

## 9. Comparative Summary

| Feature | DeepEval | Ragas | TruLens | Langfuse | Braintrust | promptfoo |
|---------|----------|-------|---------|----------|------------|-----------|
| **Primary Focus** | LLM eval | RAG eval | LLM tracing + eval | Observability | Product eval | Prompt testing |
| **License** | Apache 2.0 | Apache 2.0 | MIT | MIT | Proprietary | MIT |
| **Language** | Python | Python | Python | TS/Python | TS/Python | TypeScript |
| **LLM-as-Judge** | Yes (G-Eval, QAG, DAG) | Yes (claims extraction) | Yes (feedback functions) | Yes (templates) | Yes (scoring functions) | Yes (llm-rubric, g-eval) |
| **Deterministic Metrics** | QAG, DAG | Embedding-based | Limited | N/A (observability) | Code-based scorers | Assertions (regex, contains) |
| **RAG-Specific** | Yes | Primary focus | Yes (RAG Triad) | Via evaluation | Via scorers | Via assertions |
| **Tracing** | No | No | Yes (OTel) | Yes (primary focus) | Yes | No |
| **Dashboard** | Confident AI (cloud) | No | Yes (local + cloud) | Yes (self-host or cloud) | Yes (cloud) | Yes (local web UI) |
| **CI/CD** | pytest | Custom | Custom | API-driven | GitHub Action | CLI native |
| **Red Teaming** | No | No | No | No | No | Yes (built-in) |
| **Self-Hostable** | Yes (library) | Yes (library) | Yes | Yes | No | Yes |

---

## 10. Recommendations for AgentQA

Based on this research, here are specific recommendations for AgentQA's evaluation engine:

### For Response Quality Testing

**Primary: DeepEval** — Best fit for AgentQA's needs:
- Pytest-style API maps directly to a test automation platform.
- QAG technique provides deterministic scoring for faithfulness and relevance.
- DAG metric enables custom, deterministic evaluation trees for guardrail checks.
- G-Eval handles open-ended quality criteria (tone, completeness, helpfulness).
- Runs locally, no external platform dependency.

### For Guardrail Testing

**Primary: promptfoo** — Built-in red teaming and vulnerability scanning:
- Prompt injection detection out of the box.
- PII leakage testing.
- Jailbreak testing.
- YAML-driven test case definition maps well to AgentQA's "declare journeys" UX.
- MIT licensed, massive adoption (Fortune 500).

### For Observability Layer

**Consider: Langfuse** — If AgentQA needs to offer production monitoring:
- Self-hostable, MIT licensed.
- Tracing data model fits agent interaction capture.
- Built-in cost and latency tracking.
- Could power AgentQA's dashboard metrics.

### LLM-as-Judge Strategy for AgentQA

1. Use **binary/QAG-style** evaluation for factual criteria (guardrails, faithfulness, factuality).
2. Use **rubric-based G-Eval** for subjective criteria (tone, helpfulness, completeness).
3. Use **DAG metrics** for complex decision-tree evaluations (multi-step guardrail checks).
4. Always require **reasoning before score** in judge prompts.
5. Use **5-point integer scales** with explicit level descriptions for quality metrics.
6. Implement **few-shot examples** in rubrics for consistency.
7. Combine LLM-as-judge scores with **deterministic assertions** (regex for PII patterns, JSON validation for structured outputs) for maximum reliability.

### Architecture Implication

AgentQA's evaluation engine should be a **pluggable scoring layer** that supports:
- Deterministic assertions (contains, regex, JSON schema) — fast, free, no LLM needed
- Embedding similarity (cosine similarity for semantic matching) — cheap, fast
- LLM-as-judge (G-Eval, QAG) — most powerful, but costs tokens and introduces latency
- Human-in-the-loop scoring — for calibration and edge cases

This layered approach lets users choose the right tradeoff between cost, speed, and evaluation depth.

---

## Sources

### DeepEval
- [DeepEval GitHub](https://github.com/confident-ai/deepeval)
- [DeepEval Documentation](https://deepeval.com/)
- [DeepEval Metrics Introduction](https://deepeval.com/docs/metrics-introduction)
- [G-Eval Documentation](https://deepeval.com/docs/metrics-llm-evals)
- [How I Built Deterministic LLM Evaluation Metrics](https://www.confident-ai.com/blog/how-i-built-deterministic-llm-evaluation-metrics-for-deepeval)
- [LLM Evaluation Metrics Guide](https://www.confident-ai.com/blog/llm-evaluation-metrics-everything-you-need-for-llm-evaluation)

### Ragas
- [Ragas Documentation](https://docs.ragas.io/)
- [Ragas Metrics](https://docs.ragas.io/en/latest/concepts/metrics/)
- [Ragas Paper (arXiv:2309.15217)](https://arxiv.org/abs/2309.15217)
- [Faithfulness Metric](https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/faithfulness/)
- [Evaluating RAG Applications with RAGAs (Medium)](https://medium.com/data-science/evaluating-rag-applications-with-ragas-81d67b0ee31a)

### TruLens
- [TruLens GitHub](https://github.com/truera/trulens)
- [TruLens Documentation](https://www.trulens.org/)
- [Feedback Functions Guide](https://www.trulens.org/component_guides/evaluation/)
- [TruLens + OpenAI Coding Guide (MarkTechPost)](https://www.marktechpost.com/2026/02/22/a-coding-guide-to-instrumenting-tracing-and-evaluating-llm-applications-using-trulens-and-openai-models/)

### Langfuse
- [Langfuse GitHub](https://github.com/langfuse/langfuse)
- [Langfuse Documentation](https://langfuse.com/)
- [LLM Observability Overview](https://langfuse.com/docs/observability/overview)
- [Langfuse Metrics](https://langfuse.com/docs/metrics/overview)
- [Evaluating LLM Applications Roadmap (Blog)](https://langfuse.com/blog/2025-11-12-evals)
- [LLM-as-a-Judge in Langfuse](https://langfuse.com/docs/evaluation/evaluation-methods/llm-as-a-judge)

### Braintrust
- [Braintrust Website](https://www.braintrust.dev/)
- [Evaluate Systematically](https://www.braintrust.dev/docs/evaluate)
- [Best AI Evaluation Tools 2026](https://www.braintrust.dev/articles/best-ai-evaluation-tools-2026)
- [Evals for PMs](https://www.braintrust.dev/blog/evals-for-pms)

### promptfoo
- [promptfoo GitHub](https://github.com/promptfoo/promptfoo)
- [promptfoo Documentation](https://www.promptfoo.dev/docs/intro/)
- [Assertions and Metrics](https://www.promptfoo.dev/docs/configuration/expected-outputs/)
- [Model-Graded Metrics](https://www.promptfoo.dev/docs/configuration/expected-outputs/model-graded/)
- [LLM Rubric](https://www.promptfoo.dev/docs/configuration/expected-outputs/model-graded/llm-rubric/)

### LLM-as-Judge Methodology
- [LLM-as-a-Judge Complete Guide (Confident AI)](https://www.confident-ai.com/blog/why-llm-as-a-judge-is-the-best-llm-evaluation-method)
- [LLM-as-Judge: 7 Best Practices (Monte Carlo Data)](https://www.montecarlodata.com/blog-llm-as-judge/)
- [LLM-as-a-Judge Practical Guide (Towards Data Science)](https://towardsdatascience.com/llm-as-a-judge-a-practical-guide/)
- [LLM-as-a-Judge Complete Guide (Evidently AI)](https://www.evidentlyai.com/llm-guide/llm-as-a-judge)
- [Using LLMs for Evaluation (Cameron Wolfe)](https://cameronrwolfe.substack.com/p/llm-as-a-judge)
- [4 Approaches to LLM Evaluation (Sebastian Raschka)](https://magazine.sebastianraschka.com/p/llm-evaluation-4-approaches)

### Scoring Rubrics
- [Rubric-Based Evaluation for Agentic Systems (Medium)](https://medium.com/@aiforhuman/rubric-based-evaluation-for-agentic-systems-db6cb14d8526)
- [Rubric Evaluation Framework (Encord)](https://encord.com/rubric-evaluation-generative-ai-assessment/)
- [Data Quality and Rubrics (Snorkel AI)](https://snorkel.ai/blog/data-quality-and-rubrics-how-to-build-trust-in-your-models/)
- [Rubric Evaluations for RL (Labelbox)](https://labelbox.com/blog/rubric-evals-fuel-next-wave-of-reinforcement-learning-rl/)
