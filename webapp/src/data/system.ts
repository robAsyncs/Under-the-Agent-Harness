/** A request's trip through an LLM provider's infrastructure, for the /system page. Illustrative, not any real provider. */

export type PathId = 'web' | 'api'

export type Layer = 'client' | 'edge' | 'front' | 'routing' | 'gpu' | 'services'

export const LAYERS: Record<Layer, { label: string; blurb: string }> = {
  client: { label: 'Client', blurb: 'Where the request starts' },
  edge: { label: 'Edge', blurb: 'DNS, CDN and global load balancing, close to the user' },
  front: { label: 'Front door', blurb: 'Who is asking, and are they allowed to' },
  routing: { label: 'Routing', blurb: 'Which GPUs, in what order' },
  gpu: { label: 'GPU server', blurb: 'Where the model actually runs' },
  services: { label: 'Supporting services', blurb: 'Storage, billing, logs and scaling' },
}

export type NodeId =
  | 'browser'
  | 'sdk'
  | 'dns'
  | 'cdn'
  | 'glb'
  | 'rlb'
  | 'webapp'
  | 'gateway'
  | 'safety'
  | 'router'
  | 'queue'
  | 'replica1'
  | 'tokenizer'
  | 'kvcache'
  | 'kvpool'
  | 'prefill'
  | 'decode'
  | 'replica3'
  | 'convdb'
  | 'metering'
  | 'logs'
  | 'autoscaler'

export type IconKind =
  | 'browser'
  | 'code'
  | 'globe'
  | 'cloud'
  | 'balancer'
  | 'server'
  | 'lock'
  | 'shield'
  | 'router'
  | 'queue'
  | 'tokens'
  | 'memory'
  | 'parallel'
  | 'loop'
  | 'gpu'
  | 'database'
  | 'gauge'
  | 'logs'
  | 'scale'

export interface SysNode {
  label: string
  sub?: string
  layer: Layer
  icon: IconKind
  /** Centre of the icon tile, in map units. */
  cx: number
  cy: number
  /** Paths that use this node. Omitted means both. */
  only?: PathId
}

export const NODES: Record<NodeId, SysNode> = {
  browser: { label: 'Browser', sub: 'chat app', layer: 'client', icon: 'browser', cx: 80, cy: 170, only: 'web' },
  sdk: { label: 'Your code', sub: 'SDK + API key', layer: 'client', icon: 'code', cx: 80, cy: 410, only: 'api' },
  dns: { label: 'DNS', sub: 'name → IP', layer: 'edge', icon: 'globe', cx: 260, cy: 60 },
  cdn: { label: 'CDN', sub: 'static app files', layer: 'edge', icon: 'cloud', cx: 260, cy: 170, only: 'web' },
  glb: { label: 'Global load balancer', sub: 'TLS · nearest region', layer: 'edge', icon: 'balancer', cx: 260, cy: 290 },
  rlb: { label: 'Regional load balancer', sub: 'spreads load', layer: 'front', icon: 'balancer', cx: 450, cy: 290 },
  webapp: { label: 'Web backend', sub: 'session · history', layer: 'front', icon: 'server', cx: 630, cy: 170, only: 'web' },
  gateway: { label: 'API gateway', sub: 'auth · rate limits', layer: 'front', icon: 'lock', cx: 630, cy: 290 },
  safety: { label: 'Safety classifier', sub: 'input + output', layer: 'routing', icon: 'shield', cx: 810, cy: 170 },
  router: { label: 'Router', sub: 'model · cache affinity', layer: 'routing', icon: 'router', cx: 810, cy: 290 },
  queue: { label: 'Priority queues', sub: 'interactive · batch', layer: 'routing', icon: 'queue', cx: 810, cy: 410 },
  replica1: { label: 'Replica 1', sub: '8 × GPU', layer: 'gpu', icon: 'gpu', cx: 1090, cy: 36 },
  tokenizer: { label: 'Tokenizer', sub: 'text → token ids', layer: 'gpu', icon: 'tokens', cx: 1020, cy: 175 },
  kvcache: { label: 'Prompt cache', sub: 'reused prefix · cheaper', layer: 'gpu', icon: 'memory', cx: 1165, cy: 175 },
  kvpool: { label: 'KV cache pool', sub: 'shared · CPU RAM + SSD', layer: 'gpu', icon: 'database', cx: 1165, cy: 575, only: 'api' },
  prefill: { label: 'Prefill', sub: 'whole prompt, 1 pass', layer: 'gpu', icon: 'parallel', cx: 1020, cy: 290 },
  decode: { label: 'Decode loop', sub: '1 token per pass', layer: 'gpu', icon: 'loop', cx: 1165, cy: 290 },
  replica3: { label: 'Replica 3', sub: '8 × GPU', layer: 'gpu', icon: 'gpu', cx: 1090, cy: 480 },
  convdb: { label: 'Conversation store', sub: 'chat history', layer: 'services', icon: 'database', cx: 450, cy: 575, only: 'web' },
  metering: { label: 'Usage metering', sub: 'tokens → bill', layer: 'services', icon: 'gauge', cx: 630, cy: 575 },
  logs: { label: 'Logs and traces', sub: 'every hop', layer: 'services', icon: 'logs', cx: 810, cy: 575 },
  autoscaler: { label: 'Autoscaler', sub: 'replicas ↑↓', layer: 'services', icon: 'scale', cx: 990, cy: 575 },
}

