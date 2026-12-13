import { Link } from 'react-router'
import { ArticleSection, Callout, Figure } from '../../components/article/Article'
import { Term } from '../../components/article/Term'
import { Code } from '../llm-apis/Code'
import '../llm-apis/llm-apis.css'
import '../how-llms-work/how-llms-work.css'
import './training-and-serving.css'
import { BatchingDemo } from './BatchingDemo'
import { BreakEvenDemo } from './BreakEvenDemo'
import { CheckpointDemo } from './CheckpointDemo'
import {
  BytesPerParam,
  ClusterShape,
  DataFunnel,
  PrefillDecode,
  RlLoop,
  ServingArchitecture,
  TechniquesTable,
} from './Diagrams'
import { PagedDemo } from './PagedDemo'
import { ParallelismDemo } from './ParallelismDemo'
import { PipelineDemo } from './PipelineDemo'
import { ServingDemo } from './ServingDemo'
import { SpeculativeDemo } from './SpeculativeDemo'
import { TrainingCostDemo } from './TrainingCostDemo'

const FSDP = `
import os
import torch
import torch.distributed as dist
from torch.distributed.fsdp import fully_shard  # FSDP2, PyTorch 2.6+

dist.init_process_group("nccl")  # one process per GPU, started by torchrun
torch.cuda.set_device(int(os.environ["LOCAL_RANK"]))

model = Transformer(config).cuda()
for layer in model.layers:
    fully_shard(layer)  # each layer's weights, grads and optimizer state split across all GPUs
fully_shard(model)
optimizer = torch.optim.AdamW(model.parameters(), lr=3e-4)

for step, batch in enumerate(loader):  # a DistributedSampler gives each GPU its own slice of data
    with torch.autocast("cuda", dtype=torch.bfloat16):  # mixed precision
        loss = model(batch["input_ids"], labels=batch["labels"])
    loss.backward()  # gradients are reduced and sharded across GPUs here
    optimizer.step()
    optimizer.zero_grad()
    if step % 1000 == 0:
        save_checkpoint(model, optimizer, step)  # failures are certain at scale

# torchrun --nnodes 64 --nproc-per-node 8 --rdzv-endpoint head-node:29500 train.py   (512 GPUs)
`

const ESTIMATE = `
def kv_cache_bytes(layers, kv_heads, head_dim, tokens, bytes_per_value=2):
    # A key and a value per layer, per KV head, per token.
    return 2 * layers * kv_heads * head_dim * bytes_per_value * tokens


def decode_tokens_per_second(params, bytes_per_param, bandwidth=3.35e12):
    # Each decode step streams every weight from GPU memory once.
    return bandwidth / (params * bytes_per_param)


# Llama 3 70B: 80 layers, 8 KV heads of 128 dimensions, in BF16
print(kv_cache_bytes(80, 8, 128, tokens=1) / 1024)          # 320 KB per token
print(kv_cache_bytes(80, 8, 128, tokens=32_768) / 1e9)      # 10.7 GB for one 32k conversation
print(decode_tokens_per_second(70e9, 2))   # ~24 tok/s per user at batch size 1 (140 GB of weights needs 2 GPUs)
`

const VLLM = `
# Serve an open-weight model behind an OpenAI-compatible API on 4 GPUs.
vllm serve meta-llama/Llama-3.1-70B-Instruct \\
    --tensor-parallel-size 4 \\
    --max-model-len 32768 \\
    --gpu-memory-utilization 0.90 \\
    --enable-prefix-caching \\
    --api-key "$VLLM_API_KEY"
`

const CLIENT = `
import os
from openai import OpenAI  # vLLM speaks the OpenAI chat format, so existing clients work

client = OpenAI(base_url="http://gpu-box:8000/v1", api_key=os.environ["VLLM_API_KEY"])  # vllm serve --api-key
response = client.chat.completions.create(
    model="meta-llama/Llama-3.1-70B-Instruct",
    messages=[{"role": "user", "content": "Summarize this ticket: ..."}],
    max_tokens=300,
    stream=True,
)
for chunk in response:
    print(chunk.choices[0].delta.content or "", end="")
`

