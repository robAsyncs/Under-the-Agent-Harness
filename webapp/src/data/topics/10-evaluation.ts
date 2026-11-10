import { EvaluationArticle } from '../../content/evaluation/Article'
import type { Topic } from '../../types'

export const evaluation: Topic = {
  id: 'evaluation',
  number: 10,
  title: 'Evaluation and Reliability',
  group: 'production',
  summary: 'Know whether your agent actually works, and make it better.',
  sections: [],
  article: EvaluationArticle,
  sources: [
    { title: 'Jimenez et al., "SWE-bench: Can Language Models Resolve Real-World GitHub Issues?" (2023)', url: 'https://arxiv.org/abs/2310.06770' },
    { title: 'OpenAI, "Introducing SWE-bench Verified" (2024)', url: 'https://openai.com/index/introducing-swe-bench-verified/' },
    { title: 'Yao et al., "τ-bench: A Benchmark for Tool-Agent-User Interaction in Real-World Domains" (2024)', url: 'https://arxiv.org/abs/2406.12045' },
    { title: 'Zheng et al., "Judging LLM-as-a-Judge with MT-Bench and Chatbot Arena" (2023)', url: 'https://arxiv.org/abs/2306.05685' },
    { title: 'Shankar et al., "Who Validates the Validators? Aligning LLM-Assisted Evaluation of LLM Outputs with Human Preferences" (2024)', url: 'https://arxiv.org/abs/2404.12272' },
    { title: 'Evan Miller, "Adding Error Bars to Evals: A Statistical Approach to Language Model Evaluations" (2024)', url: 'https://arxiv.org/abs/2411.00640' },
    { title: 'Hamel Husain, "Your AI Product Needs Evals" (2024)', url: 'https://hamel.dev/blog/posts/evals/' },
    { title: 'Anthropic, "How we built our multi-agent research system" (2025)', url: 'https://www.anthropic.com/engineering/multi-agent-research-system' },
    { title: 'LangSmith', url: 'https://www.langchain.com/langsmith' },
    { title: 'Langfuse documentation', url: 'https://langfuse.com/docs' },
    { title: 'Braintrust documentation', url: 'https://www.braintrust.dev/docs' },
    { title: 'OpenTelemetry, semantic conventions for generative AI', url: 'https://opentelemetry.io/docs/specs/semconv/gen-ai/' },
    { title: 'Anthropic, "Prompt caching"', url: 'https://platform.claude.com/docs/en/build-with-claude/prompt-caching' },
    { title: 'Anthropic Python SDK', url: 'https://github.com/anthropics/anthropic-sdk-python' },
  ],
  project: 'Write a 20-case evaluation suite for one of your earlier agents, measure it, make three improvements, and measure again.',
}
