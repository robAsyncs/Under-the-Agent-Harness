import type { GlossaryEntry } from './types'

/** Terms introduced in Topic 13. */
export const TRAINING_AND_SERVING_TERMS = {
  flops: {
    term: 'FLOPs',
    definition:
      'Floating-point operations, the unit of training compute. Training a transformer takes roughly 6 × parameters × training tokens of them.',
  },
  mfu: {
    term: 'Model FLOPs utilization (MFU)',
    definition:
      'The share of the hardware’s peak speed a training run actually achieves. Large runs typically reach 35–50%; the rest is lost to communication, memory traffic and stalls.',
  },
  'data-parallel': {
    term: 'Data parallelism',
    definition:
      'Every GPU holds a full copy of the model and trains on a different slice of the batch; gradients are averaged across GPUs after each step.',
  },
  fsdp: {
    term: 'Sharded data parallelism (FSDP, ZeRO)',
    definition:
      'Data parallelism where weights, gradients and optimizer state are split across GPUs instead of copied, and each layer’s weights are gathered only while it runs.',
  },
  'tensor-parallel': {
    term: 'Tensor parallelism',
    definition:
      'Splitting each layer’s weight matrices across GPUs, so every GPU computes part of every layer. Needs very fast links, so it usually stays within one server.',
  },
  'pipeline-parallel': {
    term: 'Pipeline parallelism',
    definition:
      'Giving each group of GPUs a different range of layers and passing activations along like an assembly line, with the batch cut into micro-batches to keep every stage busy.',
  },
  'mixed-precision': {
    term: 'Mixed precision',
    definition:
      'Doing most math in 16-bit (or 8-bit) numbers for speed and memory, while keeping a 32-bit master copy of the weights so small updates aren’t lost.',
  },
  'prefill-decode': {
    term: 'Prefill and decode',
    definition:
      'The two phases of generating a reply. Prefill reads the whole prompt in one parallel pass; decode then produces one token at a time, each needing a full pass over the weights.',
  },
  'kv-cache': {
    term: 'KV cache',
    definition:
      'The attention keys and values of every token so far, kept in GPU memory so each new token doesn’t recompute them. It grows with context length and batch size.',
  },
  'continuous-batching': {
    term: 'Continuous batching',
    definition:
      'Adding new requests to the running batch and removing finished ones after every decode step, instead of waiting for the whole batch to finish.',
  },
  'paged-attention': {
    term: 'PagedAttention',
    definition:
      'vLLM’s technique of storing the KV cache in small fixed-size blocks, like virtual memory pages, so memory isn’t wasted and shared prefixes can be stored once.',
  },
  quantization: {
    term: 'Quantization',
    definition:
      'Storing weights (and sometimes the KV cache) in fewer bits, such as 8 or 4 instead of 16. Less memory and faster decoding, usually at a small cost in quality.',
  },
  'speculative-decoding': {
    term: 'Speculative decoding',
    definition:
      'A small draft model guesses several tokens ahead, and the large model checks them all in one pass, keeping the ones it agrees with. Same output, fewer slow steps.',
  },
  ttft: {
    term: 'TTFT and inter-token latency',
    definition:
      'Time to first token: how long until the reply starts, mostly prefill. Inter-token latency: the gap between later tokens, set by decode speed.',
  },
  moe: {
    term: 'Mixture of experts (MoE)',
    definition:
      'A model whose layers contain many expert sub-networks, with a router sending each token to only a few. Total parameters are large; the active parameters per token are much fewer.',
  },
} satisfies Record<string, GlossaryEntry>