/** Half the size of an icon tile. */
export const TILE = 24

/** A rectangle of the map, used as the SVG viewBox. */
export type Box = { x: number; y: number; w: number; h: number }
export const FULL: Box = { x: 0, y: -14, w: 1250, h: 660 }

/** The opened-up replica that serves this request. */
export const REPLICA = { x: 950, y: 100, w: 285, h: 330 }
/** The region boundary. */
export const REGION = { x: 372, y: 4, w: 870, h: 640 }

export interface SysStep {
  at: NodeId
  /** Where the request comes from on this hop; draws the moving packet. */
  from?: NodeId
  /** Tokens streaming back toward the client. */
  back?: boolean
  title: string
  /** Added latency in ms for the running clock. */
  ms: number
  body: string
  payload?: string
  fails?: string
  /** How this step differs on the other path. */
  diff?: string
  /** Marks the moment the first token reaches the client. */
  firstToken?: boolean
  /** Which explainer animation to show, when it isn't the node's own. */
  anim?: 'save' | 'return' | 'outcheck' | 'relay' | 'stream' | 'generate' | 'kvtransfer'
  /** Nodes the packet passes through on the way from `from` to `at`. */
  via?: NodeId[]
  topic?: { id: string; label: string }
}

const STREAM_BACK =
  'event: content_block_delta\ndata: {"type": "content_block_delta", "delta": {"type": "text_delta", "text": "Here are"}}\n\nevent: content_block_delta\ndata: {"type": "content_block_delta", "delta": {"type": "text_delta", "text": " three options"}}\n…'

