import { TrustAndLearningArticle } from '../../content/trust-and-learning/Article'
import type { Topic } from '../../types'

export const trustAndLearning: Topic = {
  id: 'trust-and-learning',
  number: 12,
  title: 'Learning, Trust and Uncertainty',
  group: 'production',
  summary: 'Agents that know how sure they are, learn the right lessons, and don’t pass bad ones on.',
  sections: [],
  article: TrustAndLearningArticle,
  sources: [
    { title: 'Kadavath et al., "Language Models (Mostly) Know What They Know" (2022)', url: 'https://arxiv.org/abs/2207.05221' },
    { title: 'OpenAI, "GPT-4 Technical Report" (2023)', url: 'https://arxiv.org/abs/2303.08774' },
    { title: 'Guo et al., "On Calibration of Modern Neural Networks" (2017)', url: 'https://arxiv.org/abs/1706.04599' },
    { title: 'Tian et al., "Just Ask for Calibration: Strategies for Eliciting Calibrated Confidence Scores from Language Models Fine-Tuned with Human Feedback" (2023)', url: 'https://arxiv.org/abs/2305.14975' },
    { title: 'Wang et al., "Self-Consistency Improves Chain of Thought Reasoning in Language Models" (2022)', url: 'https://arxiv.org/abs/2203.11171' },
    { title: 'Farquhar et al., "Detecting hallucinations in large language models using semantic entropy" (Nature, 2024)', url: 'https://www.nature.com/articles/s41586-024-07421-0' },
    { title: 'Shinn et al., "Reflexion: Language Agents with Verbal Reinforcement Learning" (2023)', url: 'https://arxiv.org/abs/2303.11366' },
    { title: 'Zhao et al., "ExpeL: LLM Agents Are Experiential Learners" (2023)', url: 'https://arxiv.org/abs/2308.10128' },
    { title: 'Wang et al., "Voyager: An Open-Ended Embodied Agent with Large Language Models" (2023)', url: 'https://arxiv.org/abs/2305.16291' },
    { title: 'Cemri et al., "Why Do Multi-Agent LLM Systems Fail?" (2025)', url: 'https://arxiv.org/abs/2503.13657' },
    { title: 'Cohen, Bitton and Nassi, "Here Comes The AI Worm: Unleashing Zero-click Worms that Target GenAI-Powered Applications" (2024)', url: 'https://arxiv.org/abs/2403.02817' },
    { title: 'Gu et al., "Agent Smith: A Single Image Can Jailbreak One Million Multimodal LLM Agents Exponentially Fast" (2024)', url: 'https://arxiv.org/abs/2402.08567' },
    { title: 'Agent2Agent (A2A) Protocol', url: 'https://a2a-protocol.org/' },
  ],
  project: 'Add confidence estimates and a verified lesson memory to one of your agents, and measure whether high-confidence answers really are right more often.',
}
