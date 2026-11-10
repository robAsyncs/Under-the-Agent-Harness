import { SafetyArticle } from '../../content/safety/Article'
import type { Topic } from '../../types'

export const safety: Topic = {
  id: 'safety',
  number: 11,
  title: 'Safety and Security',
  group: 'production',
  summary: 'Build agents that don\'t cause harm or get exploited.',
  sections: [],
  article: SafetyArticle,
  sources: [
    { title: 'Simon Willison, "Prompt injection attacks against GPT-3" (2022)', url: 'https://simonwillison.net/2022/Sep/12/prompt-injection/' },
    { title: 'Perez and Ribeiro, "Ignore Previous Prompt: Attack Techniques For Language Models" (2022)', url: 'https://arxiv.org/abs/2211.09527' },
    { title: 'Greshake et al., "Not what you\'ve signed up for: Compromising Real-World LLM-Integrated Applications with Indirect Prompt Injection" (2023)', url: 'https://arxiv.org/abs/2302.12173' },
    { title: 'Wallace et al., "The Instruction Hierarchy: Training LLMs to Prioritize Privileged Instructions" (2024)', url: 'https://arxiv.org/abs/2404.13208' },
    { title: 'Debenedetti et al., "AgentDojo: A Dynamic Environment to Evaluate Prompt Injection Attacks and Defenses for LLM Agents" (2024)', url: 'https://arxiv.org/abs/2406.13352' },
    { title: 'Hines et al., "Defending Against Indirect Prompt Injection Attacks With Spotlighting" (2024)', url: 'https://arxiv.org/abs/2403.14720' },
    { title: 'Simon Willison, "The Dual LLM pattern for building AI assistants that can resist prompt injection" (2023)', url: 'https://simonwillison.net/2023/Apr/25/dual-llm-pattern/' },
    { title: 'Simon Willison, "The lethal trifecta for AI agents" (2025)', url: 'https://simonwillison.net/2025/Jun/16/the-lethal-trifecta/' },
    { title: 'Beurer-Kellner et al., "Design Patterns for Securing LLM Agents against Prompt Injections" (2025)', url: 'https://arxiv.org/abs/2506.08837' },
    { title: 'Debenedetti et al., "Defeating Prompt Injections by Design" (CaMeL, 2025)', url: 'https://arxiv.org/abs/2503.18813' },
    { title: 'OWASP Top 10 for LLM Applications', url: 'https://genai.owasp.org/llm-top-10/' },
    { title: 'Saltzer and Schroeder, "The Protection of Information in Computer Systems" (1975)', url: 'https://doi.org/10.1109/PROC.1975.9939' },
    { title: 'Anthropic, "Configure the sandboxed Bash tool"', url: 'https://code.claude.com/docs/en/sandboxing' },
    { title: 'Moffatt v. Air Canada, 2024 BCCRT 149', url: 'https://www.canlii.org/en/bc/bccrt/doc/2024/2024bccrt149/2024bccrt149.html' },
  ],
  scenarios: ['supervised'],
  concepts: ['guardrail', 'approval'],
  project: 'Try to break one of your own agents with prompt injection, then harden it.',
}
