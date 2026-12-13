import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'
import { EventEmitter } from 'node:events'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { StreamEvent } from './types.js'

export interface BridgeOptions {
  provider: string
  model?: string
  maxSteps: number
  maxTokens: number
  cwd?: string
}

export class AgentBridge extends EventEmitter {
  private proc: ChildProcessWithoutNullStreams | null = null
  private buffer = ''
  private readonly options: BridgeOptions

  constructor(options: BridgeOptions) {
    super()
    this.options = options
  }

  start(): void {
    const here = path.dirname(fileURLToPath(import.meta.url))
    const implDir = this.options.cwd ?? path.resolve(here, '../..')

    const args = [
      '-m',
      'agent.stream',
      '--provider',
      this.options.provider,
      '--max-steps',
      String(this.options.maxSteps),
      '--max-tokens',
      String(this.options.maxTokens),
    ]
    if (this.options.model) {
      args.push('--model', this.options.model)
    }

    this.proc = spawn('python3', args, {
      cwd: implDir,
      stdio: ['pipe', 'pipe', 'pipe'],
    })

    this.proc.stdout.setEncoding('utf8')
    this.proc.stdout.on('data', (chunk: string) => {
      this.buffer += chunk
      let idx = this.buffer.indexOf('\n')
      while (idx !== -1) {
        const line = this.buffer.slice(0, idx).trim()
        this.buffer = this.buffer.slice(idx + 1)
        if (line) {
          this.handleLine(line)
        }
        idx = this.buffer.indexOf('\n')
      }
    })

    this.proc.stderr.setEncoding('utf8')
    this.proc.stderr.on('data', (chunk: string) => {
      const trimmed = chunk.trim()
      if (trimmed && !trimmed.startsWith('[info]')) {
        this.emit('stderr', trimmed)
      }
    })

    this.proc.on('exit', (code) => {
      this.emit('exit', code)
    })
  }

  private handleLine(line: string): void {
    try {
      const event = JSON.parse(line) as StreamEvent
      this.emit('event', event)
    } catch {
      this.emit('stderr', `Unparseable agent output: ${line}`)
    }
  }

  sendPrompt(text: string): void {
    this.send({ type: 'prompt', text })
  }

  clear(): void {
    this.send({ type: 'clear' })
  }

  quit(): void {
    if (!this.proc || this.proc.killed) return
    try {
      this.send({ type: 'quit' })
    } catch {
      // Ignore write-after-close on shutdown.
    }
    this.proc.kill()
  }

  private send(payload: Record<string, unknown>): void {
    if (!this.proc || !this.proc.stdin.writable) return
    this.proc.stdin.write(`${JSON.stringify(payload)}\n`)
  }
}
