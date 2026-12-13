import { useCallback, useEffect, useRef, useState } from 'react'
import { Box, Static, Text, useApp } from 'ink'
import { AgentBridge } from './bridge.js'
import { Header } from './components/Header.js'
import { PromptInput } from './components/PromptInput.js'
import { Spinner } from './components/Spinner.js'
import { StepRow } from './components/StepRow.js'
import { TurnCard } from './components/TurnCard.js'
import type { CompletedTurn, StreamEvent, ToolSchema, TraceStep } from './types.js'

export interface AppProps {
  provider: string
  model?: string
  maxSteps: number
  maxTokens: number
  initialPrompt?: string
  initialDetails?: boolean
}

export function App({
  provider: initialProvider,
  model: initialModel,
  maxSteps,
  maxTokens,
  initialPrompt,
  initialDetails = false,
}: AppProps) {
  const { exit } = useApp()
  const bridgeRef = useRef<AgentBridge | null>(null)
  const turnIdRef = useRef(0)
  const singleShotSentRef = useRef(false)

  const [ready, setReady] = useState(false)
  const [providerName, setProviderName] = useState(initialProvider)
  const [modelName, setModelName] = useState(initialModel ?? '')
  const [tools, setTools] = useState<ToolSchema[]>([])
  const [showDetails, setShowDetails] = useState(initialDetails)
  const [showToolsPanel, setShowToolsPanel] = useState(false)

  const [isRunning, setIsRunning] = useState(false)
  const [activePrompt, setActivePrompt] = useState('')
  const [activeSteps, setActiveSteps] = useState<TraceStep[]>([])
  const [completedTurns, setCompletedTurns] = useState<CompletedTurn[]>([])
  const [promptHistory, setPromptHistory] = useState<string[]>([])
  const [sessionTokens, setSessionTokens] = useState(0)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const activePromptRef = useRef('')
  const activeStepsRef = useRef<TraceStep[]>([])

  const handleExit = useCallback(() => {
    bridgeRef.current?.quit()
    exit()
  }, [exit])

  useEffect(() => {
    const bridge = new AgentBridge({
      provider: initialProvider,
      model: initialModel,
      maxSteps,
      maxTokens,
    })
    bridgeRef.current = bridge

    bridge.on('event', (event: StreamEvent) => {
      if (event.type === 'ready') {
        setReady(true)
        setProviderName(event.provider)
        setModelName(event.model)
        setTools(event.tools)
        if (initialPrompt && !singleShotSentRef.current) {
          singleShotSentRef.current = true
          activePromptRef.current = initialPrompt
          activeStepsRef.current = []
          setActivePrompt(initialPrompt)
          setActiveSteps([])
          setIsRunning(true)
          bridge.sendPrompt(initialPrompt)
        }
        return
      }

      if (event.type === 'step') {
        const next = [...activeStepsRef.current, event.step]
        activeStepsRef.current = next
        setActiveSteps(next)
        return
      }

      if (event.type === 'done') {
        turnIdRef.current += 1
        const completed: CompletedTurn = {
          id: turnIdRef.current,
          prompt: activePromptRef.current,
          steps: activeStepsRef.current,
          answer: event.answer,
          stopReason: event.stop_reason,
          iterations: event.iterations,
          inputTokens: event.total_input_tokens,
          outputTokens: event.total_output_tokens,
          totalTokens: event.total_tokens,
        }
        setCompletedTurns((prev) => [...prev, completed])
        setSessionTokens((prev) => prev + event.total_tokens)
        activePromptRef.current = ''
        activeStepsRef.current = []
        setActivePrompt('')
        setActiveSteps([])
        setIsRunning(false)

        if (initialPrompt) {
          setTimeout(() => {
            bridge.quit()
            exit()
          }, 25)
        }
        return
      }

      if (event.type === 'cleared') {
        setCompletedTurns([])
        setSessionTokens(0)
        setErrorMsg(null)
        return
      }

      if (event.type === 'error') {
        setIsRunning(false)
        setErrorMsg(event.message)
        if (initialPrompt) {
          setTimeout(() => {
            bridge.quit()
            exit()
          }, 25)
        }
      }
    })

    bridge.on('stderr', (msg: string) => {
      setErrorMsg(msg)
    })

    bridge.start()
    return () => {
      bridge.quit()
    }
  }, [exit, initialModel, initialPrompt, initialProvider, maxSteps, maxTokens])

  const handleSubmit = useCallback(
    (input: string) => {
      setErrorMsg(null)

      if (input === '/quit' || input === 'exit' || input === 'quit') {
        handleExit()
        return
      }
      if (input === '/tools') {
        setShowToolsPanel((prev) => !prev)
        return
      }
      if (input === '/details') {
        setShowDetails((prev) => !prev)
        return
      }
      if (input === '/clear') {
        bridgeRef.current?.clear()
        return
      }
      if (!ready || isRunning) return

      setShowToolsPanel(false)
      setPromptHistory((prev) => [...prev, input])
      activePromptRef.current = input
      activeStepsRef.current = []
      setActivePrompt(input)
      setActiveSteps([])
      setIsRunning(true)
      bridgeRef.current?.sendPrompt(input)
    },
    [handleExit, isRunning, ready],
  )

  const latestStep = activeSteps[activeSteps.length - 1]
  const spinnerLabel = latestStep
    ? `${latestStep.kind}: ${latestStep.label}`
    : 'starting agent loop...'

  return (
    <Box flexDirection="column">
      <Header
        provider={providerName}
        model={modelName}
        sessionTokens={sessionTokens}
        tokenBudget={maxTokens}
        showDetails={showDetails}
        toolCount={tools.length}
      />

      <Static items={completedTurns}>
        {(turn) => <TurnCard key={turn.id} turn={turn} showDetails={showDetails} />}
      </Static>

      {showToolsPanel ? (
        <Box flexDirection="column" borderStyle="round" borderColor="magenta" paddingX={1} marginBottom={1}>
          <Text bold color="magenta">
            Registered Python Tools ({tools.length})
          </Text>
          {tools.map((tool) => (
            <Box key={tool.name} gap={1}>
              <Text bold color="yellow">
                • {tool.name}
              </Text>
              <Text dimColor>{tool.description}</Text>
            </Box>
          ))}
        </Box>
      ) : null}

      {isRunning ? (
        <Box flexDirection="column" marginBottom={1}>
          <Text bold color="white">
            › {activePrompt}
          </Text>
          {activeSteps.map((step, idx) => (
            <StepRow key={`active-${idx}`} step={step} showDetails={showDetails} />
          ))}
          <Box marginLeft={1} marginTop={0}>
            <Spinner label={spinnerLabel} />
          </Box>
        </Box>
      ) : null}

      {errorMsg ? (
        <Box borderStyle="round" borderColor="red" paddingX={1} marginBottom={1}>
          <Text color="red">Error: {errorMsg}</Text>
        </Box>
      ) : null}

      {!initialPrompt ? (
        <PromptInput
          disabled={!ready || isRunning}
          history={promptHistory}
          onSubmit={handleSubmit}
          onToggleDetails={() => setShowDetails((prev) => !prev)}
          onExit={handleExit}
        />
      ) : !ready ? (
        <Spinner label="booting Python agent bridge..." />
      ) : null}
    </Box>
  )
}
