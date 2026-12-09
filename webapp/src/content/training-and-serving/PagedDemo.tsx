import { useState } from 'react'

/** Tokens in each waiting conversation so far. */
const REQS = [300, 900, 150, 620, 410, 200, 780, 350]
const NAMES = 'ABCDEFGH'
const BLOCK = 64 // tokens per block
const BLOCKS = 64 // the GPU's KV cache space, in blocks
const MAX_LEN = 2048 // what a contiguous allocator must reserve for each request

type Slot = { req: number; used: boolean } | null

function contiguous(): { cells: Slot[]; running: number } {
  const per = MAX_LEN / BLOCK
  const cells: Slot[] = Array(BLOCKS).fill(null)
  let running = 0
  for (let r = 0; r < REQS.length && (running + 1) * per <= BLOCKS; r++, running++) {
    const need = Math.ceil(REQS[r] / BLOCK)
    for (let b = 0; b < per; b++) cells[running * per + b] = { req: r, used: b < need }
  }
  return { cells, running }
}

function paged(): { cells: Slot[]; running: number } {
  const cells: Slot[] = Array(BLOCKS).fill(null)
  const need = REQS.map((t) => Math.ceil(t / BLOCK))
  // Conversations grow a token at a time, so their blocks are handed out interleaved, wherever one is free.
  let b = 0
  for (let round = 0; b < BLOCKS && need.some((n) => n > round); round++) {
    for (let r = 0; r < REQS.length && b < BLOCKS; r++) if (need[r] > round) cells[b++] = { req: r, used: true }
  }
  return { cells, running: REQS.length }
}

export function PagedDemo() {
  const [mode, setMode] = useState<'contiguous' | 'paged'>('contiguous')
  const { cells, running } = mode === 'contiguous' ? contiguous() : paged()
  // Share of the allocated space that holds real tokens; the last block of each conversation is partly empty.
  const tokens = REQS.slice(0, running).reduce((t, r) => t + r, 0)
  const allocated = cells.filter(Boolean).length * BLOCK

  return (
    <div className="demo">
      <div className="demo-controls ts-tabs-head">
        <div className="speed" role="group" aria-label="KV cache allocation">
          <button type="button" className={mode === 'contiguous' ? 'on' : ''} onClick={() => setMode('contiguous')}>
            Reserve max length
          </button>
          <button type="button" className={mode === 'paged' ? 'on' : ''} onClick={() => setMode('paged')}>
            PagedAttention
          </button>
        </div>
        <span className="small muted">
          {BLOCKS} blocks of KV cache memory, {BLOCK} tokens each
        </span>
      </div>

      <div className="ts-paged">
        <div className="ts-paged-mem" role="img" aria-label="KV cache memory blocks">
          {cells.map((c, i) => (
            <span key={i} className={`ts-paged-cell ${c ? (c.used ? `ts-batch-r${c.req % 5}` : 'ts-paged-reserved') : 'ts-paged-free'}`}>
              {c?.used && (i === 0 || cells[i - 1]?.req !== c.req) ? NAMES[c.req] : ''}
            </span>
          ))}
        </div>
        <div className="ts-paged-side">
          <dl className="ts-stats ts-stats-2">
            <div>
              <dt>Conversations running</dt>
              <dd className={running < REQS.length ? 'ts-warn' : ''}>
                {running} / {REQS.length}
              </dd>
            </div>
            <div>
              <dt>Memory holding real KV</dt>
              <dd>{Math.round((tokens / allocated) * 100)}%</dd>
            </div>
          </dl>
          <ul className="ts-paged-queue">
            {REQS.map((t, r) => (
              <li key={r} className={r < running ? '' : 'waiting'}>
                <span className={`ts-swatch ts-batch-r${r % 5}`} />
                {NAMES[r]} · {t} tokens {r < running ? '' : '· waiting'}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <p className="demo-note">
        {mode === 'contiguous'
          ? `Without paging, each conversation gets one unbroken stretch of memory big enough for the longest reply it might write (${MAX_LEN} tokens here). Most of that is reserved but empty (hatched), so only ${running} conversations fit and the rest wait. Kwon et al. measured earlier systems wasting 60–80% of KV cache memory this way.`
          : 'PagedAttention stores the cache in small blocks, like pages of virtual memory, and hands one out only when a conversation needs it. The blocks don’t have to be next to each other, so almost nothing is wasted and all eight conversations run in the same memory. A bigger batch is more throughput from the same GPU.'}
      </p>
    </div>
  )
}
