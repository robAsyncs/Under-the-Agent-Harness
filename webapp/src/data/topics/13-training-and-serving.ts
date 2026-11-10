import { TrainingAndServingArticle } from '../../content/training-and-serving/Article'
import type { Topic } from '../../types'

export const trainingAndServing: Topic = {
  id: 'training-and-serving',
  number: 13,
  title: 'Training and Serving LLMs',
  group: 'production',
  summary: 'The systems behind the model: thousands of GPUs to train it, and an inference stack to serve it.',
  sections: [],
  article: TrainingAndServingArticle,
  sources: [
    { title: 'Kaplan et al., "Scaling Laws for Neural Language Models" (2020)', url: 'https://arxiv.org/abs/2001.08361' },
    { title: 'Hoffmann et al., "Training Compute-Optimal Large Language Models" (Chinchilla, 2022)', url: 'https://arxiv.org/abs/2203.15556' },
    { title: 'Llama Team, Meta, "The Llama 3 Herd of Models" (2024)', url: 'https://arxiv.org/abs/2407.21783' },
    { title: 'DeepSeek-AI, "DeepSeek-V3 Technical Report" (2024)', url: 'https://arxiv.org/abs/2412.19437' },
    { title: 'Penedo et al., "The FineWeb Datasets: Decanting the Web for the Finest Text Data at Scale" (2024)', url: 'https://arxiv.org/abs/2406.17557' },
    { title: 'Micikevicius et al., "Mixed Precision Training" (2017)', url: 'https://arxiv.org/abs/1710.03740' },
    { title: 'Rajbhandari et al., "ZeRO: Memory Optimizations Toward Training Trillion Parameter Models" (2019)', url: 'https://arxiv.org/abs/1910.02054' },
    { title: 'Shoeybi et al., "Megatron-LM: Training Multi-Billion Parameter Language Models Using Model Parallelism" (2019)', url: 'https://arxiv.org/abs/1909.08053' },
    { title: 'Huang et al., "GPipe: Efficient Training of Giant Neural Networks using Pipeline Parallelism" (2018)', url: 'https://arxiv.org/abs/1811.06965' },
    { title: 'PyTorch, "Distributed and parallel training tutorials"', url: 'https://pytorch.org/tutorials/beginner/dist_overview.html' },
    { title: 'Pope et al., "Efficiently Scaling Transformer Inference" (2022)', url: 'https://arxiv.org/abs/2211.05102' },
    { title: 'Yu et al., "Orca: A Distributed Serving System for Transformer-Based Generative Models" (OSDI 2022)', url: 'https://www.usenix.org/conference/osdi22/presentation/yu' },
    { title: 'Kwon et al., "Efficient Memory Management for Large Language Model Serving with PagedAttention" (2023)', url: 'https://arxiv.org/abs/2309.06180' },
    { title: 'Dao et al., "FlashAttention: Fast and Memory-Efficient Exact Attention with IO-Awareness" (2022)', url: 'https://arxiv.org/abs/2205.14135' },
    { title: 'Frantar et al., "GPTQ: Accurate Post-Training Quantization for Generative Pre-trained Transformers" (2022)', url: 'https://arxiv.org/abs/2210.17323' },
    { title: 'Leviathan et al., "Fast Inference from Transformers via Speculative Decoding" (2022)', url: 'https://arxiv.org/abs/2211.17192' },
    { title: 'Zhong et al., "DistServe: Disaggregating Prefill and Decoding for Goodput-optimized Large Language Model Serving" (2024)', url: 'https://arxiv.org/abs/2401.09670' },
    { title: 'vLLM documentation', url: 'https://docs.vllm.ai/' },
  ],
  project: 'Serve an open-weight model with vLLM, point one of your agents at it, and measure time to first token and throughput as you raise the number of concurrent requests.',
}