export function TrainingAndServingArticle() {
  return (
    <>
      <section className="topic prose">
        <p className="prose-intro">
          Topic 2 explained what training does to a model. This topic is about the machines and software that make
          it happen: how a model too large for any one computer is trained across thousands of GPUs, and how it is
          then served to millions of people with replies that start in a fraction of a second. Most of it comes down
          to two numbers per GPU: how much memory it has, and how fast data moves in and out of it.
        </p>
      </section>

      <ArticleSection n={1} title="Training at scale">
        <h3 className="ts-h3 ts-h3-first">The compute budget</h3>
        <p>
          The cost of training a transformer can be estimated before it starts. Each token passes forward through
          every parameter (about 2 operations per parameter) and then backward (about 4), so a full run takes about
          6 × parameters × tokens <Term id="flops">FLOPs</Term>. Scaling laws (Kaplan et al., 2020) showed that loss
          falls smoothly and predictably as compute grows, which is what makes it reasonable to spend months of a
          huge cluster on one run. Chinchilla (Hoffmann et al., 2022) then showed how to split a budget: models had
          been too big for their data, and for a fixed amount of compute, the best results came from roughly 20
          training tokens per parameter. Modern models go far past that, because a smaller model trained longer is
          cheaper to serve afterwards: Llama 3’s 8B model saw about 15 trillion tokens, nearly 2,000 per parameter.
        </p>
        <Figure>
          <TrainingCostDemo />
        </Figure>
        <h3 className="ts-h3">The data pipeline</h3>
        <p>
          Before any GPU runs, trillions of tokens have to be collected and cleaned. Most web text starts as Common
          Crawl, a public archive of billions of pages. Pipelines like FineWeb (Penedo et al., 2024), which produced
          15 trillion tokens, extract the text from HTML, filter by language, remove near-duplicates, and drop
          low-quality pages with heuristics and trained classifiers. Code, books, papers and math are mixed in at
          chosen proportions, and the whole set is tokenized (Topic 2) and stored in shards that each GPU can stream
          in parallel. Data quality turns out to matter as much as quantity: filtering out low-quality pages lets a
          model reach the same quality with fewer tokens.
        </p>
        <Figure caption="From raw crawl to training shards. Bar widths show the shape of the funnel, not measured sizes.">
          <DataFunnel />
        </Figure>
        <h3 className="ts-h3">The hardware</h3>
        <p>
          Frontier training runs on clusters of accelerators: NVIDIA GPUs such as the H100, Google’s TPUs, and
          others. An H100 does close to 10<sup>15</sup> 16-bit operations per second and has 80 GB of fast memory
          (HBM). Eight of them sit in one server, connected by NVLink at hundreds of gigabytes per second. Servers
          connect to each other over InfiniBand or Ethernet networks that are fast, but several times slower than
          NVLink. Meta trained Llama 3 405B on up to 16,000 H100s at once. The cluster’s shape, fast inside a
          server and slower between servers, decides how the work gets split.
        </p>
        <Figure caption="H100 figures, drawn to scale. Each step out from the chip is several times slower, so the chattiest work stays closest to it.">
          <ClusterShape />
        </Figure>
      </ArticleSection>

      <ArticleSection n={2} title="Splitting the work">
        <p>
          A model can’t be trained on one GPU once its training state outgrows that GPU’s memory, and that happens
          early. With <Term id="mixed-precision">mixed precision</Term> (Micikevicius et al., 2017) and the Adam
          optimizer, each parameter needs about 16 bytes: 16-bit weights and gradients, plus a 32-bit master copy
          of the weights and two 32-bit optimizer values. A 70B model needs over a terabyte before counting the
          activations stored for the backward pass.
        </p>
        <Figure caption="Training state per parameter with mixed precision and Adam. Only the first 2 bytes are needed to serve the model afterwards.">
          <BytesPerParam />
        </Figure>
        <p>There are four ways to split it, and large runs use all of them at once:</p>
        <Figure>
          <ParallelismDemo />
        </Figure>
        <p>
          <Term id="data-parallel">Data parallelism</Term> is the simplest: copy the model to every GPU, give each a
          different slice of the batch, and average the gradients after each step. It only works when the model
          fits on one GPU. <Term id="fsdp">Sharded data parallelism</Term> (ZeRO, Rajbhandari et al., 2019, and
          PyTorch’s FSDP) keeps the idea but splits the training state across GPUs instead of copying it, gathering
          each layer’s weights only while that layer runs. <Term id="tensor-parallel">Tensor parallelism</Term>{' '}
          (Megatron-LM, Shoeybi et al., 2019) splits each weight matrix across GPUs, which needs so much
          communication that it stays inside one NVLink server. <Term id="pipeline-parallel">Pipeline
          parallelism</Term> (GPipe, Huang et al., 2018) gives each group of GPUs a range of layers and streams
          micro-batches through them.
        </p>
        <p>
          Pipelines have a catch: a stage can’t start until the one before it hands over its output, so at the start
          and end of every batch some GPUs sit waiting. Splitting the batch into more micro-batches shrinks that
          wait:
        </p>
        <Figure>
          <PipelineDemo />
        </Figure>
        <p>
          Llama 3 405B combined four kinds: tensor parallelism inside each server, pipeline parallelism across
          servers, sharded data parallelism across groups of servers, and context parallelism to split very long
          sequences. It reached 38–43% of the GPUs’ peak speed, its <Term id="mfu">model FLOPs utilization</Term>;
          the rest went to communication and waiting. DeepSeek-V3 showed another lever: it trained largely in 8-bit
          floating point, and as a <Term id="moe">mixture of experts</Term> with 671B parameters but only 37B active
          per token, it cost about 2.8 million GPU-hours, a fraction of a dense model of similar quality. Here is
          the core of a sharded training loop:
        </p>
        <Figure>
          <Code title="train.py" lang="python" code={FSDP} />
        </Figure>
      </ArticleSection>

      <ArticleSection n={3} title="Keeping a training run alive">
        <p>
          With thousands of GPUs running for weeks, something is always breaking. During a 54-day period of Llama 3
          405B training, Meta recorded 466 job interruptions, 419 of them unexpected, and about 78% of those were
          hardware problems: failed GPUs, memory errors, network faults. That is roughly one every three hours, and
          a synchronous job stops when any one of its GPUs does.
        </p>
        <p>
          The answer is to plan for failure. Save checkpoints of the full training state often, and write them in
          the background so the GPUs don’t wait. Detect failures automatically, swap the bad machine for a spare,
          and restart from the last checkpoint within minutes. Meta still kept over 90% of the time productive. Watch
          the loss as well as the hardware: a sudden loss spike, often from bad data or numerical overflow, means
          rolling back to a checkpoint and skipping the batch that caused it.
        </p>
        <Figure>
          <CheckpointDemo />
        </Figure>
        <p>
          Post-training (Topic 2) adds its own infrastructure. Reinforcement learning needs the model to generate
          many attempts at each prompt, which are scored and then trained on, so an RL setup runs an inference engine
          and a training job side by side and keeps copying the latest weights between them. Generating those
          attempts is often most of the cost, which is one reason inference speed matters even for training.
        </p>
        <Figure caption="Reinforcement learning infrastructure: an inference engine and a trainer, with weights copied between them every round.">
          <RlLoop />
        </Figure>
      </ArticleSection>

      <ArticleSection n={4} title="Inference">
        <p>
          Serving a model looks simpler than training it: no gradients, no optimizer, just forward passes. But it
          has the opposite problem. Training processes huge batches and keeps the GPUs busy with math. Inference has
          to answer one user quickly, and generating text one token at a time leaves most of a GPU idle.
        </p>
        <h3 className="ts-h3">Prefill and decode</h3>
        <p>
          Every request has two phases (<Term id="prefill-decode">prefill and decode</Term>). Prefill reads the whole
          prompt in one pass, all tokens in parallel, which keeps the GPU’s math units busy; its length sets the{' '}
          <Term id="ttft">time to first token</Term>. Decode then generates one token per pass. Each pass needs every
          weight, so each token requires reading the whole model from memory, while doing very little math per byte
          read. Decoding is limited by memory bandwidth (Pope et al., 2022).
        </p>
        <Figure caption="Prefill handles the prompt in one pass; decode needs one pass per new token.">
          <PrefillDecode />
        </Figure>
        <p>
          The <Term id="kv-cache">KV cache</Term> is what makes decode affordable. Attention needs every earlier
          token’s keys and values (Topic 1); instead of recomputing them for each new token, the engine keeps them in
          GPU memory. That memory adds up fast. For a 70B model with Llama 3’s shape it is about 320 KB per token, so
          a single 32,000-token conversation holds over 10 GB, and a GPU serving many users runs out of KV cache
          space long before it runs out of compute.
        </p>
        <Figure>
          <Code title="estimates.py" lang="python" code={ESTIMATE} />
        </Figure>
        <h3 className="ts-h3">Batching is everything</h3>
        <p>
          Since every decode step reads all the weights anyway, it costs little more to produce one token for each of
          64 users in the same step than for one. Batching is how a GPU goes from tens of tokens per second to
          thousands, and the main limit on the batch is how much KV cache fits:
        </p>
        <Figure>
          <ServingDemo />
        </Figure>
        <p>
          Modern inference engines are mostly collections of tricks for making batches bigger, memory go further and
          decode steps fewer. <Term id="continuous-batching">Continuous batching</Term> (Orca, Yu et al., 2022) lets
          requests join and leave the batch at every step, so short replies don’t wait for long ones.{' '}
          <Term id="paged-attention">PagedAttention</Term> (vLLM, Kwon et al., 2023) stores the KV cache in small
          blocks, which cut wasted memory dramatically and allowed much larger batches.{' '}
          <Term id="quantization">Quantization</Term> (for example GPTQ, Frantar et al., 2022) shrinks the weights to
          8 or 4 bits, and <Term id="speculative-decoding">speculative decoding</Term> (Leviathan et al., 2022) lets
          a small model draft tokens that the large one verifies several at a time, with exactly the same output.
          The prompt caching you used in Topic 3 is the provider keeping your prefix’s KV cache between requests.
        </p>
        <p>Three of these are easiest to understand by watching them. Continuous batching keeps every slot in the batch busy:</p>
        <Figure>
          <BatchingDemo />
        </Figure>
        <p>PagedAttention lets more conversations share the same memory:</p>
        <Figure>
          <PagedDemo />
        </Figure>
        <p>And speculative decoding gets several tokens out of one pass of the large model:</p>
        <Figure>
          <SpeculativeDemo />
        </Figure>
        <Figure>
          <TechniquesTable />
        </Figure>
      </ArticleSection>

      <ArticleSection n={5} title="Hosting in production">
        <p>
          A model API is a large distributed system wrapped around those inference engines. The request you send
          from your agent passes through several layers before it reaches a GPU. The{' '}
          <Link to="/system">System page</Link> follows one request through all of them, step by step:
        </p>
        <Figure caption="From API call to GPU. Each replica is a group of GPUs running one copy of the model.">
          <ServingArchitecture />
        </Figure>
        <h3 className="ts-h3">Scaling and scheduling</h3>
        <p>
          Traffic changes through the day, and GPUs are expensive, so replicas are added and removed with demand. The
          catch is cold starts: loading 140 GB of weights onto new GPUs takes minutes, so autoscalers act on early
          signals like queue length and keep spare capacity warm. Schedulers decide who goes first. Interactive
          requests are protected and batch work fills the gaps, which is why batch APIs (Topic 3) can be cheaper:
          they run when GPUs would otherwise be idle. Routing requests that share a prefix to the same replica keeps
          its cached KV useful. And large providers run in several regions, so one data center failing slows things
          down rather than taking the service offline.
        </p>
        <h3 className="ts-h3">What to measure</h3>
        <p>
          Serving has its own metrics. Time to first token and inter-token latency, at the median and the 95th
          percentile, are what users feel. Throughput in tokens per second per GPU is what the bill depends on. The
          two pull against each other: bigger batches mean more throughput and slower tokens for each user, and
          every serving system picks a point on that curve. Watch KV cache use, queue length and error rates as
          well, and alert on them like any other service (Topic 10).
        </p>
        <h3 className="ts-h3">Running your own</h3>
        <p>
          You can do all of this yourself with an <Term id="open-weight">open-weight</Term> model (Topic 2). vLLM,
          SGLang and NVIDIA’s TensorRT-LLM are the main open-source engines for GPU servers, and llama.cpp and Ollama
          run quantized models on a laptop. vLLM serves a model behind an OpenAI-compatible API with one command:
        </p>
        <Figure>
          <Code title="shell" lang="bash" code={VLLM} />
        </Figure>
        <Figure>
          <Code title="client.py" lang="python" code={CLIENT} />
        </Figure>
        <p>
          Whether you should is mostly arithmetic and requirements. Self-hosting makes sense when data can’t leave
          your infrastructure (Topic 11), when you need a fine-tuned or specialized model, or when steady, high
          volume keeps your GPUs busy around the clock. An idle GPU still costs money, and providers spread their
          GPUs across thousands of customers. For most agents, especially early on, an API is cheaper, faster to
          build on and runs better models. The point of this topic is that you know what you are paying for.
        </p>
        <Figure>
          <BreakEvenDemo />
        </Figure>
        <Callout label="Checkpoint: why can a GPU serving one user produce ~30 tokens per second, but serve 64 users at nearly the same speed each?">
          <p>
            Because decoding is limited by memory bandwidth, not by math. Every decode step has to read all the
            model’s weights from memory, whether it generates one token or 64. With one user, the GPU spends most of
            each step waiting for weights and does very little arithmetic. With 64, the same weight read is shared
            by all of them, so total throughput rises almost 64-fold until either the math units are fully busy or
            the KV caches of all those conversations fill the remaining memory. That is why inference engines work
            so hard on batching and KV cache memory.
          </p>
        </Callout>
      </ArticleSection>
    </>
  )
}
