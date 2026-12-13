import { RecursiveSelfImprovementArticle } from '../../content/recursive-self-improvement/Article'
import type { Topic } from '../../types'

export const recursiveSelfImprovement: Topic = {
  id: 'recursive-self-improvement',
  number: 14,
  title: 'Recursive Self-Improvement',
  group: 'production',
  summary: 'Agents that improve their own prompts, tools, code and the improver itself, and how to keep the measurement honest.',
  sections: [],
  article: RecursiveSelfImprovementArticle,
  sources: [
    { title: 'Yang et al., "Large Language Models as Optimizers" (OPRO, 2023)', url: 'https://arxiv.org/abs/2309.03409' },
    { title: 'Khattab et al., "DSPy: Compiling Declarative Language Model Calls into Self-Improving Pipelines" (2023)', url: 'https://arxiv.org/abs/2310.03714' },
    { title: 'Google DeepMind, "AlphaEvolve: A Gemini-powered coding agent for designing advanced algorithms" (2025)', url: 'https://deepmind.google/discover/blog/alphaevolve-a-gemini-powered-coding-agent-for-designing-advanced-algorithms/' },
    { title: 'Zelikman et al., "STaR: Bootstrapping Reasoning With Reasoning" (2022)', url: 'https://arxiv.org/abs/2203.14465' },
    { title: 'Yuan et al., "Self-Rewarding Language Models" (2024)', url: 'https://arxiv.org/abs/2401.10020' },
    { title: 'Shumailov et al., "AI models collapse when trained on recursively generated data" (Nature, 2024)', url: 'https://www.nature.com/articles/s41586-024-07566-y' },
    { title: 'Good, "Speculations Concerning the First Ultraintelligent Machine" (1965)', url: 'https://doi.org/10.1016/S0065-2458(08)60418-0' },
    { title: 'Schmidhuber, "Gödel Machines: Self-Referential Universal Problem Solvers Making Provably Optimal Self-Improvements" (2003)', url: 'https://arxiv.org/abs/cs/0309048' },
    { title: 'Fernando et al., "Promptbreeder: Self-Referential Self-Improvement Via Prompt Evolution" (2023)', url: 'https://arxiv.org/abs/2309.16797' },
    { title: 'Zelikman et al., "Self-Taught Optimizer (STOP): Recursively Self-Improving Code Generation" (2023)', url: 'https://arxiv.org/abs/2310.02304' },
    { title: 'Hu, Lu and Clune, "Automated Design of Agentic Systems" (2024)', url: 'https://arxiv.org/abs/2408.08435' },
    { title: 'Zhang et al., "Darwin Gödel Machine: Open-Ended Evolution of Self-Improving Agents" (2025)', url: 'https://arxiv.org/abs/2505.22954' },
    { title: 'Wijk et al., "RE-Bench: Evaluating frontier AI R&D capabilities of language model agents against human experts" (2024)', url: 'https://arxiv.org/abs/2411.15114' },
    { title: 'Kwa et al., "Measuring AI Ability to Complete Long Tasks" (METR, 2025)', url: 'https://arxiv.org/abs/2503.14499' },
    { title: 'Anthropic, Responsible Scaling Policy', url: 'https://www.anthropic.com/responsible-scaling-policy' },
    { title: 'OpenAI, "Our updated Preparedness Framework" (2025)', url: 'https://openai.com/index/updating-our-preparedness-framework/' },
  ],
  project: 'Build a bounded self-improvement loop for one of your agents’ prompts, with a held-out gate and a safety suite, then try to make it hack its own score and check that the gates catch it.',
}
