import { render } from 'ink'
import { App } from './App.js'

interface CliArgs {
  provider: string
  model?: string
  maxSteps: number
  maxTokens: number
  prompt?: string
  details: boolean
}

function parseArgs(argv: string[]): CliArgs {
  const parsed: CliArgs = {
    provider: 'auto',
    maxSteps: 10,
    maxTokens: 40_000,
    details: false,
  }

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === '--provider' && argv[i + 1]) {
      parsed.provider = argv[++i]
    } else if (arg === '--model' && argv[i + 1]) {
      parsed.model = argv[++i]
    } else if (arg === '--max-steps' && argv[i + 1]) {
      parsed.maxSteps = Number(argv[++i]) || 10
    } else if (arg === '--max-tokens' && argv[i + 1]) {
      parsed.maxTokens = Number(argv[++i]) || 40_000
    } else if ((arg === '--prompt' || arg === '-p') && argv[i + 1]) {
      parsed.prompt = argv[++i]
    } else if (arg === '--details' || arg === '-d') {
      parsed.details = true
    } else if (arg === '--help' || arg === '-h') {
      console.log(
        'Usage: npm start -- [--provider auto|anthropic|openai|mock] [--model NAME] [--max-steps N] [--max-tokens N] [--details] [-p "prompt"]',
      )
      process.exit(0)
    }
  }

  return parsed
}

const args = parseArgs(process.argv.slice(2))

render(
  <App
    provider={args.provider}
    model={args.model}
    maxSteps={args.maxSteps}
    maxTokens={args.maxTokens}
    initialPrompt={args.prompt}
    initialDetails={args.details}
  />,
)