export const PATHS: Record<PathId, { title: string; prompt: string; steps: SysStep[] }> = {
  web: {
    title: 'Web chat',
    prompt: 'Plan a 3-day trip to Lisbon in March.',
    steps: [
      {
        at: 'browser',
        title: 'The user presses Enter',
        ms: 0,
        body: 'The chat page is a JavaScript app already loaded in the browser. It sends the new message, plus the conversation id, to the provider’s web backend, and opens a stream to receive the reply. It doesn’t send the earlier messages: the server keeps those.',
        payload: 'POST https://chat.example.ai/api/conversations/c_81f2/messages\nCookie: session=…\n\n{"text": "Plan a 3-day trip to Lisbon in March.", "stream": true}',
      },
      {
        at: 'dns',
        from: 'browser',
        title: 'DNS: name to address',
        ms: 0,
        body: 'The browser needs an IP address for chat.example.ai. It already looked it up when the page loaded, so this comes from its cache in no time. A fresh lookup takes 10–50 ms, and the answer usually points at the nearest edge location rather than one fixed server.',
        payload: 'chat.example.ai.  60  IN  A  203.0.113.24   (an anycast address, served from many places)',
        fails: 'DNS outages take whole services offline even when every server is healthy, so providers use more than one DNS provider.',
      },
      {
        at: 'cdn',
        from: 'dns',
        title: 'CDN: static files from the edge',
        ms: 0,
        body: 'The app’s JavaScript, CSS and images were served by a content delivery network from a cache near the user when the page loaded. The message itself can’t be cached, since every one is different, so it passes straight through the edge to the origin servers.',
        diff: 'API: there is no app to load, so the CDN isn’t involved.',
      },
      {
        at: 'glb',
        from: 'cdn',
        title: 'Global load balancer',
        ms: 25,
        body: 'The connection ends at an edge load balancer, which decrypts TLS and chooses a region: usually the nearest healthy one with spare capacity. The browser reuses an open HTTPS connection, so there is no new TLS handshake.',
        payload: 'route: chat.example.ai → region us-east (healthy, 18 ms away)\nfallback: us-west, eu-west',
        fails: 'If a whole region goes down, health checks fail and the load balancer sends new requests to another region within seconds. Requests already in flight there are lost and must be retried.',
      },
      {
        at: 'rlb',
        from: 'glb',
        title: 'Regional load balancer',
        ms: 1,
        body: 'Inside the region, a second load balancer spreads requests across many identical, stateless copies of the web backend. Any copy can handle any request, because nothing about the user is stored in it.',
        payload: 'POST /api/conversations/c_81f2/messages → web-backend-7f9c (least connections, 1 of 40)',
      },
      {
        at: 'webapp',
        from: 'rlb',
        title: 'Web backend: who, and what came before',
        ms: 12,
        body: 'The backend checks the session cookie, checks the user’s plan limits, and loads the earlier messages of this conversation from the conversation store. Then it builds a model request the same way your own code would: system prompt, tools, history and the new message.',
        payload: '{\n  "model": "large-model-v5",\n  "system": "You are a helpful assistant. Today is 2026-11-10. …",\n  "tools": [{"name": "web_search", …}],\n  "messages": [ …6 earlier messages…, {"role": "user", "content": "Plan a 3-day trip to Lisbon in March."} ],\n  "max_tokens": 8000,\n  "stream": true\n}',
        diff: 'API: there is no web backend. Your code plays this role: it keeps the history, writes the system prompt and sends everything on each call.',
        topic: { id: 'llm-apis', label: 'Topic 3: the stateless API' },
      },
      {
        at: 'convdb',
        from: 'webapp',
        title: 'Conversation store',
        ms: 8,
        body: 'Chat history lives in an ordinary database, partitioned by user, with copies in more than one data center. It is read here and written again once the reply finishes. This is also what lets you open the conversation on another device.',
        payload: 'SELECT role, content FROM messages WHERE conversation_id = \'c_81f2\' ORDER BY created_at  → 6 rows, 3,840 tokens',
        diff: 'API: the provider stores nothing between calls. History is your problem, and your database.',
      },
      {
        at: 'gateway',
        from: 'webapp',
        title: 'Gateway: limits and quotas',
        ms: 3,
        body: 'The web backend calls the same internal inference gateway that API customers reach. It checks the user’s rate limits (messages per hour for this plan) and reserves capacity. This is where the two paths merge.',
        payload: 'limit check  user u_4411 (plan: pro)  messages/5h: 41 of 225  → allow',
        fails: 'Over the limit, the request stops here with a message to the user. Nothing reaches a GPU.',
      },
      {
        at: 'safety',
        from: 'gateway',
        title: 'Safety classifier on the input',
        ms: 15,
        body: 'A small, fast model screens the request for clearly disallowed content before the large model spends any compute on it. It runs in parallel with routing, so a pass adds little delay.',
        payload: 'classifier: policy-v12  score 0.002  → pass',
        topic: { id: 'safety', label: 'Topic 11: guardrails' },
      },
      {
        at: 'router',
        from: 'gateway',
        title: 'Router: which replica',
        ms: 1,
        body: 'Many replicas serve this model, each a group of GPUs holding a full copy. The router prefers the replica that served this conversation’s last turn, because it probably still has the KV cache for the first 3,840 tokens. Reusing it skips most of the prefill.',
        payload: 'model large-model-v5: 24 replicas in us-east\nprefix hash 9c41… last seen on replica 2 (4 min ago)  → replica 2\nreplica 2 load: 61% KV cache, 47 active sequences',
        topic: { id: 'training-and-serving', label: 'Topic 13: serving' },
      },
      {
        at: 'queue',
        from: 'router',
        title: 'Priority queue',
        ms: 40,
        body: 'If the replica’s batch is full, the request waits. Interactive traffic goes ahead of batch jobs, and paid plans may go ahead of free ones. Under normal load the wait is tens of milliseconds; at a traffic peak it is the main source of slowness.',
        payload: 'queue interactive  depth 3  waited 40 ms\nqueue batch        depth 1,912 (runs when interactive is quiet)',
        fails: 'If the wait grows too long, the request is rejected with an “overloaded” error rather than left hanging, and clients retry with backoff.',
      },
      {
        at: 'tokenizer',
        from: 'queue',
        title: 'Inside the replica: tokenize',
        ms: 2,
        body: 'The x-ray now enters one GPU server. The request text, rendered with the chat template, is split into tokens: about 3,960 for the whole conversation, of which 120 are new.',
        payload: '<|system|>You are a helpful … <|user|>Plan a 3-day trip to Lisbon in March.<|assistant|>\n→ [100264, 2675, 527, 264, 11190, …]  3,962 tokens',
        topic: { id: 'how-llms-work', label: 'Topic 2: tokens' },
      },
      {
        at: 'kvcache',
        from: 'tokenizer',
        title: 'Prompt cache hit',
        ms: 1,
        body: 'Every turn resends the whole conversation, but the model already processed the first 3,840 tokens last turn. Their keys and values (the KV cache) are still in this GPU’s memory, so they are reused and only the 122 new tokens are computed. That saves time, since prefill is much shorter, and money: cached input tokens are billed at about a tenth of the normal input price.',
        payload: 'prefix 3,840 tokens  → HIT (blocks 2211–2450)\nnew tokens to prefill: 122\nbilled ≈ 506 tokens (122 + 3,840 × ~10%)\nno cache: 3,962 tokens  → 87% less',
        fails: 'On a miss (a new conversation, a changed prefix, or a cache that expired after a few idle minutes) the whole prompt is prefilled again and billed at full price.',
      },
      {
        at: 'prefill',
        from: 'kvcache',
        title: 'Prefill',
        ms: 45,
        body: 'One forward pass reads the 122 new tokens in parallel through all the model’s layers, adds their keys and values to the cache, and produces the first output token. Without the cache hit this would have processed all 3,962 tokens and taken several times longer. On this replica, GPUs 1–4 do only prefill and GPUs 5–8 only decode.',
        payload: 'prefill 122 tokens × 80 layers on GPUs 1–4 (tensor parallel)  45 ms\nfirst token: "Here"',
      },
      {
        at: 'decode',
        from: 'prefill',
        anim: 'kvtransfer',
        title: 'KV cache handoff',
        ms: 4,
        body: 'Prefill and decode are different kinds of work: prefill is a short burst of heavy computation, decode a long run of memory reads. A big prefill on the decoding GPUs would pause every reply in their batch, so this replica keeps the two apart (disaggregated serving). The price is a copy: the decode GPUs need the keys and values for the whole conversation, so the cache is moved across before generation continues. Here that is a few milliseconds over NVLink inside one server; when prefill and decode run on separate machines, the copy goes over RDMA networking and takes tens of milliseconds.',
        payload: 'KV cache  3,962 tokens × 80 layers  ≈ 1.3 GB\nGPUs 1–4 (prefill) → GPUs 5–8 (decode) over NVLink  4 ms',
        topic: { id: 'training-and-serving', label: 'Topic 13: disaggregated serving' },
      },
      {
        at: 'decode',
        title: 'Decode, in a shared batch',
        ms: 20,
        body: 'The sequence joins the replica’s running batch, alongside 47 other users’ replies. Every step reads all the weights once and produces one token for each of the 48 sequences. New sequences join and finished ones leave at every step (continuous batching).',
        payload: 'step 18,402  batch 48 sequences  22 ms/step\nthis sequence: token 1 of ~650  "Here"',
      },
      {
        at: 'gateway',
        from: 'decode',
        back: true,
        anim: 'return',
        title: 'The way back begins',
        ms: 5,
        body: 'The replica doesn’t wait for the whole reply. The moment it produces the first token, “Here”, it sends it back over the connection that has stayed open since the request arrived. Every later token follows the same route, one at a time, retracing the request’s path in reverse.',
        payload: 'replica-2 → gateway   stream s_7d21   token 1 "Here"',
      },
      {
        at: 'safety',
        from: 'gateway',
        back: true,
        anim: 'outcheck',
        title: 'Output check, while it streams',
        ms: 3,
        body: 'The gateway shows the stream to an output classifier as it passes. It reads a sliding window of recent tokens, so it adds almost no delay. If the reply turns somewhere it shouldn’t, the gateway can stop the stream mid-sentence.',
        payload: 'output classifier  window 64 tokens  score 0.001  → continue',
        topic: { id: 'safety', label: 'Topic 11: output filtering' },
      },
      {
        at: 'webapp',
        from: 'gateway',
        back: true,
        anim: 'relay',
        title: 'The web backend relays each token',
        ms: 2,
        body: 'The web backend passes each token straight on to the browser, and keeps its own copy of the reply as it grows, so it can save the whole thing at the end. If the model asks for web_search, this is where the tool runs before the loop continues.',
        payload: 'stream s_7d21 → browser connection b_c03e   buffered 1 token',
        diff: 'API: there is no middleman. The gateway streams straight to your code.',
      },
      {
        at: 'browser',
        from: 'webapp',
        via: ['rlb', 'glb'],
        back: true,
        firstToken: true,
        anim: 'stream',
        title: 'First words on screen',
        ms: 13,
        body: 'Out through the regional and global load balancers, over the same HTTPS connection the request came in on, and into the browser as server-sent events. The chat app appends each token as it arrives. The first word shows up about 0.2 seconds after Enter, while the model is still writing the rest.',
        payload: STREAM_BACK,
        topic: { id: 'llm-apis', label: 'Topic 3: streaming' },
      },
      {
        at: 'decode',
        anim: 'generate',
        title: 'Generation continues',
        ms: 14300,
        body: 'About 650 more decode steps at roughly 22 ms each: around 14 seconds of streaming. If the model calls web_search, the web backend runs it and the loop continues, just like an agent loop. The reply ends at an end-of-turn token or max_tokens.',
        payload: 'tokens 650  stop_reason end_turn\ninput 3,962 (3,840 from cache)  output 650',
      },
      {
        at: 'convdb',
        from: 'webapp',
        anim: 'save',
        title: 'Save the conversation',
        ms: 10,
        body: 'The finished reply is written to the conversation store, so the next message, or another device, sees it. The KV cache for this conversation stays on replica 2 for a few minutes in case the user replies.',
        diff: 'API: nothing is saved by the provider for later turns. Your code appends the reply to its own history.',
      },
      {
        at: 'metering',
        from: 'gateway',
        title: 'Usage metering',
        ms: 0,
        body: 'Token counts are recorded against the user’s plan: for chat, toward usage limits; for the API, toward the bill. Cached tokens are counted separately because they cost the provider far less to serve, which is how the cache hit turns into a saving. This runs off the request path, through a queue, so a slow billing system never slows a reply.',
        payload: '{"user": "u_4411", "model": "large-model-v5", "input": 3962, "cached": 3840, "output": 650}\ninput ≈ 506 full-price tokens, not 3,962 (87% less)',
      },
      {
        at: 'logs',
        from: 'metering',
        title: 'Logs and traces',
        ms: 0,
        body: 'Every hop wrote a span: load balancers, backend, gateway, queue, replica. Engineers use them to find why a request was slow; the timings, not the conversation text, go to the shared dashboards. Access to stored content is restricted and logged.',
        payload: 'trace 4be1…  total 14.48 s  ttft 0.21 s  queue 40 ms  prefill 45 ms  decode 650 × 22 ms',
        topic: { id: 'evaluation', label: 'Topic 10: tracing' },
      },
      {
        at: 'autoscaler',
        from: 'logs',
        title: 'Autoscaler',
        ms: 0,
        body: 'The autoscaler watches queue depth and KV cache use across replicas. When queues grow, it starts more replicas; loading the model’s weights onto new GPUs takes minutes, so it acts on early signs, and keeps spare capacity warm for peaks.',
        payload: 'us-east large-model-v5  queue p95 38 ms  KV use 64%  → hold at 24 replicas',
      },
    ],
  },
  api: {
    title: 'API call',
    prompt: 'Summarize this support ticket in two sentences.',
    steps: [
      {
        at: 'sdk',
        title: 'Your code calls the API',
        ms: 0,
        body: 'Your program sends one HTTP request containing everything: the model, the system prompt, the whole conversation so far and the new message. The SDK adds your API key as a header and opens a streaming connection.',
        payload: 'client.messages.stream(\n    model="large-model-v5",\n    max_tokens=1000,\n    system=[{"type": "text", "text": SUPPORT_PROMPT, "cache_control": {"type": "ephemeral"}}],\n    messages=[{"role": "user", "content": "Summarize this support ticket…"}],\n)',
        diff: 'Web: the browser sends only the new message; the provider’s web backend adds the rest.',
        topic: { id: 'llm-apis', label: 'Topic 3: the Messages API' },
      },
      {
        at: 'dns',
        from: 'sdk',
        title: 'DNS: name to address',
        ms: 15,
        body: 'The SDK looks up api.example.ai. A long-running program caches the answer and keeps connections open, so after the first call this costs nothing.',
        payload: 'api.example.ai.  60  IN  A  203.0.113.80   (anycast)',
      },
      {
        at: 'glb',
        from: 'dns',
        title: 'Global load balancer',
        ms: 30,
        body: 'The edge terminates TLS and picks a region. There’s no CDN step: an API has no static files, and every request is different. A first request pays for the TLS handshake; the SDK then reuses the connection.',
        payload: 'route: api.example.ai → region us-east',
        diff: 'Web: the page’s static files came from the CDN first.',
      },
      {
        at: 'rlb',
        from: 'glb',
        title: 'Regional load balancer',
        ms: 1,
        body: 'Spreads requests across the API gateway’s instances in the region.',
      },
      {
        at: 'gateway',
        from: 'rlb',
        title: 'API gateway: key, limits, quotas',
        ms: 3,
        body: 'The gateway looks up the API key (stored hashed, never in plain text), finds the organization, and checks its rate limits: requests per minute and input and output tokens per minute for this model. It also checks the spending limit.',
        payload: 'x-api-key: sk-…a91f  → org o_77 (tier 3)\nRPM 212 / 4,000   input TPM 1.1M / 2M   output TPM 90k / 400k  → allow',
        fails: 'Over a limit, the gateway answers 429 with a retry-after header, before anything reaches a GPU. The SDK retries with backoff.',
        diff: 'Web: limits are per user and plan rather than per organization and token.',
        topic: { id: 'llm-apis', label: 'Topic 3: rate limits' },
      },
      {
        at: 'safety',
        from: 'gateway',
        title: 'Safety classifier on the input',
        ms: 15,
        body: 'Same screening as the web path. API traffic is also watched in aggregate, per organization, for patterns no single request shows.',
        payload: 'classifier: policy-v12  score 0.001  → pass',
      },
      {
        at: 'router',
        from: 'gateway',
        title: 'Router: cache affinity',
        ms: 1,
        body: 'Your system prompt carries cache_control, so its hash is known. The router sends the request to a replica that recently processed that prefix, likely one that served your previous call a minute ago. If that replica were too busy, another would do almost as well: evicted caches go to a shared pool that every replica can read.',
        payload: 'prefix hash 51ad… (SUPPORT_PROMPT, 2,100 tokens)  last seen on replica 2  → replica 2',
      },
      {
        at: 'queue',
        from: 'router',
        title: 'Priority queue',
        ms: 30,
        body: 'Regular API calls go in the interactive queue. Calls through the batch API wait in the low-priority queue and run when GPUs would otherwise be idle, which is why they cost less.',
        payload: 'queue interactive  waited 30 ms',
        diff: 'Batch API jobs would sit in the batch queue instead, for minutes or hours.',
      },
      {
        at: 'tokenizer',
        from: 'queue',
        title: 'Tokenize',
        ms: 2,
        body: 'The request is rendered with the chat template and tokenized: 2,100 tokens of system prompt and 640 of ticket.',
        payload: '→ 2,742 tokens',
      },
      {
        at: 'kvcache',
        from: 'tokenizer',
        title: 'Prompt cache: not in GPU memory',
        ms: 1,
        body: 'This replica served your previous call, but GPU memory is the scarcest thing on the server, and in the minute since then the system prompt’s cache was evicted to make room for other conversations. Evicted blocks aren’t thrown away: they move to a larger, slower tier, so the replica looks there next.',
        payload: 'prefix 51ad…  2,100 tokens  → not in GPU memory (evicted 38 s ago)\nlook up in KV cache pool …',
      },
      {
        at: 'kvpool',
        from: 'kvcache',
        title: 'Found in the KV cache pool',
        ms: 14,
        body: 'The pool is CPU memory and SSDs spread across many servers, holding far more cache than the GPUs can. The system prompt’s keys and values (about 700 MB) are copied back into this GPU’s memory over RDMA, networking that lets one server read another’s memory directly. That takes milliseconds; recomputing them would take about 230. It still counts as a cache hit, so it is billed at the cached rate and reported in cache_read_input_tokens.',
        payload: 'pool HIT  prefix 51ad…  2,100 tokens ≈ 690 MB\nload over RDMA → replica 2 GPU memory  14 ms  (recompute ≈ 230 ms)\nnew tokens to prefill: 642\nbilled ≈ 852 tokens (642 + 2,100 × ~10%)\nno cache: 2,742 tokens  → 69% less',
        fails: 'On a miss everywhere (the first call, an edited system prompt, or more than a few idle minutes since the last call) the whole prompt is prefilled at full price, and writing it to the cache costs a little extra. Keep the cached part identical and at the start of the prompt.',
        topic: { id: 'llm-apis', label: 'Topic 3: prompt caching' },
      },
      {
        at: 'prefill',
        from: 'kvcache',
        title: 'Prefill',
        ms: 70,
        body: 'One parallel pass over the 642 new tokens, on the prefill GPUs, produces the first output token.',
        payload: 'prefill 642 tokens on GPUs 1–4  70 ms  first token: "The"',
      },
      {
        at: 'decode',
        from: 'prefill',
        title: 'Decode, in a shared batch',
        ms: 24,
        body: 'The cache is handed to the decode GPUs, as on the web path, and your sequence joins their batch next to other customers’ requests and chat users. Batching is invisible to you except in speed: tokens arrive every 20–30 ms.',
        payload: 'step 18,415  batch 51 sequences  21 ms/step',
      },
      {
        at: 'gateway',
        from: 'decode',
        back: true,
        anim: 'return',
        title: 'The way back begins',
        ms: 4,
        body: 'The replica doesn’t wait for the whole reply. The moment it produces the first token, “Here”, it sends it back over the connection that has stayed open since the request arrived. Every later token follows the same route, one at a time, retracing the request’s path in reverse.',
        payload: 'replica-2 → gateway   stream s_7d21   token 1 "Here"',
      },
      {
        at: 'safety',
        from: 'gateway',
        back: true,
        anim: 'outcheck',
        title: 'Output check, while it streams',
        ms: 3,
        body: 'The gateway shows the stream to an output classifier as it passes. It reads a sliding window of recent tokens, so it adds almost no delay. If the reply turns somewhere it shouldn’t, the gateway can stop the stream mid-sentence.',
        payload: 'output classifier  window 64 tokens  score 0.001  → continue',
        topic: { id: 'safety', label: 'Topic 11: output filtering' },
      },
      {
        at: 'sdk',
        from: 'gateway',
        via: ['rlb', 'glb'],
        back: true,
        firstToken: true,
        anim: 'stream',
        title: 'Server-sent events back to your code',
        ms: 13,
        body: 'Straight from the gateway out through the load balancers to your program, as server-sent events. The SDK turns them into text deltas for your loop. If your code calls tools, it gets tool_use blocks the same way and must send a new request with the results.',
        payload: STREAM_BACK,
        topic: { id: 'llm-apis', label: 'Topic 3: streaming' },
      },
      {
        at: 'decode',
        anim: 'generate',
        title: 'Generation continues',
        ms: 1300,
        body: 'About 60 more tokens, a little over a second. The final event carries the usage numbers and the stop reason.',
        payload: 'event: message_delta\ndata: {"delta": {"stop_reason": "end_turn"}, "usage": {"output_tokens": 61}}',
      },
      {
        at: 'metering',
        from: 'gateway',
        title: 'Usage metering and billing',
        ms: 0,
        body: 'Input, cached input and output tokens are recorded against your organization and priced per model. The same numbers are in the response’s usage field, so you can track cost per request yourself.',
        payload: '{"org": "o_77", "model": "large-model-v5", "input": 642, "cache_read": 2100, "output": 61}\ninput ≈ 852 full-price tokens, not 2,742 (69% less)',
        diff: 'Nothing is written to a conversation store: the API is stateless. To continue, your code sends the history again.',
      },
      {
        at: 'logs',
        from: 'metering',
        title: 'Logs and traces',
        ms: 0,
        body: 'The provider records timings and metadata for every hop. The response also carries a request id; include it when you report a problem, so support can find this exact trace.',
        payload: 'request-id: req_01HF…  total 1.47 s  ttft 0.19 s',
      },
      {
        at: 'autoscaler',
        from: 'logs',
        title: 'Autoscaler',
        ms: 0,
        body: 'API and chat traffic share the same GPU fleet, so the autoscaler sees both. Daily peaks from one continent overlap with quiet hours in another, which lets a global provider keep its GPUs busier than any single customer could.',
      },
    ],
  },
}
